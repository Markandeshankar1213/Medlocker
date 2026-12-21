from datetime import datetime, timedelta
import os
from typing import Optional
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from pymongo.database import Database

from app.database import get_db, get_next_id
from app.models import DOCTORS_COLLECTION, PATIENTS_COLLECTION, USERS_COLLECTION
from app.schemas import LoginRequest, LoginResponse, RegisterRequest, TokenData

load_dotenv()

router = APIRouter(prefix="/auth", tags=["Authentication"])

SECRET_KEY = os.getenv("SECRET_KEY", "fallback-secret")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 120))

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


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


@router.post("/register", response_model=dict)
def register(data: RegisterRequest, db: Database = Depends(get_db)):
    if db[USERS_COLLECTION].find_one({"email": data.email}, {"_id": 1}):
        raise HTTPException(status_code=400, detail="Email already registered")
    if data.role not in ["patient", "doctor", "pharmacy"]:
        raise HTTPException(status_code=400, detail="Invalid role")

    user_id = get_next_id(USERS_COLLECTION, db)
    user_doc = {
        "id": user_id,
        "name": data.name,
        "email": data.email,
        "password_hash": hash_password(data.password),
        "role": data.role,
        "wallet_address": None,
    }
    db[USERS_COLLECTION].insert_one(user_doc)

    # Auto-create profile for patient or doctor
    if data.role == "patient":
        patient_doc = {
            "id": get_next_id(PATIENTS_COLLECTION, db),
            "user_id": user_id,
            "full_name": data.name,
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
            "specialization": "",
            "hospital_name": "",
        }
        db[DOCTORS_COLLECTION].insert_one(doctor_doc)

    return {"id": user_id, "email": data.email, "role": data.role}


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
    }


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    current_password: Optional[str] = None
    new_password: Optional[str] = None
    specialization: Optional[str] = None
    hospital_name: Optional[str] = None
    avatar_url: Optional[str] = None


ALLOWED_AVATAR_PREFIXES = (
    "data:image/jpeg;base64,",
    "data:image/jpg;base64,",
    "data:image/png;base64,",
    "data:image/webp;base64,",
)
MAX_AVATAR_LENGTH = 400_000  # ~300 KB base64


def _build_me_response(user: dict, db: Database) -> dict:
    response = {
        "user_id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "avatar_url": user.get("avatar_url"),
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
            if not data.avatar_url.startswith(ALLOWED_AVATAR_PREFIXES):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid image format. Use JPG, PNG, or WebP.",
                )
            if len(data.avatar_url) > MAX_AVATAR_LENGTH:
                raise HTTPException(
                    status_code=400,
                    detail="Image is too large. Please pick a smaller image.",
                )
            user_updates["avatar_url"] = data.avatar_url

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
