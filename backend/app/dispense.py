from datetime import datetime
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pymongo import ReturnDocument
from pymongo.database import Database

from app.auth import get_current_user, is_user_approved, _log_audit
from app.database import get_db, get_next_id
from app.models import DISPENSE_LOGS_COLLECTION, PRESCRIPTIONS_COLLECTION
from app.realtime import manager
from app.schemas import DispenseRequest, DispenseResponse

router = APIRouter(prefix="/dispense", tags=["Dispense"])


@router.post("/", response_model=DispenseResponse)
def dispense_prescription(
    data: DispenseRequest,
    background_tasks: BackgroundTasks,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "pharmacy":
        raise HTTPException(status_code=403, detail="Only pharmacy can dispense")
    if not is_user_approved(current_user):
        raise HTTPException(
            status_code=403,
            detail="Your pharmacy account is pending admin verification.",
        )

    # Atomic check-and-update in MongoDB
    prescription = db[PRESCRIPTIONS_COLLECTION].find_one_and_update(
        {"id": data.prescription_id, "is_dispensed": False},
        {"$set": {"is_dispensed": True}},
        projection={"_id": 0, "id": 1, "patient_id": 1},
        return_document=ReturnDocument.AFTER,
    )
    if not prescription:
        raise HTTPException(status_code=400, detail="Prescription already dispensed or invalid")

    log_doc = {
        "id": get_next_id(DISPENSE_LOGS_COLLECTION, db),
        "prescription_id": prescription["id"],
        "pharmacy_name": data.pharmacy_name,
        "dispensed_at": datetime.utcnow(),
    }
    db[DISPENSE_LOGS_COLLECTION].insert_one(log_doc)

    _log_audit(
        db,
        "PRESCRIPTION_DISPENSED",
        current_user["email"],
        f"Dispensed Rx #{prescription['id']} for Patient #{prescription['patient_id']} by {data.pharmacy_name}",
    )

    # Notify only the owning patient and approved staff/admins in real time
    background_tasks.add_task(
        manager.send_prescription_event,
        prescription["patient_id"],
        {
            "type": "prescription_dispensed",
            "patient_id": prescription["patient_id"],
            "prescription_id": prescription["id"],
        },
    )

    return {
        "status": "dispensed",
        "prescription_id": prescription["id"],
    }
