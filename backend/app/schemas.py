from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import datetime

# Auth
class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str  # patient, doctor, pharmacy
    license_number: Optional[str] = None
    certificate_image: Optional[str] = None
    specialization: Optional[str] = None
    hospital_name: Optional[str] = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class LoginResponse(BaseModel):
    access_token: str
    role: str
    user_id: int
    verification_status: str = "approved"
    rejection_reason: Optional[str] = None

class TokenData(BaseModel):
    user_id: int
    role: str

# Patient
class PatientCreate(BaseModel):
    user_id: int
    full_name: str
    dob: Optional[str] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: Optional[str] = None
    emergency_contact: Optional[str] = None

class PatientResponse(BaseModel):
    id: int
    user_id: int
    full_name: str
    dob: Optional[str]
    gender: Optional[str]
    blood_group: Optional[str]
    allergies: Optional[str]
    emergency_contact: Optional[str]

# Prescription Items
class PrescriptionItemCreate(BaseModel):
    medicine: str
    dosage: Optional[str] = None
    duration: Optional[str] = None
    quantity: Optional[str] = None

class PrescriptionItemResponse(BaseModel):
    id: int
    medicine: str
    dosage: Optional[str]
    duration: Optional[str]
    quantity: Optional[str]

# Prescription
class PrescriptionCreate(BaseModel):
    patient_id: int
    doctor_id: Optional[int] = None   # ← now optional
    diagnosis: str
    items: List[PrescriptionItemCreate]

class PrescriptionResponse(BaseModel):
    id: int
    patient_id: int
    doctor_id: int
    diagnosis: str
    created_at: datetime
    current_hash: str
    previous_hash: Optional[str]
    is_dispensed: bool
    items: List[PrescriptionItemResponse]

# Dispense
class DispenseRequest(BaseModel):
    prescription_id: int
    pharmacy_name: str

class DispenseResponse(BaseModel):
    status: str
    tx_hash: str

# QR
class QRResponse(BaseModel):
    qr_code: str

# Summary
class SummaryResponse(BaseModel):
    summary: str

# Analytics
class DiseaseStats(BaseModel):
    # dynamic dict
    pass