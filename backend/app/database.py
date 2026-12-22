import os
from dotenv import load_dotenv
from pymongo import MongoClient, ASCENDING, DESCENDING, ReturnDocument
from pymongo.database import Database

load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
MONGODB_DB_NAME = os.getenv("MONGODB_DB_NAME", "medlocker")

client: MongoClient = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
db: Database = client[MONGODB_DB_NAME]


def get_db() -> Database:
    """FastAPI dependency returning the MongoDB database instance."""
    return db


def get_next_id(sequence_name: str, database: Database = None) -> int:
    """Atomically increment and return an integer ID for a collection."""
    target_db = database if database is not None else db
    doc = target_db["counters"].find_one_and_update(
        {"_id": sequence_name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return int(doc["seq"])


def init_db() -> None:
    """Create MongoDB indexes idempotently."""
    db["users"].create_index([("id", ASCENDING)], unique=True)
    db["users"].create_index([("email", ASCENDING)], unique=True)
    db["users"].create_index([("verification_status", ASCENDING)])

    db["patients"].create_index([("id", ASCENDING)], unique=True)
    db["patients"].create_index([("user_id", ASCENDING)], unique=True)

    db["doctors"].create_index([("id", ASCENDING)], unique=True)
    db["doctors"].create_index([("user_id", ASCENDING)], unique=True)

    db["prescriptions"].create_index([("id", ASCENDING)], unique=True)
    db["prescriptions"].create_index([("current_hash", ASCENDING)], unique=True)
    db["prescriptions"].create_index(
        [("patient_id", ASCENDING), ("created_at", DESCENDING)]
    )

    db["dispense_logs"].create_index([("id", ASCENDING)], unique=True)
    db["dispense_logs"].create_index([("prescription_id", ASCENDING)])

    db["audit_logs"].create_index([("id", ASCENDING)], unique=True)
    db["audit_logs"].create_index([("timestamp", DESCENDING)])
