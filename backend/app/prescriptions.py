from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.blockchain import store_prescription_hash_onchain
from app.models import Prescription, PrescriptionItem, Patient, Doctor, User
from app.schemas import PrescriptionCreate, PrescriptionResponse
from app.auth import get_current_user, get_current_user_role
from app.utils import compute_prescription_hash

router = APIRouter(prefix="/prescriptions", tags=["Prescriptions"])

@router.post("/", response_model=dict)
def create_prescription(data: PrescriptionCreate,
                        db: Session = Depends(get_db),
                        current_user: User = Depends(get_current_user)):
    # Only doctors can create prescriptions
    if current_user.role != "doctor":
        raise HTTPException(status_code=403, detail="Only doctors can create prescriptions")

    # Get the doctor profile linked to this user
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor profile not found")

    # Validate the patient
    patient = db.query(Patient).filter(Patient.id == data.patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Hash chaining logic (unchanged)
    last_prescription = db.query(Prescription).filter(
        Prescription.patient_id == data.patient_id
    ).order_by(Prescription.created_at.desc()).with_for_update().first()
    previous_hash = last_prescription.current_hash if last_prescription else "GENESIS"
    new_hash = compute_prescription_hash(previous_hash, data.diagnosis, data.items)

    # Create the prescription using the doctor's actual ID
    prescription = Prescription(
        patient_id=data.patient_id,
        doctor_id=doctor.id,           # <-- now derived automatically
        diagnosis=data.diagnosis,
        current_hash=new_hash,
        previous_hash=previous_hash,
        is_dispensed=False
    )
    db.add(prescription)
    db.flush()

    for item_data in data.items:
        item = PrescriptionItem(
            prescription_id=prescription.id,
            medicine=item_data.medicine,
            dosage=item_data.dosage,
            duration=item_data.duration,
            quantity=item_data.quantity
        )
        db.add(item)

    db.commit()
    db.refresh(prescription)

    # Blockchain integration (already in place)
    try:
        blockchain_tx = store_prescription_hash_onchain(prescription.id, new_hash)
    except Exception as e:
        blockchain_tx = f"offchain-{new_hash[:8]}"

    return {
        "id": prescription.id,
        "current_hash": prescription.current_hash,
        "blockchain_tx": blockchain_tx,
        "previous_hash": prescription.previous_hash
    }