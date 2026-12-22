from datetime import datetime, timedelta
import os
import secrets
from typing import Optional
from dotenv import load_dotenv
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from pymongo import DESCENDING
from pymongo.database import Database

from app.database import get_db, get_next_id
from app.models import (
    AUDIT_LOGS_COLLECTION,
    DOCTORS_COLLECTION,
    PATIENTS_COLLECTION,
    USERS_COLLECTION,
)
from app.realtime import manager
from app.schemas import LoginRequest, LoginResponse, RegisterRequest, TokenData

load_dotenv()

router = APIRouter(prefix="/auth", tags=["Authentication"])

_secret_env = os.getenv("SECRET_KEY", "").strip()
if not _secret_env:
    if os.getenv("RENDER") or os.getenv("ENVIRONMENT", "").lower() == "production":
        raise RuntimeError("SECRET_KEY environment variable must be set in production.")
    _secret_env = secrets.token_urlsafe(32)
SECRET_KEY = _secret_env
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 120))

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

ALLOWED_IMAGE_PREFIXES = (
    "data:image/jpeg;base64,",
    "data:image/jpg;base64,",
    "data:image/png;base64,",
    "data:image/webp;base64,",
)
MAX_AVATAR_LENGTH = 400_000       # ~300 KB base64
MAX_CERTIFICATE_LENGTH = 700_000  # ~500 KB base64


def _validate_image_data_url(data_url: str, max_length: int, label: str = "Image") -> str:
    if not data_url.startswith(ALLOWED_IMAGE_PREFIXES):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid {label.lower()} format. Use JPG, PNG, or WebP.",
        )
    if len(data_url) > max_length:
        raise HTTPException(
            status_code=400,
            detail=f"{label} is too large. Please pick a smaller image.",
        )
    return data_url


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Database = Depends(get_db),
) -> dict:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: int = payload.get("user_id")
        role: str = payload.get("role")
        if user_id is None or role is None:
            raise credentials_exception
        token_data = TokenData(user_id=user_id, role=role)
    except JWTError:
        raise credentials_exception

    user = db[USERS_COLLECTION].find_one({"id": token_data.user_id}, {"_id": 0})
    if user is None:
        raise credentials_exception
    return user


def get_current_user_role(role: str):
    """Dependency factory to restrict access by role."""
    def dependency(user: dict = Depends(get_current_user)):
        if user["role"] != role:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return dependency


def is_user_approved(user: dict) -> bool:
    """Legacy accounts without verification_status default to approved."""
    return user.get("verification_status", "approved") == "approved"


def _log_audit(db: Database, action: str, actor: str, details: str) -> None:
    db[AUDIT_LOGS_COLLECTION].insert_one({
        "id": get_next_id(AUDIT_LOGS_COLLECTION, db),
        "action": action,
        "actor": actor,
        "timestamp": datetime.utcnow(),
        "details": details,
    })


