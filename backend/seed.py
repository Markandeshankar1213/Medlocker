from datetime import datetime
from app.database import SessionLocal, engine, Base
from app.models import User, Patient, Doctor, Prescription, PrescriptionItem, DispenseLog, AuditLog
from app.auth import hash_password
from app.utils import compute_prescription_hash
from app.schemas import PrescriptionItemCreate

def seed():
    # Dropping all tables first ensures you get a clean slate every time you run the seed script
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    
    try:
        print("🌱 Seeding MedLocker Database...")
        
        # 1. CREATE USERS
        # Using simple passwords for testing
        pw_hash = hash_password("password123")
        
        user_admin = User(name="Admin User", email="admin@medlocker.com", password_hash=pw_hash, role="admin")
        user_pharmacy = User(name="Apollo Pharmacy", email="pharmacy@medlocker.com", password_hash=pw_hash, role="pharmacy", wallet_address="0x111122223333")
        user_doc1 = User(name="Dr. Amit Sharma", email="amit@hospital.com", password_hash=pw_hash, role="doctor", wallet_address="0x444455556666")
        user_doc2 = User(name="Dr. Neha Gupta", email="neha@hospital.com", password_hash=pw_hash, role="doctor", wallet_address="0x777788889999")
        user_pat1 = User(name="Rahul Verma", email="rahul@gmail.com", password_hash=pw_hash, role="patient", wallet_address="0xaaaabbbbcccc")
        user_pat2 = User(name="Priya Singh", email="priya@gmail.com", password_hash=pw_hash, role="patient", wallet_address="0xddddeeeeffff")
        
        db.add_all([user_admin, user_pharmacy, user_doc1, user_doc2, user_pat1, user_pat2])
        db.flush()

        # 2. CREATE PATIENTS
        patient1 = Patient(
            user_id=user_pat1.id, full_name="Rahul Verma", dob="1990-05-14",
            gender="Male", blood_group="O+", allergies="None", emergency_contact="9876543210",
            ai_summary_cache="Patient has a history of mild hypertension. No known allergies.",
            ai_summary_updated_at=datetime.utcnow()
        )
        patient2 = Patient(
            user_id=user_pat2.id, full_name="Priya Singh", dob="1985-11-22",
            gender="Female", blood_group="A-", allergies="Penicillin", emergency_contact="9123456789"
        )
        db.add_all([patient1, patient2])
        db.flush()

        # 3. CREATE DOCTORS
        doctor1 = Doctor(user_id=user_doc1.id, specialization="Cardiologist", hospital_name="Fortis Hospital")
        doctor2 = Doctor(user_id=user_doc2.id, specialization="General Physician", hospital_name="Max Super Speciality")
        db.add_all([doctor1, doctor2])
        db.flush()

        # 4. CREATE PRESCRIPTIONS (Testing the Hash Chain)
        
        # --- PRESCRIPTION 1 (GENESIS) ---
        items1 = [PrescriptionItemCreate(medicine="Amlodipine", dosage="5mg once daily", duration="30 days", quantity="30 tablets")]
        hash1 = compute_prescription_hash("GENESIS", "Mild Hypertension", items1)
        
        presc1 = Prescription(
            patient_id=patient1.id, doctor_id=doctor1.id, diagnosis="Mild Hypertension",
            current_hash=hash1, previous_hash="GENESIS", is_dispensed=True
        )
        db.add(presc1)
        db.flush()
        
        # Add Items for Presc 1
        for item in items1:
            # Note: Used model_dump() if using Pydantic V2, or dict() for V1
            item_data = item.model_dump() if hasattr(item, 'model_dump') else item.dict()
            db.add(PrescriptionItem(prescription_id=presc1.id, **item_data))
        
        # --- PRESCRIPTION 2 (CHAINED TO PRESCRIPTION 1) ---
        items2 = [
            PrescriptionItemCreate(medicine="Paracetamol", dosage="500mg twice daily", duration="5 days", quantity="10 tablets"),
            PrescriptionItemCreate(medicine="Cough Syrup", dosage="10ml thrice daily", duration="5 days", quantity="1 bottle")
        ]
        hash2 = compute_prescription_hash(hash1, "Viral Fever and Cough", items2)
        
        presc2 = Prescription(
            patient_id=patient1.id, doctor_id=doctor2.id, diagnosis="Viral Fever and Cough",
            current_hash=hash2, previous_hash=hash1, is_dispensed=False
        )
        db.add(presc2)
        db.flush()
        
        # Add Items for Presc 2
        for item in items2:
            item_data = item.model_dump() if hasattr(item, 'model_dump') else item.dict()
            db.add(PrescriptionItem(prescription_id=presc2.id, **item_data))

        # 5. CREATE LOGS
        dispense_log = DispenseLog(prescription_id=presc1.id, pharmacy_name="Apollo Pharmacy")
        
        audit1 = AuditLog(action="CREATED", actor="amit@hospital.com", details="Created prescription ID 1")
        audit2 = AuditLog(action="DISPENSED", actor="pharmacy@medlocker.com", details="Dispensed prescription ID 1")
        audit3 = AuditLog(action="CREATED", actor="neha@hospital.com", details="Created prescription ID 2")
        
        db.add_all([dispense_log, audit1, audit2, audit3])
        
        db.commit()
        print("✅ Boom! Seed data created successfully with full hash chains!")

    except Exception as e:
        db.rollback()
        print(f"❌ Error seeding database: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed()