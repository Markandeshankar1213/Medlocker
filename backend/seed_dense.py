from datetime import datetime, timedelta
from random import choice, randint
from app.database import SessionLocal, engine, Base
from app.models import User, Patient, Doctor, Prescription, PrescriptionItem, DispenseLog, AuditLog
from app.auth import hash_password
from app.utils import compute_prescription_hash
from app.schemas import PrescriptionItemCreate

# Realistic disease names and corresponding medicines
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
    random_days = randint(0, delta.days)
    return start + timedelta(days=random_days)

def seed():
    # Clean slate
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # ========== 1. CREATE USERS (original demo users) ==========
        pw_hash = hash_password("password123")

        # Original users
        admin = User(name="Admin User", email="admin@medlocker.com", password_hash=pw_hash, role="admin")
        pharmacy = User(name="Apollo Pharmacy", email="pharma@medlocker.com", password_hash=pw_hash, role="pharmacy", wallet_address="0x111122223333")
        doc1 = User(name="Dr. Amit Sharma", email="amit@hospital.com", password_hash=pw_hash, role="doctor", wallet_address="0x444455556666")
        doc2 = User(name="Dr. Neha Gupta", email="neha@hospital.com", password_hash=pw_hash, role="doctor", wallet_address="0x777788889999")
        pat1 = User(name="Rahul Verma", email="rahul@gmail.com", password_hash=pw_hash, role="patient", wallet_address="0xaaaabbbbcccc")
        pat2 = User(name="Priya Singh", email="priya@gmail.com", password_hash=pw_hash, role="patient", wallet_address="0xddddeeeeffff")

        # Additional patients for more data
        pat3 = User(name="Vikram Patel", email="vikram@gmail.com", password_hash=pw_hash, role="patient")
        pat4 = User(name="Ananya Iyer", email="ananya@gmail.com", password_hash=pw_hash, role="patient")
        pat5 = User(name="Rohan Mehta", email="rohan@gmail.com", password_hash=pw_hash, role="patient")
        pat6 = User(name="Sneha Reddy", email="sneha@gmail.com", password_hash=pw_hash, role="patient")

        db.add_all([admin, pharmacy, doc1, doc2, pat1, pat2, pat3, pat4, pat5, pat6])
        db.flush()

        # ========== 2. CREATE PATIENT PROFILES ==========
        patients = [
            Patient(user_id=pat1.id, full_name="Rahul Verma", dob="1990-05-14", gender="Male", blood_group="O+", allergies="None"),
            Patient(user_id=pat2.id, full_name="Priya Singh", dob="1985-11-22", gender="Female", blood_group="A-", allergies="Penicillin"),
            Patient(user_id=pat3.id, full_name="Vikram Patel", dob="1978-03-10", gender="Male", blood_group="B+", allergies="Sulfa"),
            Patient(user_id=pat4.id, full_name="Ananya Iyer", dob="1995-07-30", gender="Female", blood_group="AB+", allergies="None"),
            Patient(user_id=pat5.id, full_name="Rohan Mehta", dob="2000-01-17", gender="Male", blood_group="O-", allergies="Peanuts"),
            Patient(user_id=pat6.id, full_name="Sneha Reddy", dob="1988-09-05", gender="Female", blood_group="A+", allergies="Latex"),
        ]
        db.add_all(patients)
        db.flush()

        # ========== 3. CREATE DOCTOR PROFILES ==========
        doctor1 = Doctor(user_id=doc1.id, specialization="Cardiologist", hospital_name="Fortis Hospital")
        doctor2 = Doctor(user_id=doc2.id, specialization="General Physician", hospital_name="Max Super Speciality")
        db.add_all([doctor1, doctor2])
        db.flush()

        # ========== 4. CREATE MANY PRESCRIPTIONS ==========
        # We'll generate prescriptions for each patient over the last 2 years
        end_date = datetime.utcnow()
        start_date = end_date - timedelta(days=730)   # 2 years

        prescription_count = 0

        for patient in patients:
            num_prescriptions = randint(8, 15)   # each patient gets 8‑15 prescriptions
            last_hash = "GENESIS"
            for _ in range(num_prescriptions):
                # Pick a random disease and medicines
                disease, medicines = choice(DISEASES)
                # Create items
                items = []
                for med in medicines:
                    items.append(PrescriptionItemCreate(
                        medicine=med.split(" ")[0],
                        dosage=med,
                        duration=f"{randint(5, 30)} days",
                        quantity=str(randint(10, 60))
                    ))
                
                # Compute hash
                current_hash = compute_prescription_hash(last_hash, disease, items)

                # Random doctor
                presc_doctor = choice([doctor1, doctor2])

                # Random date
                presc_date = random_date(start_date, end_date)

                # Some will be dispensed
                is_dispensed = choice([True, False, True, False, False])  # 40% chance dispensed

                prescription = Prescription(
                    patient_id=patient.id,
                    doctor_id=presc_doctor.id,
                    diagnosis=disease,
                    current_hash=current_hash,
                    previous_hash=last_hash,
                    is_dispensed=is_dispensed,
                    created_at=presc_date
                )
                db.add(prescription)
                db.flush()

                # Add items
                for item in items:
                    db.add(PrescriptionItem(
                        prescription_id=prescription.id,
                        medicine=item.medicine,
                        dosage=item.dosage,
                        duration=item.duration,
                        quantity=item.quantity
                    ))
                
                # If dispensed, create a log
                if is_dispensed:
                    dispense_log = DispenseLog(
                        prescription_id=prescription.id,
                        pharmacy_name="Apollo Pharmacy",
                        dispensed_at=presc_date + timedelta(days=randint(0, 5))
                    )
                    db.add(dispense_log)

                # Update hash chain
                last_hash = current_hash
                prescription_count += 1

        # ========== 5. ADD AUDIT LOGS ==========
        db.add_all([
            AuditLog(action="SEED", actor="System", details=f"Generated {prescription_count} prescriptions for demo"),
        ])

        db.commit()
        print(f"✅ Dense seed complete! Created {prescription_count} prescriptions across {len(patients)} patients.")

    except Exception as e:
        db.rollback()
        print(f"❌ Error: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed()