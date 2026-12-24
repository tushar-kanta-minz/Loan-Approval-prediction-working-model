# AI Loan Approval Prediction System

**An end-to-end machine learning application for intelligent loan approval prediction.**

A full-stack application that predicts loan approval outcomes using an XGBoost classification model. Built with **Next.js, FastAPI, and Python**, it integrates real-time predictions, application feedback, database management, and automated model retraining.

## Key Features

- **Loan Prediction:** Predicts loan approval outcomes using XGBoost.
- **Confidence Scores:** Displays prediction probabilities for both outcomes.
- **Interactive Dashboard:** Responsive frontend built with Next.js and Tailwind CSS.
- **REST API:** FastAPI-powered backend for model inference.
- **Feedback Collection:** Stores verified application outcomes.
- **Automated Retraining:** Periodically trains and evaluates candidate models using verified data.
- **Model Management:** Supports model evaluation, promotion, and reloading.

## Tech Stack

| Component | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| Machine Learning | XGBoost, Scikit-learn |
| Data Processing | Pandas, NumPy |
| Database | SQLite, SQLAlchemy |
| Model Storage | Joblib |
| Scheduling | APScheduler |

## Machine Learning Features

The model processes the following application attributes:

- Loan purpose (Text)
- Annual income
- Credit score
- Loan amount
- Debt-to-income ratio (DTI)
- Employment status

**Target:** Approved / Rejected

## System Workflow

```mermaid
flowchart TD
    A[Loan Application] --> B[Next.js Frontend]
    B --> C[FastAPI Backend]
    C --> D[XGBoost Prediction]
    D --> E[Prediction Result]
    E --> F[Database]
    F --> G[Verified Feedback]
    G --> H[Scheduled Retraining]
    H --> I[Model Evaluation]
    I --> J[Model Update]
```

## Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/AI-Loan-Approval-System.git
cd AI-Loan-Approval-System
```

### 2. Backend Setup

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1

pip install -r backend/requirements.txt

cd backend
uvicorn main:app --reload
```

API documentation: `http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Application: `http://localhost:3000`

## Model Performance

| Metric | Score |
|---|---:|
| Accuracy | 99.56% |
| Precision | 97.52% |
| Recall | 99.87% |
| F1-Score | 98.68% |
| ROC-AUC | 99.99% |

*Metrics are based on the project's evaluation dataset and do not represent validated real-world lending performance.*

## Future Scope

- Explainable AI integration using SHAP.
- Advanced model monitoring and drift detection.
- PostgreSQL integration.
- Cloud deployment and CI/CD automation.

## Disclaimer

This project is developed for educational and experimental purposes. Predictions are not actual financial decisions or guarantees of loan approval.

## Author

**Tushar Kanta Minz**

[GitHub](https://github.com/tushar-kanta-minz)

---

<p align="center">
  <b>Built with Machine Learning & Modern Web Technologies.</b>
</p>
