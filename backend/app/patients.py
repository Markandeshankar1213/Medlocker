from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Form
from fastapi import Body
from sqlalchemy.orm import Session
from typing import Optional
from pydantic import BaseModel
from datetime import datetime, timedelta
import httpx
import os
from app.ai import generate_text
from dotenv import load_dotenv

from app.database import get_db
from app.models import Patient, Prescription, PrescriptionItem, User
from app.schemas import PatientCreate, PatientResponse, QRResponse, SummaryResponse
from app.auth import get_current_user
from app.utils import generate_patient_qr_code

load_dotenv()

router = APIRouter(prefix="/patients", tags=["Patients"])

@router.get("/{patient_id}/summary", response_model=SummaryResponse)
async def get_patient_summary(patient_id: int,
                              background_tasks: BackgroundTasks,
                              db: Session = Depends(get_db),
                              current_user: User = Depends(get_current_user)):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    now = datetime.utcnow()
    # Return cached summary if fresh
    if patient.ai_summary_cache and patient.ai_summary_updated_at:
        if now - patient.ai_summary_updated_at < timedelta(hours=1):
            return {"summary": patient.ai_summary_cache}

    # Build clean prompt
    prescriptions = db.query(Prescription).filter(Prescription.patient_id == patient_id).all()
    history_text = "No past prescriptions."
    if prescriptions:
        diagnoses = [p.diagnosis for p in prescriptions[-5:] if p.diagnosis]
        if diagnoses:
            history_text = "; ".join(diagnoses)
        else:
            history_text = "No diagnosis recorded."

    prompt = (
        f"You are a medical records summarizer. Write a brief, factual summary of this patient's history "
        f"using only the provided data. Do not offer advice, diagnosis, or treatment. "
        f"History: {history_text}. "
        f"Patient demographics: Name: {patient.full_name}, DOB: {patient.dob}, Allergies: {patient.allergies}. "
        f"Keep under 100 words."
    )

    # Generate AI summary safely
    try:
        summary = generate_text(prompt)
    except Exception as e:
        # Log the error and return a safe fallback
        print(f"AI generation failed for patient {patient_id}: {e}")
        summary = "AI summary temporarily unavailable – showing basic history instead."

    # Cache result
    patient.ai_summary_cache = summary
    patient.ai_summary_updated_at = now
    db.commit()

    return {"summary": summary}

@router.post("/", response_model=PatientResponse)
def create_patient(data: PatientCreate, db: Session = Depends(get_db),
                   current_user: User = Depends(get_current_user)):
    # Ensure user creating profile is a patient and matches user_id
    if current_user.role != "patient":
        raise HTTPException(status_code=403, detail="Only patients can create a patient profile")
    if current_user.id != data.user_id:
        raise HTTPException(status_code=403, detail="You can only create your own profile")
    if db.query(Patient).filter(Patient.user_id == data.user_id).first():
        raise HTTPException(status_code=400, detail="Patient profile already exists")
    patient = Patient(**data.dict())
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient

@router.get("/me", response_model=dict)
def get_my_patient_profile(db: Session = Depends(get_db),
                           current_user: User = Depends(get_current_user)):
    if current_user.role != "patient":
        raise HTTPException(status_code=403, detail="Only patients can access this")
    # Find the patient record linked to this user
    patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found. Please complete registration.")
    # Return all details + the patient_id (important for other calls)
    return {
        "patient_id": patient.id,
        "full_name": patient.full_name,
        "dob": patient.dob,
        "gender": patient.gender,
        "blood_group": patient.blood_group,
        "allergies": patient.allergies,
        "emergency_contact": patient.emergency_contact
    }
#additional details
class PatientUpdate(BaseModel):
    full_name: Optional[str] = None
    dob: Optional[str] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: Optional[str] = None
    emergency_contact: Optional[str] = None

@router.patch("/me")
def update_my_patient_profile(
    data: PatientUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "patient":
        raise HTTPException(status_code=403, detail="Only patients can update their profile")
    
    patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found")
    
    # Update only the fields that were provided
    if data.full_name is not None:
        patient.full_name = data.full_name
    if data.dob is not None:
        patient.dob = data.dob
    if data.gender is not None:
        patient.gender = data.gender
    if data.blood_group is not None:
        patient.blood_group = data.blood_group
    if data.allergies is not None:
        patient.allergies = data.allergies
    if data.emergency_contact is not None:
        patient.emergency_contact = data.emergency_contact
    
    db.commit()
    db.refresh(patient)
    
    return {
        "message": "Profile updated successfully",
        "patient": {
            "patient_id": patient.id,
            "full_name": patient.full_name,
            "dob": patient.dob,
            "gender": patient.gender,
            "blood_group": patient.blood_group,
            "allergies": patient.allergies,
            "emergency_contact": patient.emergency_contact
        }
    }

@router.get("/{patient_id}", response_model=dict)
def get_patient(patient_id: int, db: Session = Depends(get_db),
                current_user: User = Depends(get_current_user)):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    prescriptions = db.query(Prescription).filter(Prescription.patient_id == patient_id).order_by(Prescription.created_at.desc()).all()
    presc_list = []
    for p in prescriptions:
        items = [{"id": i.id, "medicine": i.medicine, "dosage": i.dosage, "duration": i.duration, "quantity": i.quantity} for i in p.items]
        presc_list.append({
            "id": p.id,
            "diagnosis": p.diagnosis,
            "current_hash": p.current_hash,
            "previous_hash": p.previous_hash,
            "is_dispensed": p.is_dispensed,
            "items": items
        })
    return {
        "full_name": patient.full_name,
        "dob": patient.dob,
        "gender": patient.gender,
        "blood_group": patient.blood_group,
        "allergies": patient.allergies,
        "emergency_contact": patient.emergency_contact,
        "prescriptions": presc_list
    }

@router.get("/qr/{patient_id}", response_model=QRResponse)
def get_patient_qr(patient_id: int, db: Session = Depends(get_db),
                   current_user: User = Depends(get_current_user)):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    qr_str = generate_patient_qr_code(patient_id)
    return {"qr_code": qr_str}


# In patients.py
class QRRequest(BaseModel):
    qr_string: str

@router.post("/qr/lookup")
def lookup_qr(data: QRRequest, db: Session = Depends(get_db)):
    qr_string = data.qr_string
    if not qr_string.startswith("patient_"):
        raise HTTPException(status_code=400, detail="Invalid QR code")
    try:
        patient_id = int(qr_string.split("_")[1])
    except (IndexError, ValueError):
        raise HTTPException(status_code=400, detail="Corrupted QR data")
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return {"patient_id": patient_id, "full_name": patient.full_name}