@router.post("/register", response_model=dict)
def register(
    data: RegisterRequest,
    background_tasks: BackgroundTasks,
    db: Database = Depends(get_db),
):
    if db[USERS_COLLECTION].find_one({"email": data.email}, {"_id": 1}):
        raise HTTPException(status_code=400, detail="Email already registered")
    if data.role not in ["patient", "doctor", "pharmacy"]:
        raise HTTPException(status_code=400, detail="Invalid role")

    requires_verification = data.role in ["doctor", "pharmacy"]
    license_number = (data.license_number or "").strip()
    certificate_image = None

    if requires_verification:
        if len(license_number) < 4:
            raise HTTPException(
                status_code=400,
                detail="Valid license/certificate number is required.",
            )
        if not data.certificate_image:
            raise HTTPException(
                status_code=400,
                detail="Please upload your degree or license certificate image.",
            )
        certificate_image = _validate_image_data_url(
            data.certificate_image, MAX_CERTIFICATE_LENGTH, "Certificate image"
        )

    verification_status = "pending" if requires_verification else "approved"
    now = datetime.utcnow()

    user_id = get_next_id(USERS_COLLECTION, db)
    user_doc = {
        "id": user_id,
        "name": data.name.strip(),
        "email": data.email,
        "password_hash": hash_password(data.password),
        "role": data.role,
        "wallet_address": None,
        "verification_status": verification_status,
        "license_number": license_number if requires_verification else None,
        "certificate_image": certificate_image,
        "rejection_reason": None,
        "submitted_at": now if requires_verification else None,
        "reviewed_at": None,
        "reviewed_by": None,
    }
    db[USERS_COLLECTION].insert_one(user_doc)

    # Auto-create profile for patient or doctor
    if data.role == "patient":
        patient_doc = {
            "id": get_next_id(PATIENTS_COLLECTION, db),
            "user_id": user_id,
            "full_name": data.name.strip(),
            "dob": "",
            "gender": "",
            "blood_group": "",
            "allergies": "",
            "emergency_contact": "",
            "ai_summary_cache": None,
            "ai_summary_updated_at": None,
        }
        db[PATIENTS_COLLECTION].insert_one(patient_doc)
    elif data.role == "doctor":
        doctor_doc = {
            "id": get_next_id(DOCTORS_COLLECTION, db),
            "user_id": user_id,
            "specialization": (data.specialization or "").strip(),
            "hospital_name": (data.hospital_name or "").strip(),
        }
        db[DOCTORS_COLLECTION].insert_one(doctor_doc)

    if requires_verification:
        _log_audit(
            db,
            "VERIFICATION_SUBMITTED",
            data.email,
            f"New {data.role} verification request (license: {license_number})",
        )
        background_tasks.add_task(
            manager.send_to_roles,
            ["admin"],
            {
                "type": "verification_requested",
                "user_id": user_id,
                "role": data.role,
                "name": user_doc["name"],
                "license_number": license_number,
            },
        )

    return {
        "id": user_id,
        "email": data.email,
        "role": data.role,
        "verification_status": verification_status,
    }


@router.post("/login", response_model=LoginResponse)
def login(data: LoginRequest, db: Database = Depends(get_db)):
    user = db[USERS_COLLECTION].find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token({"user_id": user["id"], "role": user["role"]})
    return {
        "access_token": token,
        "role": user["role"],
        "user_id": user["id"],
        "verification_status": user.get("verification_status", "approved"),
        "rejection_reason": user.get("rejection_reason"),
    }


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    current_password: Optional[str] = None
    new_password: Optional[str] = None
    specialization: Optional[str] = None
    hospital_name: Optional[str] = None
    avatar_url: Optional[str] = None


class ResubmitVerificationRequest(BaseModel):
    license_number: str
    certificate_image: str
    specialization: Optional[str] = None
    hospital_name: Optional[str] = None


class VerificationReviewRequest(BaseModel):
    action: str  # "approve" or "reject"
    reason: Optional[str] = None


def _build_me_response(user: dict, db: Database) -> dict:
    response = {
        "user_id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "avatar_url": user.get("avatar_url"),
        "verification_status": user.get("verification_status", "approved"),
        "license_number": user.get("license_number"),
        "rejection_reason": user.get("rejection_reason"),
        "submitted_at": user["submitted_at"].isoformat() if user.get("submitted_at") else None,
        "reviewed_at": user["reviewed_at"].isoformat() if user.get("reviewed_at") else None,
    }
    if user["role"] == "doctor":
        doctor = db[DOCTORS_COLLECTION].find_one(
            {"user_id": user["id"]},
            {"_id": 0, "specialization": 1, "hospital_name": 1},
        )
        response["specialization"] = doctor.get("specialization", "") if doctor else ""
        response["hospital_name"] = doctor.get("hospital_name", "") if doctor else ""
    return response


