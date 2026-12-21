from datetime import datetime, timedelta
from random import choice, randint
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

DISEASES = [
    ("Hypertension", ["Amlodipine 5mg", "Losartan 50mg"]),
    ("Type 2 Diabetes", ["Metformin 500mg", "Glipizide 5mg"]),
    ("Migraine", ["Sumatriptan 50mg", "Ibuprofen 400mg"]),
    ("Viral Fever", ["Paracetamol 500mg", "Cough Syrup"]),
    ("COVID-19", ["Remdesivir 100mg", "Dexamethasone 6mg"]),
    ("Asthma", ["Salbutamol Inhaler", "Montelukast 10mg"]),
    ("Allergic Rhinitis", ["Cetirizine 10mg", "Fluticasone Nasal Spray"]),
    ("Gastritis", ["Omeprazole 20mg", "Antacid"]),
    ("Anemia", ["Ferrous Sulfate 325mg", "Vitamin B12"]),
    ("Urinary Tract Infection", ["Ciprofloxacin 250mg", "Phenazopyridine 100mg"]),
    ("Back Pain", ["Diclofenac 50mg", "Physical Therapy"]),
    ("Insomnia", ["Melatonin 5mg", "Zolpidem 10mg"]),
]


def random_date(start, end):
    delta = end - start
    return start + timedelta(days=randint(0, delta.days))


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

    pw_hash = hash_password("password123")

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

    # 1. CREATE USERS
    add_user("Admin User", "admin@medlocker.com", "admin")
    add_user("Apollo Pharmacy", "pharma@medlocker.com", "pharmacy", "0x111122223333")
    doc1_uid = add_user("Dr. Amit Sharma", "amit@hospital.com", "doctor", "0x444455556666")
    doc2_uid = add_user("Dr. Neha Gupta", "neha@hospital.com", "doctor", "0x777788889999")

    patient_specs = [
        ("Rahul Verma", "rahul@gmail.com", "0xaaaabbbbcccc", "1990-05-14", "Male", "O+", "None"),
        ("Priya Singh", "priya@gmail.com", "0xddddeeeeffff", "1985-11-22", "Female", "A-", "Penicillin"),
        ("Vikram Patel", "vikram@gmail.com", None, "1978-03-10", "Male", "B+", "Sulfa"),
        ("Ananya Iyer", "ananya@gmail.com", None, "1995-07-30", "Female", "AB+", "None"),
        ("Rohan Mehta", "rohan@gmail.com", None, "2000-01-17", "Male", "O-", "Peanuts"),
        ("Sneha Reddy", "sneha@gmail.com", None, "1988-09-05", "Female", "A+", "Latex"),
    ]

    # 2. CREATE PATIENT PROFILES
    patient_ids = []
    for full_name, email, wallet, dob, gender, blood_group, allergies in patient_specs:
        uid = add_user(full_name, email, "patient", wallet)
        pid = get_next_id(PATIENTS_COLLECTION, db)
        db[PATIENTS_COLLECTION].insert_one({
            "id": pid,
            "user_id": uid,
            "full_name": full_name,
            "dob": dob,
            "gender": gender,
            "blood_group": blood_group,
            "allergies": allergies,
            "emergency_contact": "",
            "ai_summary_cache": None,
            "ai_summary_updated_at": None,
        })
        patient_ids.append(pid)

    # 3. CREATE DOCTOR PROFILES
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

    # 4. CREATE MANY PRESCRIPTIONS
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=730)
    prescription_count = 0

    for pid in patient_ids:
        num_prescriptions = randint(8, 15)
        last_hash = "GENESIS"
        for _ in range(num_prescriptions):
            disease, medicines = choice(DISEASES)
            items = [
                PrescriptionItemCreate(
                    medicine=med.split(" ")[0],
                    dosage=med,
                    duration=f"{randint(5, 30)} days",
                    quantity=str(randint(10, 60)),
                )
                for med in medicines
            ]
            current_hash = compute_prescription_hash(last_hash, disease, items)
            presc_date = random_date(start_date, end_date)
            is_dispensed = choice([True, False, True, False, False])
            presc_id = get_next_id(PRESCRIPTIONS_COLLECTION, db)

            embedded_items = []
            for idx, item in enumerate(items, start=1):
                data = item.model_dump() if hasattr(item, "model_dump") else item.dict()
                embedded_items.append({"id": idx, **data})

            db[PRESCRIPTIONS_COLLECTION].insert_one({
                "id": presc_id,
                "patient_id": pid,
                "doctor_id": choice([doctor1_id, doctor2_id]),
                "diagnosis": disease,
                "created_at": presc_date,
                "current_hash": current_hash,
                "previous_hash": last_hash,
                "is_dispensed": is_dispensed,
                "items": embedded_items,
            })

            if is_dispensed:
                db[DISPENSE_LOGS_COLLECTION].insert_one({
                    "id": get_next_id(DISPENSE_LOGS_COLLECTION, db),
                    "prescription_id": presc_id,
                    "pharmacy_name": "Apollo Pharmacy",
                    "dispensed_at": presc_date + timedelta(days=randint(0, 5)),
                })

            last_hash = current_hash
            prescription_count += 1

    # 5. AUDIT LOG
    db[AUDIT_LOGS_COLLECTION].insert_one({
        "id": get_next_id(AUDIT_LOGS_COLLECTION, db),
        "action": "SEED",
        "actor": "System",
        "timestamp": datetime.utcnow(),
        "details": f"Generated {prescription_count} prescriptions for demo",
    })

    print(f"Dense seed complete! Created {prescription_count} prescriptions across {len(patient_ids)} patients in MongoDB.")


if __name__ == "__main__":
    seed()
