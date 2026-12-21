from datetime import datetime
from app.auth import hash_password
from app.database import db, get_next_id, init_db
from app.models import (
    AUDIT_LOGS_COLLECTION,
    COUNTERS_COLLECTION,
    DISPENSE_LOGS_COLLECTION,
    DOCTORS_COLLECTION,
    PATIENTS_COLLECTION,
    PRESCRIPTIONS_COLLECTION,
    USERS_COLLECTION,
)
from app.schemas import PrescriptionItemCreate
from app.utils import compute_prescription_hash


def seed():
    collections = [
        USERS_COLLECTION,
        PATIENTS_COLLECTION,
        DOCTORS_COLLECTION,
        PRESCRIPTIONS_COLLECTION,
        DISPENSE_LOGS_COLLECTION,
        AUDIT_LOGS_COLLECTION,
        COUNTERS_COLLECTION,
    ]
    for name in collections:
        db[name].drop()
    init_db()

    print("Seeding MedLocker MongoDB Database...")

    pw_hash = hash_password("password123")

    # 1. CREATE USERS
    def add_user(name, email, role, wallet_address=None):
        uid = get_next_id(USERS_COLLECTION, db)
        db[USERS_COLLECTION].insert_one({
            "id": uid,
            "name": name,
            "email": email,
            "password_hash": pw_hash,
            "role": role,
            "wallet_address": wallet_address,
        })
        return uid

    add_user("Admin User", "admin@medlocker.com", "admin")
    add_user("Apollo Pharmacy", "pharmacy@medlocker.com", "pharmacy", "0x111122223333")
    doc1_uid = add_user("Dr. Amit Sharma", "amit@hospital.com", "doctor", "0x444455556666")
    doc2_uid = add_user("Dr. Neha Gupta", "neha@hospital.com", "doctor", "0x777788889999")
    pat1_uid = add_user("Rahul Verma", "rahul@gmail.com", "patient", "0xaaaabbbbcccc")
    pat2_uid = add_user("Priya Singh", "priya@gmail.com", "patient", "0xddddeeeeffff")

    # 2. CREATE PATIENTS
    patient1_id = get_next_id(PATIENTS_COLLECTION, db)
    db[PATIENTS_COLLECTION].insert_one({
        "id": patient1_id,
        "user_id": pat1_uid,
        "full_name": "Rahul Verma",
        "dob": "1990-05-14",
        "gender": "Male",
        "blood_group": "O+",
        "allergies": "None",
        "emergency_contact": "9876543210",
        "ai_summary_cache": "Patient has a history of mild hypertension. No known allergies.",
        "ai_summary_updated_at": datetime.utcnow(),
    })

    patient2_id = get_next_id(PATIENTS_COLLECTION, db)
    db[PATIENTS_COLLECTION].insert_one({
        "id": patient2_id,
        "user_id": pat2_uid,
        "full_name": "Priya Singh",
        "dob": "1985-11-22",
        "gender": "Female",
        "blood_group": "A-",
        "allergies": "Penicillin",
        "emergency_contact": "9123456789",
        "ai_summary_cache": None,
        "ai_summary_updated_at": None,
    })

    # 3. CREATE DOCTORS
    doctor1_id = get_next_id(DOCTORS_COLLECTION, db)
    db[DOCTORS_COLLECTION].insert_one({
        "id": doctor1_id,
        "user_id": doc1_uid,
        "specialization": "Cardiologist",
        "hospital_name": "Fortis Hospital",
    })

    doctor2_id = get_next_id(DOCTORS_COLLECTION, db)
    db[DOCTORS_COLLECTION].insert_one({
        "id": doctor2_id,
        "user_id": doc2_uid,
        "specialization": "General Physician",
        "hospital_name": "Max Super Speciality",
    })

    # 4. CREATE PRESCRIPTIONS (Hash Chain)
    def item_to_dict(idx, item):
        data = item.model_dump() if hasattr(item, "model_dump") else item.dict()
        return {"id": idx, **data}

    items1 = [
        PrescriptionItemCreate(
            medicine="Amlodipine",
            dosage="5mg once daily",
            duration="30 days",
            quantity="30 tablets",
        )
    ]
    hash1 = compute_prescription_hash("GENESIS", "Mild Hypertension", items1)
    presc1_id = get_next_id(PRESCRIPTIONS_COLLECTION, db)
    db[PRESCRIPTIONS_COLLECTION].insert_one({
        "id": presc1_id,
        "patient_id": patient1_id,
        "doctor_id": doctor1_id,
        "diagnosis": "Mild Hypertension",
        "created_at": datetime.utcnow(),
        "current_hash": hash1,
        "previous_hash": "GENESIS",
        "is_dispensed": True,
        "items": [item_to_dict(i, item) for i, item in enumerate(items1, start=1)],
    })

    items2 = [
        PrescriptionItemCreate(
            medicine="Paracetamol",
            dosage="500mg twice daily",
            duration="5 days",
            quantity="10 tablets",
        ),
        PrescriptionItemCreate(
            medicine="Cough Syrup",
            dosage="10ml thrice daily",
            duration="5 days",
            quantity="1 bottle",
        ),
    ]
    hash2 = compute_prescription_hash(hash1, "Viral Fever and Cough", items2)
    presc2_id = get_next_id(PRESCRIPTIONS_COLLECTION, db)
    db[PRESCRIPTIONS_COLLECTION].insert_one({
        "id": presc2_id,
        "patient_id": patient1_id,
        "doctor_id": doctor2_id,
        "diagnosis": "Viral Fever and Cough",
        "created_at": datetime.utcnow(),
        "current_hash": hash2,
        "previous_hash": hash1,
        "is_dispensed": False,
        "items": [item_to_dict(i, item) for i, item in enumerate(items2, start=1)],
    })

    # 5. CREATE LOGS
    db[DISPENSE_LOGS_COLLECTION].insert_one({
        "id": get_next_id(DISPENSE_LOGS_COLLECTION, db),
        "prescription_id": presc1_id,
        "pharmacy_name": "Apollo Pharmacy",
        "dispensed_at": datetime.utcnow(),
    })

    audits = [
        ("CREATED", "amit@hospital.com", f"Created prescription ID {presc1_id}"),
        ("DISPENSED", "pharmacy@medlocker.com", f"Dispensed prescription ID {presc1_id}"),
        ("CREATED", "neha@hospital.com", f"Created prescription ID {presc2_id}"),
    ]
    for action, actor, details in audits:
        db[AUDIT_LOGS_COLLECTION].insert_one({
            "id": get_next_id(AUDIT_LOGS_COLLECTION, db),
            "action": action,
            "actor": actor,
            "timestamp": datetime.utcnow(),
            "details": details,
        })

    print("Seed data created successfully in MongoDB with full hash chains!")


if __name__ == "__main__":
    seed()
