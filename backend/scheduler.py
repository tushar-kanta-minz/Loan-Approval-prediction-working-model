
from apscheduler.schedulers.background import BackgroundScheduler

from sqlalchemy.orm import Session
from sqlalchemy import and_

from database import SessionLocal
from db_models import Application, RetrainingHistory

import pandas as pd
from pathlib import Path

from retraining import retrain_model
from model_store import reload_model


BASE_DIR = Path(__file__).resolve().parent.parent

BATCH_SIZE = 100

scheduler = BackgroundScheduler()


def check_and_retrain():

    db: Session = SessionLocal()

    try:

        # Get verified records not yet used in a promoted model
        pending_records = db.query(Application).filter(
            and_(
                Application.label_verified.is_(True),
                Application.used_for_training.is_(False)
            )
        ).all()

        record_count = len(pending_records)

        print("New verified records:", record_count)

        # Check minimum batch size
        if record_count < BATCH_SIZE:

            print(
                f"Not enough records. "
                f"Required: {BATCH_SIZE}, Available: {record_count}"
            )

            return

        print("Starting batch retraining...")

        # Convert database records into a DataFrame
        training_records = []

        for record in pending_records:

            training_records.append({

                "Text": record.Text,
                "Income": record.Income,
                "Credit_Score": record.Credit_Score,
                "Loan_Amount": record.Loan_Amount,
                "DTI_Ratio": record.DTI_Ratio,
                "Employment_Status": record.Employment_Status,
                "Approval": record.actual_approval

            })

        new_data = pd.DataFrame(training_records)

        # Export verified records without losing previous records
        data_dir = BASE_DIR / "data"
        data_dir.mkdir(parents=True, exist_ok=True)

        verified_data_path = data_dir / "verified_training_data.csv"

        if verified_data_path.exists():

            existing_data = pd.read_csv(verified_data_path)

            combined_data = pd.concat(
                [existing_data, new_data],
                ignore_index=True
            )

            combined_data.drop_duplicates(inplace=True)

        else:

            combined_data = new_data

        combined_data.to_csv(
            verified_data_path,
            index=False
        )

        print("Verified training data exported.")

        # Run retraining
        result = retrain_model()

        promoted = bool(result.get("promoted", False))

        # Reload model if a new model was promoted
        if promoted:

            reload_model()

            print("New model loaded successfully.")

            # Mark records as used only after successful promotion
            for record in pending_records:
                record.used_for_training = True

        # Save retraining history
        history = RetrainingHistory(

            records_used=record_count,

            accuracy=result.get("accuracy"),

            f1_score=result.get("f1"),

            previous_f1=result.get("previous_f1"),

            promoted=promoted,

            status=(
                "Promoted"
                if promoted
                else "Candidate not promoted"
            ),

            model_version=(
                "Updated"
                if promoted
                else "Existing"
            )

        )

        db.add(history)
        db.commit()

        if promoted:

            print("New model promoted successfully!")

        else:

            print("Existing production model retained.")
            print("Verified records remain pending.")

    except Exception as e:

        db.rollback()

        print("Retraining error:", str(e))

    finally:

        db.close()


def start_scheduler():

    if not scheduler.running:

        scheduler.add_job(

            check_and_retrain,

            trigger="interval",

            weeks=1,

            id="weekly_batch_retraining",

            replace_existing=True,

            max_instances=1,

            coalesce=True,

            misfire_grace_time=3600

        )

        scheduler.start()

        print("Weekly retraining scheduler started.")
