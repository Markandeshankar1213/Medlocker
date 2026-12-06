from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app import models
from app.auth import router as auth_router
from app.patients import router as patients_router
from app.prescriptions import router as prescriptions_router
from app.dispense import router as dispense_router
from app.analytics import router as analytics_router
from fastapi import Request
from fastapi.responses import JSONResponse

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="MedLocker Backend", version="1.0.0")

# CORS configuration
origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
]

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

@app.get("/")
def read_root():
    return {"message": "MedLocker Backend is running"}


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please check logs."},
    )