@router.get("/me")
def get_my_user(
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    return _build_me_response(current_user, db)


@router.patch("/me")
def update_my_user(
    data: UpdateProfileRequest,
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    user_updates = {}

    if data.name is not None:
        cleaned_name = data.name.strip()
        if not cleaned_name:
            raise HTTPException(status_code=400, detail="Name cannot be empty")
        user_updates["name"] = cleaned_name

    if data.new_password is not None:
        if not data.current_password:
            raise HTTPException(status_code=400, detail="Current password is required")
        if not verify_password(data.current_password, current_user["password_hash"]):
            raise HTTPException(status_code=400, detail="Current password is incorrect")
        if len(data.new_password) < 6:
            raise HTTPException(
                status_code=400,
                detail="New password must be at least 6 characters",
            )
        user_updates["password_hash"] = hash_password(data.new_password)

    if data.avatar_url is not None:
        if data.avatar_url == "":
            user_updates["avatar_url"] = None
        else:
            user_updates["avatar_url"] = _validate_image_data_url(
                data.avatar_url, MAX_AVATAR_LENGTH, "Image"
            )

    if user_updates:
        db[USERS_COLLECTION].update_one(
            {"id": current_user["id"]},
            {"$set": user_updates},
        )
        if "name" in user_updates and current_user["role"] == "patient":
            db[PATIENTS_COLLECTION].update_one(
                {"user_id": current_user["id"]},
                {"$set": {"full_name": user_updates["name"]}},
            )

    if current_user["role"] == "doctor":
        doctor_updates = {}
        if data.specialization is not None:
            doctor_updates["specialization"] = data.specialization.strip()
        if data.hospital_name is not None:
            doctor_updates["hospital_name"] = data.hospital_name.strip()
        if doctor_updates:
            db[DOCTORS_COLLECTION].update_one(
                {"user_id": current_user["id"]},
                {"$set": doctor_updates},
            )

    updated_user = db[USERS_COLLECTION].find_one(
        {"id": current_user["id"]}, {"_id": 0}
    )
    return {
        "message": "Profile updated successfully",
        "user": _build_me_response(updated_user, db),
    }


@router.post("/verification/resubmit")
def resubmit_verification(
    data: ResubmitVerificationRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    if current_user["role"] not in ["doctor", "pharmacy"]:
        raise HTTPException(
            status_code=403,
            detail="Only doctors and pharmacies require verification.",
        )

    license_number = data.license_number.strip()
    if len(license_number) < 4:
        raise HTTPException(
            status_code=400,
            detail="Valid license/certificate number is required.",
        )
    certificate_image = _validate_image_data_url(
        data.certificate_image, MAX_CERTIFICATE_LENGTH, "Certificate image"
    )

    now = datetime.utcnow()
    db[USERS_COLLECTION].update_one(
        {"id": current_user["id"]},
        {
            "$set": {
                "license_number": license_number,
                "certificate_image": certificate_image,
                "verification_status": "pending",
                "rejection_reason": None,
                "submitted_at": now,
                "reviewed_at": None,
                "reviewed_by": None,
            }
        },
    )

    if current_user["role"] == "doctor":
        doc_updates = {}
        if data.specialization is not None:
            doc_updates["specialization"] = data.specialization.strip()
        if data.hospital_name is not None:
            doc_updates["hospital_name"] = data.hospital_name.strip()
        if doc_updates:
            db[DOCTORS_COLLECTION].update_one(
                {"user_id": current_user["id"]},
                {"$set": doc_updates},
            )

    _log_audit(
        db,
        "VERIFICATION_RESUBMITTED",
        current_user["email"],
        f"Resubmitted {current_user['role']} certificate (license: {license_number})",
    )
    background_tasks.add_task(
        manager.send_to_roles,
        ["admin"],
        {
            "type": "verification_requested",
            "user_id": current_user["id"],
            "role": current_user["role"],
            "name": current_user["name"],
            "license_number": license_number,
        },
    )
    return {"message": "Verification resubmitted successfully", "verification_status": "pending"}


# ======================== ADMIN VERIFICATION ROUTES ========================

@router.get("/admin/verifications")
def list_verifications(
    status_filter: str = Query("all", alias="status"),
    db: Database = Depends(get_db),
    current_admin: dict = Depends(get_current_user_role("admin")),
):
    query: dict = {"role": {"$in": ["doctor", "pharmacy"]}}
    if status_filter in ["pending", "approved", "rejected"]:
        if status_filter == "approved":
            query["$or"] = [
                {"verification_status": "approved"},
                {"verification_status": {"$exists": False}},
            ]
        else:
            query["verification_status"] = status_filter

    users = list(
        db[USERS_COLLECTION]
        .find(
            query,
            {
                "_id": 0,
                "password_hash": 0,
                "certificate_image": 0,
                "avatar_url": 0,
            },
        )
        .sort([("submitted_at", DESCENDING), ("id", DESCENDING)])
    )

    doctor_map = {
        d["user_id"]: d
        for d in db[DOCTORS_COLLECTION].find({}, {"_id": 0})
    }

    # Count pending overall for badge
    pending_count = db[USERS_COLLECTION].count_documents({
        "role": {"$in": ["doctor", "pharmacy"]},
        "verification_status": "pending",
    })

    items = []
    for u in users:
        doc_info = doctor_map.get(u["id"], {}) if u["role"] == "doctor" else {}
        items.append({
            "id": u["id"],
            "name": u["name"],
            "email": u["email"],
            "role": u["role"],
            "verification_status": u.get("verification_status", "approved"),
            "license_number": u.get("license_number"),
            "rejection_reason": u.get("rejection_reason"),
            "specialization": doc_info.get("specialization", ""),
            "hospital_name": doc_info.get("hospital_name", ""),
            "submitted_at": u["submitted_at"].isoformat() if u.get("submitted_at") else None,
            "reviewed_at": u["reviewed_at"].isoformat() if u.get("reviewed_at") else None,
            "reviewed_by": u.get("reviewed_by"),
        })

    # Show pending requests first
    order = {"pending": 0, "rejected": 1, "approved": 2}
    items.sort(key=lambda x: order.get(x["verification_status"], 3))

    return {"pending_count": pending_count, "items": items}


@router.get("/admin/verifications/{user_id}")
def get_verification_detail(
    user_id: int,
    db: Database = Depends(get_db),
    current_admin: dict = Depends(get_current_user_role("admin")),
):
    user = db[USERS_COLLECTION].find_one(
        {"id": user_id, "role": {"$in": ["doctor", "pharmacy"]}},
        {"_id": 0, "password_hash": 0},
    )
    if not user:
        raise HTTPException(status_code=404, detail="Account not found")

    doctor_info = (
        db[DOCTORS_COLLECTION].find_one({"user_id": user_id}, {"_id": 0})
        if user["role"] == "doctor"
        else None
    )
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "verification_status": user.get("verification_status", "approved"),
        "license_number": user.get("license_number"),
        "certificate_image": user.get("certificate_image"),
        "rejection_reason": user.get("rejection_reason"),
        "specialization": doctor_info.get("specialization", "") if doctor_info else "",
        "hospital_name": doctor_info.get("hospital_name", "") if doctor_info else "",
        "submitted_at": user["submitted_at"].isoformat() if user.get("submitted_at") else None,
        "reviewed_at": user["reviewed_at"].isoformat() if user.get("reviewed_at") else None,
        "reviewed_by": user.get("reviewed_by"),
    }


@router.patch("/admin/verifications/{user_id}")
def review_verification(
    user_id: int,
    data: VerificationReviewRequest,
    background_tasks: BackgroundTasks,
    db: Database = Depends(get_db),
    current_admin: dict = Depends(get_current_user_role("admin")),
):
    if data.action not in ["approve", "reject"]:
        raise HTTPException(status_code=400, detail="Action must be 'approve' or 'reject'")

    target = db[USERS_COLLECTION].find_one(
        {"id": user_id, "role": {"$in": ["doctor", "pharmacy"]}},
        {"_id": 0, "password_hash": 0, "certificate_image": 0},
    )
    if not target:
        raise HTTPException(status_code=404, detail="Account not found")

    new_status = "approved" if data.action == "approve" else "rejected"
    reason = (data.reason or "").strip() if new_status == "rejected" else None
    now = datetime.utcnow()

    db[USERS_COLLECTION].update_one(
        {"id": user_id},
        {
            "$set": {
                "verification_status": new_status,
                "rejection_reason": reason,
                "reviewed_at": now,
                "reviewed_by": current_admin["email"],
            }
        },
    )

    _log_audit(
        db,
        f"VERIFICATION_{new_status.upper()}",
        current_admin["email"],
        f"{new_status.capitalize()} {target['role']} {target['email']}"
        + (f" — Reason: {reason}" if reason else ""),
    )

    background_tasks.add_task(
        manager.send_to_user_and_roles,
        user_id,
        ["admin"],
        {
            "type": "verification_updated",
            "user_id": user_id,
            "role": target["role"],
            "verification_status": new_status,
            "rejection_reason": reason,
        },
    )

    return {
        "message": f"Account {new_status} successfully",
        "user_id": user_id,
        "verification_status": new_status,
        "rejection_reason": reason,
    }


# ======================== GOOGLE OAUTH (SMART ROLE GATE) ========================

class GoogleAuthRequest(BaseModel):
    credential: Optional[str] = None
    access_token: Optional[str] = None


class GoogleCompleteRequest(BaseModel):
    signup_ticket: str
    role: str  # patient, doctor, pharmacy
    license_number: Optional[str] = None
    certificate_image: Optional[str] = None
    specialization: Optional[str] = None
    hospital_name: Optional[str] = None


def _verify_google_access_token(access_token: str, google_client_id: str) -> dict:
    import httpx

    try:
        tokeninfo_resp = httpx.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"access_token": access_token},
            timeout=10.0,
        )
        if tokeninfo_resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid Google token.")
        tokeninfo = tokeninfo_resp.json()
        if tokeninfo.get("aud") != google_client_id and tokeninfo.get("azp") != google_client_id:
            raise HTTPException(status_code=401, detail="Invalid Google token audience.")

        userinfo_resp = httpx.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10.0,
        )
        if userinfo_resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Could not fetch Google profile.")
        profile = userinfo_resp.json()
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Google verification failed.")

    email = (profile.get("email") or "").strip().lower()
    if not email or not profile.get("email_verified"):
        raise HTTPException(status_code=401, detail="Google email is not verified.")

    return {
        "email": email,
        "name": (profile.get("name") or email.split("@")[0]).strip(),
        "picture": profile.get("picture"),
    }


