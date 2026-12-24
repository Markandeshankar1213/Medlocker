import asyncio
import os
import traceback
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from jose import JWTError, jwt

from app.analytics import router as analytics_router
from app.auth import ALGORITHM, SECRET_KEY, is_user_approved, router as auth_router
from app.database import client, db, init_db
from app.dispense import router as dispense_router
from app.models import PATIENTS_COLLECTION, USERS_COLLECTION
from app.patients import router as patients_router
from app.prescriptions import router as prescriptions_router
from app.realtime import manager
from app.scribe import router as scribe_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        init_db()
    except Exception as exc:
        print(f"Warning: Could not initialize MongoDB indexes on startup: {exc}")
    yield


ENABLE_DOCS = os.getenv("ENABLE_DOCS", "false").lower() == "true"

app = FastAPI(
    title="MedLocker API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)

# CORS configuration (set CORS_ORIGINS env var in production, comma-separated)
default_origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
]
cors_env = os.getenv("CORS_ORIGINS", "")
origins = (
    [origin.strip().rstrip("/") for origin in cors_env.split(",") if origin.strip()]
    if cors_env.strip()
    else default_origins
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router)
app.include_router(patients_router)
app.include_router(prescriptions_router)
app.include_router(dispense_router)
app.include_router(analytics_router)
app.include_router(scribe_router)


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()

    # Authenticate via first JSON message so access tokens never appear in URL logs
    try:
        auth_msg = await asyncio.wait_for(websocket.receive_json(), timeout=10.0)
    except Exception:
        await websocket.close(code=1008)
        return

    token = auth_msg.get("token") if isinstance(auth_msg, dict) and auth_msg.get("type") == "auth" else None
    if not token:
        await websocket.close(code=1008)
        return

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        role = payload.get("role")
        if user_id is None or role is None:
            await websocket.close(code=1008)
            return
    except JWTError:
        await websocket.close(code=1008)
        return

    user = db[USERS_COLLECTION].find_one(
        {"id": user_id},
        {"_id": 0, "id": 1, "role": 1, "verification_status": 1},
    )
    if not user or user.get("role") != role:
        await websocket.close(code=1008)
        return

    patient_id = None
    if role == "patient":
        patient = db[PATIENTS_COLLECTION].find_one({"user_id": user_id}, {"_id": 0, "id": 1})
        patient_id = patient.get("id") if patient else None

    manager.register(
        websocket,
        user_id=user["id"],
        role=user["role"],
        patient_id=patient_id,
        is_approved=is_user_approved(user),
    )

    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)


@app.get("/")
def read_root():
    return {"status": "ok"}


@app.get("/health")
def health_check():
    try:
        client.admin.command("ping")
        return {"status": "ok", "database": "connected"}
    except Exception as exc:
        print(f"[HEALTH ERROR] {type(exc).__name__}: {exc}")
        return JSONResponse(
            status_code=503,
            content={"status": "unavailable"},
        )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"[ERROR] {request.method} {request.url.path}: {type(exc).__name__}: {exc}")
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again later."},
    )
