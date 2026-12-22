from datetime import datetime, timedelta
from typing import Optional
from dotenv import load_dotenv
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel
from pymongo import DESCENDING
from pymongo.database import Database

from app.ai import generate_text, is_valid_ai_summary
from app.auth import _log_audit, get_current_user, is_user_approved
from app.database import get_db, get_next_id
from app.models import (
    DOCTORS_COLLECTION,
    PATIENTS_COLLECTION,
    PRESCRIPTIONS_COLLECTION,
    USERS_COLLECTION,
)
from app.schemas import PatientCreate, PatientResponse, QRResponse, SummaryResponse
from app.utils import generate_patient_qr_code

load_dotenv()

router = APIRouter(prefix="/patients", tags=["Patients"])


def _assert_can_access_patient(patient: dict, current_user: dict) -> None:
    """Enforce strict ownership and verification checks for patient data."""
    role = current_user["role"]
    if role == "patient":
        if patient.get("user_id") != current_user["id"]:
            raise HTTPException(status_code=403, detail="You can only access your own records")
        return
    if role in ["doctor", "pharmacy"]:
        if not is_user_approved(current_user):
            raise HTTPException(
                status_code=403,
                detail=f"Your {role} account is pending admin verification.",
            )
        return
    if role == "admin":
        return
    raise HTTPException(status_code=403, detail="Insufficient permissions")


