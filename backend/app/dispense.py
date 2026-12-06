from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Prescription, DispenseLog, User
from app.schemas import DispenseRequest, DispenseResponse
from app.auth import get_current_user, get_current_user_role

router = APIRouter(prefix="/dispense", tags=["Dispense"])

@router.post("/", response_model=DispenseResponse)
def dispense_prescription(data: DispenseRequest,
                          db: Session = Depends(get_db),
                          current_user: User = Depends(get_current_user)):
    if current_user.role != "pharmacy":
        raise HTTPException(status_code=403, detail="Only pharmacy can dispense")
    # Atomic update: lock row and check flag
    prescription = db.query(Prescription).filter(
        Prescription.id == data.prescription_id,
        Prescription.is_dispensed == False
    ).with_for_update().first()
    if not prescription:
        raise HTTPException(status_code=400, detail="Prescription already dispensed or invalid")
    # Mark dispensed
    prescription.is_dispensed = True
    # Create log
    log = DispenseLog(
        prescription_id=prescription.id,
        pharmacy_name=data.pharmacy_name
    )
    db.add(log)
    db.commit()
    return {
        "status": "dispensed",
        "tx_hash": prescription.current_hash
    }