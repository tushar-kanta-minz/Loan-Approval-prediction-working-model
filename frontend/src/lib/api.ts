const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not configured");
}

export interface LoanApplication {
  Text: string;
  Income: number;
  Credit_Score: number;
  Loan_Amount: number;
  DTI_Ratio: number;
  Employment_Status: string;
}

export interface PredictionResponse {
  application_id: number;
  prediction: "Approved" | "Rejected";
  confidence: {
    Approved: number;
    Rejected: number;
  };
}

export async function predictLoan(
  data: LoanApplication
): Promise<PredictionResponse> {
  const response = await fetch(`${API_URL}/predict`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || "Prediction request failed");
  }

  return response.json();
}

export async function submitFeedback(
  application_id: number,
  actual_approval: "Approved" | "Rejected"
) {
  const response = await fetch(`${API_URL}/feedback`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      application_id,
      actual_approval,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || "Feedback submission failed");
  }

  return response.json();
}