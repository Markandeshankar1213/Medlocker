from datetime import datetime
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pymongo import ASCENDING, DESCENDING
from pymongo.database import Database

from app.auth import get_current_user, is_user_approved, _log_audit
from app.blockchain import store_prescription_hash_onchain
from app.database import get_db, get_next_id
from app.models import (
    DOCTORS_COLLECTION,
    PATIENTS_COLLECTION,
    PRESCRIPTIONS_COLLECTION,
)
from app.patients import _assert_can_access_patient
from app.realtime import manager
from app.schemas import PrescriptionCreate, PrescriptionItemCreate
from app.utils import compute_prescription_hash

router = APIRouter(prefix="/prescriptions", tags=["Prescriptions"])


@router.post("/", response_model=dict)
def create_prescription(
    data: PrescriptionCreate,
    background_tasks: BackgroundTasks,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "doctor":
        raise HTTPException(status_code=403, detail="Only doctors can create prescriptions")
    if not is_user_approved(current_user):
        raise HTTPException(
            status_code=403,
            detail="Your doctor account is pending admin verification.",
        )

    doctor = db[DOCTORS_COLLECTION].find_one({"user_id": current_user["id"]}, {"_id": 0})
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor profile not found")

    patient = db[PATIENTS_COLLECTION].find_one({"id": data.patient_id}, {"_id": 1})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Hash chaining logic using the latest prescription for this patient
    last_prescription = db[PRESCRIPTIONS_COLLECTION].find_one(
        {"patient_id": data.patient_id},
        {"_id": 0, "current_hash": 1},
        sort=[("created_at", DESCENDING), ("id", DESCENDING)],
    )
    previous_hash = last_prescription["current_hash"] if last_prescription else "GENESIS"
    new_hash = compute_prescription_hash(previous_hash, data.diagnosis, data.items)

    prescription_id = get_next_id(PRESCRIPTIONS_COLLECTION, db)
    embedded_items = []
    for idx, item_data in enumerate(data.items, start=1):
        embedded_items.append({
            "id": idx,
            "medicine": item_data.medicine,
            "dosage": item_data.dosage,
            "duration": item_data.duration,
            "quantity": item_data.quantity,
        })

    prescription_doc = {
        "id": prescription_id,
        "patient_id": data.patient_id,
        "doctor_id": doctor["id"],
        "diagnosis": data.diagnosis,
        "created_at": datetime.utcnow(),
        "current_hash": new_hash,
        "previous_hash": previous_hash,
        "is_dispensed": False,
        "items": embedded_items,
    }
    db[PRESCRIPTIONS_COLLECTION].insert_one(prescription_doc)

    # Clear cached AI summary so the next lookup reflects the new prescription
    db[PATIENTS_COLLECTION].update_one(
        {"id": data.patient_id},
        {"$set": {"ai_summary_cache": None, "ai_summary_updated_at": None}},
    )

    _log_audit(
        db,
        "PRESCRIPTION_CREATED",
        current_user["email"],
        f"Created Rx #{prescription_id} for Patient #{data.patient_id} ({data.diagnosis})",
    )

    # Blockchain integration (with automatic off-chain fallback)
    try:
        blockchain_tx = store_prescription_hash_onchain(prescription_id, new_hash)
    except Exception:
        blockchain_tx = f"offchain-{new_hash[:8]}"

    # Notify connected Patient, Doctor, and Pharmacy clients in real time
    background_tasks.add_task(
        manager.broadcast,
        {
            "type": "prescription_created",
            "patient_id": data.patient_id,
            "prescription_id": prescription_id,
            "diagnosis": data.diagnosis,
        },
    )

    return {
        "id": prescription_id,
        "current_hash": new_hash,
        "blockchain_tx": blockchain_tx,
        "previous_hash": previous_hash,
    }


@router.get("/verify/{patient_id}")
def verify_prescription_chain(
    patient_id: int,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """Recompute and verify every SHA-256 hash link in a patient's prescription chain."""
    patient = db[PATIENTS_COLLECTION].find_one({"id": patient_id}, {"_id": 0})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    _assert_can_access_patient(patient, current_user)

    prescriptions = list(
        db[PRESCRIPTIONS_COLLECTION]
        .find({"patient_id": patient_id}, {"_id": 0})
        .sort([("created_at", ASCENDING), ("id", ASCENDING)])
    )

    expected_previous = "GENESIS"
    blocks = []
    broken_count = 0

    for p in prescriptions:
        items_for_hash = [
            PrescriptionItemCreate(
                medicine=item.get("medicine", ""),
                dosage=item.get("dosage"),
                duration=item.get("duration"),
                quantity=item.get("quantity"),
            )
            for item in p.get("items", [])
        ]
        stored_previous = p.get("previous_hash") or ""
        stored_hash = p.get("current_hash") or ""
        previous_match = stored_previous == expected_previous
        expected_hash = compute_prescription_hash(stored_previous, p.get("diagnosis", ""), items_for_hash)
        hash_match = stored_hash == expected_hash

        # Strict integrity: both link pointer and recomputed payload hash must match
        is_valid = previous_match and hash_match
        error = None
        if not previous_match and not hash_match:
            error = "Previous hash link broken AND prescription data modified."
        elif not previous_match:
            error = "Previous hash link broken (record inserted/deleted/reordered)."
        elif not hash_match:
            error = "Prescription data modified after signing (SHA-256 mismatch)."

        if not is_valid:
            broken_count += 1

        blocks.append({
            "id": p["id"],
            "diagnosis": p.get("diagnosis", ""),
            "created_at": p["created_at"].isoformat() if p.get("created_at") else None,
            "is_dispensed": p.get("is_dispensed", False),
            "previous_hash": stored_previous,
            "expected_previous": expected_previous,
            "current_hash": stored_hash,
            "expected_hash": expected_hash,
            "valid": is_valid,
            "error": error,
        })
        expected_previous = stored_hash

    return {
        "patient_id": patient_id,
        "patient_name": patient.get("full_name"),
        "total_prescriptions": len(blocks),
        "chain_valid": broken_count == 0,
        "broken_count": broken_count,
        "checked_at": datetime.utcnow().isoformat(),
        "blocks": blocks,
    }
