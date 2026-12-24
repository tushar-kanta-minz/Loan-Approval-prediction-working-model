from pydantic import BaseModel,field_validator
from typing import Optional

class LoanApplication(BaseModel):
    Text: str=""
    Income: Optional[float] = None
    Credit_Score: Optional[float] = None
    Loan_Amount: Optional[float] =  None
    DTI_Ratio: Optional[float] = None
    Employment_Status: Optional[str] = None

class LoanFeedback(BaseModel):

    application_id: int
    actual_approval: str

    @field_validator("actual_approval")
    @classmethod
    def validate_approval(cls, value):
        value = value.strip().title()

        if value not in ["Approved", "Rejected"]:
            raise ValueError("Approval must be Approved or Rejected")

        return value