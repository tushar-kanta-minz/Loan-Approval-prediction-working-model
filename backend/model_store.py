import joblib
from pathlib import Path

MODEL_PATH = (
    Path(__file__).resolve().parent.parent
    / "models"
    / "loan_model.joblib"
)

model = joblib.load(MODEL_PATH)


def get_model():
    return model


def reload_model():

    global model

    model = joblib.load(MODEL_PATH)

    print("Production model reloaded.")