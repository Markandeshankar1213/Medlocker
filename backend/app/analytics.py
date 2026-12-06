from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from collections import Counter
import os
from app.ai import generate_text
from dotenv import load_dotenv

from app.database import get_db
from app.models import Prescription, Patient, AuditLog, User
from app.auth import get_current_user, get_current_user_role
from app.schemas import SummaryResponse

load_dotenv()

router = APIRouter(prefix="/analytics", tags=["Analytics"])

def update_global_summary(db: Session):
    """Background task to cache global disease summary."""
    try:
        prescriptions = db.query(Prescription).all()
        if not prescriptions:
            summary = "No prescriptions recorded yet."
        else:
            diagnoses = [p.diagnosis for p in prescriptions]
            most_common = Counter(diagnoses).most_common(5)
            disease_str = ", ".join([f"{d} ({c})" for d, c in most_common])
            prompt = f"Given the following disease distribution in a healthcare system: {disease_str}, provide a brief public health insight under 80 words."
            summary = generate_text(prompt)   # Use unified AI
        with open("global_summary.txt", "w") as f:
            f.write(summary)
    except Exception:
        pass

@router.get("/diseases", response_model=dict)
def get_disease_stats(db: Session = Depends(get_db),
                      current_user: User = Depends(get_current_user_role("admin"))):
    prescriptions = db.query(Prescription).all()
    if not prescriptions:
        return {"message": "No data"}
    diagnoses = [p.diagnosis for p in prescriptions]
    counter = Counter(diagnoses)
    return dict(counter.most_common(20))

@router.get("/summary", response_model=SummaryResponse)
async def get_global_summary(background_tasks: BackgroundTasks,
                             db: Session = Depends(get_db),
                             current_user: User = Depends(get_current_user_role("admin"))):
    # Try to read cached summary from file
    try:
        with open("global_summary.txt", "r") as f:
            cached = f.read().strip()
            if cached and cached != "Global AI summary placeholder – configure GEMINI_API_KEY.":
                return {"summary": cached}
    except FileNotFoundError:
        pass
    # No valid cache, trigger update and return fallback
    background_tasks.add_task(update_global_summary, db)
    return {"summary": "Generating global health insights..."}