@router.get("/{patient_id}/summary", response_model=SummaryResponse)
async def get_patient_summary(
    patient_id: int,
    background_tasks: BackgroundTasks,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    patient = db[PATIENTS_COLLECTION].find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    _assert_can_access_patient(patient, current_user)

    now = datetime.utcnow()
    updated_at = patient.get("ai_summary_updated_at")
    cached_summary = patient.get("ai_summary_cache")
    if is_valid_ai_summary(cached_summary) and updated_at:
        if now - updated_at < timedelta(hours=1):
            return {"summary": cached_summary}

    prescriptions = list(
        db[PRESCRIPTIONS_COLLECTION]
        .find({"patient_id": patient_id}, {"_id": 0, "diagnosis": 1, "created_at": 1})
        .sort("created_at", 1)
    )
    history_text = "No past prescriptions."
    if prescriptions:
        diagnoses = [p["diagnosis"] for p in prescriptions[-5:] if p.get("diagnosis")]
        history_text = "; ".join(diagnoses) if diagnoses else "No diagnosis recorded."

    prompt = (
        f"You are a medical records summarizer. Write a brief, factual summary of this patient's history "
        f"using only the provided data. Do not offer advice, diagnosis, or treatment. "
        f"History: {history_text}. "
        f"Patient demographics: Name: {patient.get('full_name')}, DOB: {patient.get('dob')}, Allergies: {patient.get('allergies')}. "
        f"Keep under 100 words."
    )

    try:
        summary = generate_text(prompt)
    except Exception as e:
        print(f"AI generation failed for patient {patient_id}: {e}")
        summary = "AI summary temporarily unavailable – showing basic history instead."

    if is_valid_ai_summary(summary):
        db[PATIENTS_COLLECTION].update_one(
            {"id": patient_id},
            {"$set": {"ai_summary_cache": summary, "ai_summary_updated_at": now}},
        )

    return {"summary": summary}


@router.post("/", response_model=PatientResponse)
def create_patient(
    data: PatientCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "patient":
        raise HTTPException(status_code=403, detail="Only patients can create a patient profile")
    if current_user["id"] != data.user_id:
        raise HTTPException(status_code=403, detail="You can only create your own profile")
    if db[PATIENTS_COLLECTION].find_one({"user_id": data.user_id}, {"_id": 1}):
        raise HTTPException(status_code=400, detail="Patient profile already exists")

    payload = data.model_dump() if hasattr(data, "model_dump") else data.dict()
    patient_doc = {
        "id": get_next_id(PATIENTS_COLLECTION, db),
        **payload,
        "ai_summary_cache": None,
        "ai_summary_updated_at": None,
    }
    db[PATIENTS_COLLECTION].insert_one(patient_doc)
    patient_doc.pop("_id", None)
    return patient_doc


class WalkInPatientRequest(BaseModel):
    full_name: str
    dob: Optional[str] = ""
    gender: Optional[str] = ""
    blood_group: Optional[str] = ""
    allergies: Optional[str] = ""
    emergency_contact: Optional[str] = ""


@router.post("/walk-in", response_model=dict)
def create_walk_in_patient(
    data: WalkInPatientRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """Allow approved doctors to register patients who have no email, password, or smartphone."""
    if current_user["role"] != "doctor":
        raise HTTPException(status_code=403, detail="Only doctors can register walk-in patients")
    if not is_user_approved(current_user):
        raise HTTPException(
            status_code=403,
            detail="Your doctor account is pending admin verification.",
        )

    cleaned_name = data.full_name.strip()
    if len(cleaned_name) < 2:
        raise HTTPException(status_code=400, detail="Patient full name is required.")

    doctor = db[DOCTORS_COLLECTION].find_one({"user_id": current_user["id"]}, {"_id": 0, "id": 1})
    patient_id = get_next_id(PATIENTS_COLLECTION, db)
    qr_token = generate_patient_qr_code(patient_id)

    patient_doc = {
        "id": patient_id,
        "user_id": None,
        "is_walk_in": True,
        "registered_by_doctor_id": doctor["id"] if doctor else None,
        "full_name": cleaned_name,
        "dob": (data.dob or "").strip(),
        "gender": (data.gender or "").strip(),
        "blood_group": (data.blood_group or "").strip(),
        "allergies": (data.allergies or "").strip(),
        "emergency_contact": (data.emergency_contact or "").strip(),
        "qr_token": qr_token,
        "ai_summary_cache": None,
        "ai_summary_updated_at": None,
    }
    db[PATIENTS_COLLECTION].insert_one(patient_doc)

    _log_audit(
        db,
        "WALK_IN_PATIENT_CREATED",
        current_user["email"],
        f"Registered walk-in Patient #{patient_id}",
    )

    return {
        "patient_id": patient_id,
        "id": patient_id,
        "full_name": patient_doc["full_name"],
        "dob": patient_doc["dob"],
        "gender": patient_doc["gender"],
        "blood_group": patient_doc["blood_group"],
        "allergies": patient_doc["allergies"],
        "emergency_contact": patient_doc["emergency_contact"],
        "qr_code": qr_token,
        "is_walk_in": True,
        "prescriptions": [],
    }


@router.get("/me", response_model=dict)
def get_my_patient_profile(
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "patient":
        raise HTTPException(status_code=403, detail="Only patients can access this")
    patient = db[PATIENTS_COLLECTION].find_one({"user_id": current_user["id"]}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found. Please complete registration.")
    return {
        "patient_id": patient["id"],
        "full_name": patient.get("full_name"),
        "dob": patient.get("dob"),
        "gender": patient.get("gender"),
        "blood_group": patient.get("blood_group"),
        "allergies": patient.get("allergies"),
        "emergency_contact": patient.get("emergency_contact"),
    }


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
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "patient":
        raise HTTPException(status_code=403, detail="Only patients can update their profile")

    updates = {}
    for field in ["full_name", "dob", "gender", "blood_group", "allergies", "emergency_contact"]:
        val = getattr(data, field)
        if val is not None:
            updates[field] = val

    if updates:
        result = db[PATIENTS_COLLECTION].update_one(
            {"user_id": current_user["id"]},
            {"$set": updates},
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Patient profile not found")

    patient = db[PATIENTS_COLLECTION].find_one({"user_id": current_user["id"]}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient profile not found")

    return {
        "message": "Profile updated successfully",
        "patient": {
            "patient_id": patient["id"],
            "full_name": patient.get("full_name"),
            "dob": patient.get("dob"),
            "gender": patient.get("gender"),
            "blood_group": patient.get("blood_group"),
            "allergies": patient.get("allergies"),
            "emergency_contact": patient.get("emergency_contact"),
        },
    }


@router.get("/{patient_id}", response_model=dict)
def get_patient(
    patient_id: int,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    patient = db[PATIENTS_COLLECTION].find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    _assert_can_access_patient(patient, current_user)

    prescriptions = list(
        db[PRESCRIPTIONS_COLLECTION]
        .find({"patient_id": patient_id}, {"_id": 0})
        .sort("created_at", DESCENDING)
    )

    # Batch-fetch prescribing doctor & user info (zero N+1 queries)
    doctor_ids = list({p.get("doctor_id") for p in prescriptions if p.get("doctor_id") is not None})
    doctors_by_id = {}
    users_by_id = {}
    if doctor_ids:
        docs = list(db[DOCTORS_COLLECTION].find({"id": {"$in": doctor_ids}}, {"_id": 0}))
        doctors_by_id = {d["id"]: d for d in docs}
        user_ids = list({d.get("user_id") for d in docs if d.get("user_id") is not None})
        if user_ids:
            users = list(
                db[USERS_COLLECTION].find(
                    {"id": {"$in": user_ids}},
                    {"_id": 0, "id": 1, "name": 1, "license_number": 1},
                )
            )
            users_by_id = {u["id"]: u for u in users}

    presc_list = []
    for p in prescriptions:
        doc_info = doctors_by_id.get(p.get("doctor_id"), {})
        doc_user = users_by_id.get(doc_info.get("user_id"), {})
        presc_list.append({
            "id": p["id"],
            "diagnosis": p["diagnosis"],
            "created_at": p["created_at"].isoformat() if p.get("created_at") else None,
            "is_dispensed": p.get("is_dispensed", False),
            "integrity_sealed": bool(p.get("current_hash")),
            "items": p.get("items", []),
            "doctor_name": doc_user.get("name") or "Verified Doctor",
            "doctor_specialization": doc_info.get("specialization") or "",
            "hospital_name": doc_info.get("hospital_name") or "",
            "doctor_license_number": doc_user.get("license_number") or "",
        })

    return {
        "id": patient["id"],
        "full_name": patient.get("full_name"),
        "dob": patient.get("dob"),
        "gender": patient.get("gender"),
        "blood_group": patient.get("blood_group"),
        "allergies": patient.get("allergies"),
        "emergency_contact": patient.get("emergency_contact"),
        "prescriptions": presc_list,
    }


@router.get("/qr/{patient_id}", response_model=QRResponse)
def get_patient_qr(
    patient_id: int,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    patient = db[PATIENTS_COLLECTION].find_one(
        {"id": patient_id},
        {"_id": 0, "id": 1, "user_id": 1, "qr_token": 1},
    )
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    _assert_can_access_patient(patient, current_user)

    qr_token = patient.get("qr_token")
    if not qr_token:
        qr_token = generate_patient_qr_code(patient_id)
        db[PATIENTS_COLLECTION].update_one(
            {"id": patient_id},
            {"$set": {"qr_token": qr_token}},
        )
    return {"qr_code": qr_token}


class QRRequest(BaseModel):
    qr_string: str


@router.post("/qr/lookup")
def lookup_qr(
    data: QRRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] not in ["doctor", "pharmacy", "admin"]:
        raise HTTPException(status_code=403, detail="Only verified doctors, pharmacies, or admins can look up QR codes")
    if current_user["role"] in ["doctor", "pharmacy"] and not is_user_approved(current_user):
        raise HTTPException(
            status_code=403,
            detail=f"Your {current_user['role']} account is pending admin verification.",
        )

    qr_string = data.qr_string.strip()
    if not qr_string.startswith("ml_") or len(qr_string) < 16:
        raise HTTPException(status_code=400, detail="Invalid QR code")

    patient = db[PATIENTS_COLLECTION].find_one(
        {"qr_token": qr_string},
        {"_id": 0, "id": 1, "full_name": 1},
    )
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return {"patient_id": patient["id"], "full_name": patient.get("full_name")}
