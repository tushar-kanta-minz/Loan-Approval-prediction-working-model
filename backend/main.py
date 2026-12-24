from fastapi import FastAPI, HTTPException, Header,Depends
from schemas import LoanApplication
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from schemas import LoanFeedback
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from scheduler import start_scheduler, scheduler

from database import get_db
from db_models import Application
from database import engine,Base
import db_models
from pathlib import Path

import pandas as pd
import joblib
import os
from retraining import retrain_model

Base.metadata.create_all(bind=engine)

ADMIN_API_KEY = os.getenv("ADMIN_API_KEY")

@asynccontextmanager
async def lifespan(app: FastAPI):

    start_scheduler()

    yield

    scheduler.shutdown(wait=False)


app = FastAPI(
    title="Loan Approval Prediction API",
    lifespan=lifespan
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000","https://loan-approval-frontend-sigma.vercel.app/"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    
)
Model_PATH = (Path(__file__).resolve().parent.parent/"models"/"loan_model.joblib")

#Loan Model once when application starts
from model_store import get_model
model = get_model()
print("Model classes:", model.classes_)
print("Model type:", type(model.named_steps["classifier"]))
@app.get("/")
def home():
    return {
        "message":"Loan Approval Prediction API is running"
    }

@app.post("/predict")
def predict(
    data: LoanApplication,
    db: Session = Depends(get_db)
):
    try:
        #Convert incoming JSON to DataFrame
        input_data = pd.DataFrame([data.model_dump()])

        #predict class
        prediction = model.predict(input_data)[0]

        #predict probability
        probabilities = model.predict_proba(input_data)[0]

        # Handle numerical class labels
        if prediction == 1:
            result = "Approved"
        else:
            result = "Rejected"

        # Map probabilities to respective labels
        confidence = {
            "Rejected": float(probabilities[0]),
            "Approved": float(probabilities[1])
        }

        #Created database record
        application = Application(
            Text = data.Text,
            Income = data.Income,
            Credit_Score = data.Credit_Score,
            Loan_Amount = data.Loan_Amount,
            DTI_Ratio = data.DTI_Ratio,
            Employment_Status = data.Employment_Status,
            prediction = result,
            approved_probability = confidence["Approved"],
            rejected_probability = confidence["Rejected"],
            model_version="v1"
        )
        db.add(application)
        db.commit()
        db.refresh(application)

        return {
            "application_id":application.id,
            "prediction": result,
            "confidence" : {
                key: round(value*100, 2)
                for key, value in confidence.items()
            },
            "message": "Prediction saved successfully" 
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
@app.post("/retrain")
def trigger_retraining(
    x_api_key: str = Header(...)
):

    global model

    if not ADMIN_API_KEY or x_api_key != ADMIN_API_KEY:
        raise HTTPException(
            status_code=403,
            detail="Unauthorized"
        )

    try:

        result = retrain_model()

        # Reload model after successful promotion
        model = joblib.load(Model_PATH)

        return {
            "message": "Retraining process completed",
            "metrics": result
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

@app.post("/feedback")
def submit_feedback(
    feedback: LoanFeedback,
    db: Session = Depends(get_db)
):

    actual = feedback.actual_approval.strip().title()

    if actual not in ["Approved", "Rejected"]:

        raise HTTPException(
            status_code=400,
            detail="Invalid approval status"
        )

    application = db.query(Application).filter(
        Application.id == feedback.application_id
    ).first()

    if not application:

        raise HTTPException(
            status_code=404,
            detail="Application not found"
        )

    if application.label_verified:

        raise HTTPException(
            status_code=409,
            detail="Actual outcome already recorded"
        )

    application.actual_approval = actual

    application.label_verified = True

    application.labeled_at = datetime.now(timezone.utc)

    db.commit()

    return {

        "message": "Verified outcome saved",

        "application_id": application.id,

        "actual_approval": actual

    }

