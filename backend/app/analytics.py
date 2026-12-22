from collections import Counter
from dotenv import load_dotenv
from fastapi import APIRouter, BackgroundTasks, Depends, Query
from pymongo import DESCENDING
from pymongo.database import Database

from app.ai import generate_text
from app.auth import get_current_user_role
from app.database import db as mongo_db, get_db
from app.models import AUDIT_LOGS_COLLECTION, PRESCRIPTIONS_COLLECTION
from app.schemas import SummaryResponse

load_dotenv()

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def update_global_summary():
    """Background task to cache global disease summary."""
    try:
        prescriptions = list(
            mongo_db[PRESCRIPTIONS_COLLECTION].find({}, {"_id": 0, "diagnosis": 1})
        )
        if not prescriptions:
            summary = "No prescriptions recorded yet."
        else:
            diagnoses = [p["diagnosis"] for p in prescriptions if p.get("diagnosis")]
            most_common = Counter(diagnoses).most_common(5)
            disease_str = ", ".join([f"{d} ({c})" for d, c in most_common])
            prompt = (
                f"Given the following disease distribution in a healthcare system: {disease_str}, "
                f"provide a brief public health insight under 80 words."
            )
            summary = generate_text(prompt)
        with open("global_summary.txt", "w", encoding="utf-8") as f:
            f.write(summary)
    except Exception:
        pass


@router.get("/diseases", response_model=dict)
def get_disease_stats(
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_role("admin")),
):
    prescriptions = list(
        db[PRESCRIPTIONS_COLLECTION].find({}, {"_id": 0, "diagnosis": 1})
    )
    if not prescriptions:
        return {}
    diagnoses = [p["diagnosis"] for p in prescriptions if p.get("diagnosis")]
    counter = Counter(diagnoses)
    return dict(counter.most_common(20))


@router.get("/summary", response_model=SummaryResponse)
async def get_global_summary(
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user_role("admin")),
):
    try:
        with open("global_summary.txt", "r", encoding="utf-8") as f:
            cached = f.read().strip()
            if cached and cached != "Global AI summary placeholder – configure GEMINI_API_KEY.":
                return {"summary": cached}
    except FileNotFoundError:
        pass

    background_tasks.add_task(update_global_summary)
    return {"summary": "Generating global health insights..."}


@router.get("/audit-logs")
def get_audit_logs(
    action_group: str = Query("all", alias="group"),
    limit: int = Query(100, ge=1, le=300),
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user_role("admin")),
):
    query = {}
    if action_group == "verifications":
        query["action"] = {"$regex": "^VERIFICATION_"}
    elif action_group == "prescriptions":
        query["action"] = {"$in": ["CREATED", "PRESCRIPTION_CREATED"]}
    elif action_group == "dispensed":
        query["action"] = {"$in": ["DISPENSED", "PRESCRIPTION_DISPENSED"]}

    logs = list(
        db[AUDIT_LOGS_COLLECTION]
        .find(query, {"_id": 0})
        .sort([("timestamp", DESCENDING), ("id", DESCENDING)])
        .limit(limit)
    )
    for log in logs:
        if log.get("timestamp"):
            log["timestamp"] = log["timestamp"].isoformat()
    return {"count": len(logs), "items": logs}