def _verify_google_id_token(credential: str) -> dict:
    google_client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not google_client_id:
        raise HTTPException(
            status_code=503,
            detail="Google Sign-In is not configured on the server.",
        )

    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token

    try:
        id_info = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            google_client_id,
        )
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid Google token.")

    email = (id_info.get("email") or "").strip().lower()
    if not email or not id_info.get("email_verified"):
        raise HTTPException(status_code=401, detail="Google email is not verified.")

    return {
        "email": email,
        "name": (id_info.get("name") or email.split("@")[0]).strip(),
        "picture": id_info.get("picture"),
    }


def _verify_google_auth(data: GoogleAuthRequest) -> dict:
    google_client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not google_client_id:
        raise HTTPException(
            status_code=503,
            detail="Google Sign-In is not configured on the server.",
        )
    if data.credential:
        return _verify_google_id_token(data.credential)
    if data.access_token:
        return _verify_google_access_token(data.access_token, google_client_id)
    raise HTTPException(status_code=400, detail="Google credential is required.")


def _create_google_signup_ticket(info: dict) -> str:
    expire = datetime.utcnow() + timedelta(minutes=15)
    payload = {
        "type": "google_signup",
        "email": info["email"],
        "name": info["name"],
        "picture": info.get("picture"),
        "exp": expire,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def _decode_google_signup_ticket(ticket: str) -> dict:
    try:
        payload = jwt.decode(ticket, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=401,
            detail="Google signup session expired. Please try again.",
        )
    if payload.get("type") != "google_signup" or not payload.get("email"):
        raise HTTPException(status_code=401, detail="Invalid signup ticket.")
    return payload


@router.post("/google")
def google_login(data: GoogleAuthRequest, db: Database = Depends(get_db)):
    info = _verify_google_auth(data)
    user = db[USERS_COLLECTION].find_one({"email": info["email"]}, {"_id": 0})

    if user:
        token = create_access_token({"user_id": user["id"], "role": user["role"]})
        return {
            "status": "login",
            "access_token": token,
            "role": user["role"],
            "user_id": user["id"],
            "verification_status": user.get("verification_status", "approved"),
            "rejection_reason": user.get("rejection_reason"),
        }

    # New user: do NOT create an account until they pick a role (and upload license if doctor/pharmacy)
    return {
        "status": "new_user",
        "signup_ticket": _create_google_signup_ticket(info),
        "email": info["email"],
        "name": info["name"],
        "picture": info.get("picture"),
    }


@router.post("/google/complete")
def google_complete_signup(
    data: GoogleCompleteRequest,
    background_tasks: BackgroundTasks,
    db: Database = Depends(get_db),
):
    info = _decode_google_signup_ticket(data.signup_ticket)
    email = info["email"].strip().lower()
    name = (info.get("name") or email.split("@")[0]).strip()
    picture = info.get("picture")

    if db[USERS_COLLECTION].find_one({"email": email}, {"_id": 1}):
        raise HTTPException(status_code=400, detail="Email already registered")
    if data.role not in ["patient", "doctor", "pharmacy"]:
        raise HTTPException(status_code=400, detail="Invalid role")

    requires_verification = data.role in ["doctor", "pharmacy"]
    license_number = (data.license_number or "").strip()
    certificate_image = None

    if requires_verification:
        if len(license_number) < 4:
            raise HTTPException(
                status_code=400,
                detail="Valid license/certificate number is required.",
            )
        if not data.certificate_image:
            raise HTTPException(
                status_code=400,
                detail="Please upload your degree or license certificate image.",
            )
        certificate_image = _validate_image_data_url(
            data.certificate_image, MAX_CERTIFICATE_LENGTH, "Certificate image"
        )

    verification_status = "pending" if requires_verification else "approved"
    now = datetime.utcnow()
    user_id = get_next_id(USERS_COLLECTION, db)

    user_doc = {
        "id": user_id,
        "name": name,
        "email": email,
        "password_hash": hash_password(secrets.token_urlsafe(32)),
        "auth_provider": "google",
        "role": data.role,
        "wallet_address": None,
        "avatar_url": picture if picture and picture.startswith("https://") else None,
        "verification_status": verification_status,
        "license_number": license_number if requires_verification else None,
        "certificate_image": certificate_image,
        "rejection_reason": None,
        "submitted_at": now if requires_verification else None,
        "reviewed_at": None,
        "reviewed_by": None,
    }
    db[USERS_COLLECTION].insert_one(user_doc)

    if data.role == "patient":
        db[PATIENTS_COLLECTION].insert_one({
            "id": get_next_id(PATIENTS_COLLECTION, db),
            "user_id": user_id,
            "full_name": name,
            "dob": "",
            "gender": "",
            "blood_group": "",
            "allergies": "",
            "emergency_contact": "",
            "ai_summary_cache": None,
            "ai_summary_updated_at": None,
        })
    elif data.role == "doctor":
        db[DOCTORS_COLLECTION].insert_one({
            "id": get_next_id(DOCTORS_COLLECTION, db),
            "user_id": user_id,
            "specialization": (data.specialization or "").strip(),
            "hospital_name": (data.hospital_name or "").strip(),
        })

    if requires_verification:
        _log_audit(
            db,
            "VERIFICATION_SUBMITTED",
            email,
            f"New Google {data.role} verification request (license: {license_number})",
        )
        background_tasks.add_task(
            manager.send_to_roles,
            ["admin"],
            {
                "type": "verification_requested",
                "user_id": user_id,
                "role": data.role,
                "name": name,
                "license_number": license_number,
            },
        )

    token = create_access_token({"user_id": user_id, "role": data.role})
    return {
        "access_token": token,
        "role": data.role,
        "user_id": user_id,
        "verification_status": verification_status,
        "rejection_reason": None,
    }
