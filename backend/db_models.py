from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    DateTime,
    Text
)

from datetime import datetime, timezone
from database import Base

class Application(Base):
    __tablename__ = "applications"
    id = Column(Integer, primary_key=True,index=True)

    #Incoming features
    Text = Column(Text,nullable=False, default="")
    Income = Column(Float, nullable=True)
    Loan_Amount = Column(Float, nullable=True)
    DTI_Ratio = Column(Float, nullable=True)
    Employment_Status = Column(String, nullable=True)
    Credit_Score = Column(Float,nullable=True)
    #Model prediction
    prediction = Column(String, nullable=False)
    approved_probability = Column(Float)
    rejected_probability = Column(Float)
    model_version = Column(String, default="v1")

    #Actual verified outcome 
    actual_approval = Column(String, nullable=True)
    label_verified = Column(Boolean, default=False)
    labeled_at = Column(DateTime, nullable=True)

    #Retraining tracking 
    used_for_training = Column(Boolean, default=False)

    created_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

class RetrainingHistory(Base):
    __tablename__ = "retraining_history"

    id = Column(Integer, primary_key=True, index=True)
    model_version = Column(String)
    records_used = Column(Integer)
    accuracy = Column(Float)
    f1_score = Column(Float)
    previous_f1 = Column(Float)
    promoted = Column(Boolean, default=False)
    status = Column(String)
    created_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc)
    )