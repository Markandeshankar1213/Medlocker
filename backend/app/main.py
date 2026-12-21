import os
import traceback
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from jose import JWTError, jwt

from app.analytics import router as analytics_router
from app.auth import ALGORITHM, SECRET_KEY, router as auth_router
from app.database import client, init_db
from app.dispense import router as dispense_router
from app.patients import router as patients_router
from app.prescriptions import router as prescriptions_router
from app.realtime import manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        init_db()
    except Exception as exc:
        print(f"Warning: Could not initialize MongoDB indexes on startup: {exc}")
    yield


app = FastAPI(title="MedLocker Backend", version="1.0.0", lifespan=lifespan)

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


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=1008)
        return
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("user_id") is None or payload.get("role") is None:
            await websocket.close(code=1008)
            return
    except JWTError:
        await websocket.close(code=1008)
        return

    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)


@app.get("/")
def read_root():
    return {"message": "MedLocker Backend is running (MongoDB)"}


@app.get("/health")
def health_check():
    try:
        client.admin.command("ping")
        return {"status": "ok", "database": "connected", "cors_origins": origins}
    except Exception as exc:
        print(f"[HEALTH ERROR] {type(exc).__name__}: {exc}")
        return JSONResponse(
            status_code=503,
            content={"status": "error", "database": "disconnected", "error_type": type(exc).__name__},
        )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"[ERROR] {request.method} {request.url.path}: {type(exc).__name__}: {exc}")
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please check logs."},
    )
