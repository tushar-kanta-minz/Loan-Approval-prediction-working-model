import pandas as pd
import joblib
import os

from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import (
    StandardScaler, OneHotEncoder
)
from sklearn.impute import SimpleImputer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from xgboost import XGBClassifier
from sklearn.metrics import f1_score, accuracy_score
from pathlib import Path  

BASE_DIR = Path(__file__).resolve().parent.parent

BASE_DATA = BASE_DIR / "data" / "loan_data.csv"

NEW_DATA = BASE_DIR / "data" / "verified_training_data.csv"

MODEL_PATH = BASE_DIR / "models" / "loan_model.joblib"

FEATURE_COLUMNS = [
    "Text",
    "Income",
    "Credit_Score",
    "Loan_Amount",
    "DTI_Ratio",
    "Employment_Status"
]

TARGET_COLUMN = "Approval"
NUMERIC_COLUMNS = [
    "Income",
    "Credit_Score",
    "Loan_Amount",
    "DTI_Ratio"
]

def retrain_model():
    #1. Load historical and new verified data
    old_data = pd.read_csv(BASE_DATA)

    if NEW_DATA.exists():

        new_data = pd.read_csv(NEW_DATA)
        print("Verified records loaded:", len(new_data))
    else:

        raise FileNotFoundError(
            f"Verified training file not found: {NEW_DATA}"
        )
    
    data = pd.concat(
        [old_data,new_data],
        ignore_index=True
    )
    required_columns = FEATURE_COLUMNS + [TARGET_COLUMN]
    missing_columns = [
        col for col in required_columns
        if col not in data.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing columns: {missing_columns}"
        )
    data = data[required_columns].copy()
    data.drop_duplicates()
    data["Approval"] =( data["Approval"].str.strip().str.title()
    )
    # Keep valid labels only
    data = data[data["Approval"].isin(["Approved", "Rejected"])
    ].copy()
    # Clean text
    data["Text"] = (data["Text"].fillna("").astype(str))
    # Clean numeric columns
    for col in NUMERIC_COLUMNS:

        data[col] = pd.to_numeric(
            data[col],
            errors="coerce"
        )

    # Clean employment status
    data["Employment_Status"] = (
        data["Employment_Status"]
        .astype("string")
        .str.strip()
        .str.lower()
    )
    # Separate features and target
    X = data[FEATURE_COLUMNS].copy()
     # Encode target
    y = data["Approval"].map({
        "Rejected": 0,
        "Approved": 1
    })

    if y.nunique() != 2:
        raise ValueError(
            "Training data must contain both Approved and Rejected labels."
        )
    print("Total records:", len(data))
    print("\nApproval distribution:")
    print(data["Approval"].value_counts())

    #split data

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=42,
        stratify=y
    )

    # Recreating Preprocessing

    text_pipeline = Pipeline([
        ("tfidf",TfidfVectorizer(
            max_features=3000
        ))
    ])

    numeric_pipeline = Pipeline([
        ("imputer",SimpleImputer(
            strategy="median"
        )),
        ("scaler", StandardScaler())
    ])

    categorical_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("encoder", OneHotEncoder(handle_unknown="ignore"))
    ])

    preprocessor = ColumnTransformer([
        ("text", text_pipeline,"Text" ),
        ("numeric", numeric_pipeline,NUMERIC_COLUMNS),
        ("categorical", categorical_pipeline,[
            "Employment_Status"
        ])
    ])

    negative_count = (y_train == 0).sum()
    positive_count = (y_train == 1).sum()

    scale_weight = negative_count / positive_count

    candidate = Pipeline([
        ("preprocessing",preprocessor),
        ("classifier", XGBClassifier(
            n_estimators=400,
            max_depth=5,
            learning_rate=0.05,
            subsample = 0.8,
            colsample_bytree=0.8,
            scale_pos_weight=scale_weight,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1,
            tree_method="hist"
        ))
    ])

    candidate.fit(X_train, y_train)

    #Evaluate candidate
    predictions = candidate.predict(X_test)
    accuracy = accuracy_score(y_test,predictions)

    rejection_f1 = f1_score(
        y_test,
        predictions,
        pos_label=0,
        zero_division=0
    )
    print("Candidate Accuracy:", accuracy)
    print("Candidate Rejection F1:", rejection_f1)

    # 7. Load existing production model
    current_model = joblib.load(MODEL_PATH)

    current_predictions = current_model.predict(X_test)
    # Support both numerical and string labels
    current_predictions = pd.Series(
        current_predictions
    ).replace({
        "Rejected": 0,
        "Approved": 1
    }).astype(int)
    current_f1 = f1_score(
        y_test,
        current_predictions,
        pos_label="0",
        zero_division=0
    )

    print("Current Rejection F1:", current_f1)
    # 8. Promote only if candidate improves
    promoted = False

    if rejection_f1 > current_f1:
        MODEL_PATH.parent.mkdir(
            parents=True,
            exist_ok=True
        )
        temp_path =  MODEL_PATH.with_suffix(".tmp")

        joblib.dump(candidate, temp_path)

        os.replace(temp_path, MODEL_PATH)

        promoted = True

        print("\nNew XGBoost model promoted successfully!")

    else:

        print("\nExisting model retained.")

    return {
        "accuracy": float(accuracy),
        "rejection_f1": float(rejection_f1),
        "previous_rejection_f1": float(current_f1),
        "promoted": promoted,
        "total_records": int(len(data))
    }

