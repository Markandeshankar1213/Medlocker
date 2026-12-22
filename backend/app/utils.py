import hashlib
import json
import re
from typing import List, Dict, Any
from app.schemas import PrescriptionItemCreate

def compute_prescription_hash(previous_hash: str, diagnosis: str, items: List[PrescriptionItemCreate]) -> str:
    """Calculate SHA-256 hash from previous hash + serialized prescription data."""
    payload = {
        "diagnosis": diagnosis,
        "items": [item.dict() for item in items]
    }
    # Sort keys to ensure consistent ordering
    json_str = json.dumps(payload, sort_keys=True)
    raw = (previous_hash + json_str).encode()
    return hashlib.sha256(raw).hexdigest()

def extract_json_from_llm_response(text: str) -> dict:
    """Try to extract a JSON object from a messy LLM response."""
    match = re.search(r'\{.*\}', text, re.DOTALL)
    if match:
        return json.loads(match.group(0))
    raise ValueError("No JSON object found")

def generate_patient_qr_code(patient_id: int = 0) -> str:
    """Generate a cryptographically random, unguessable QR token."""
    import secrets
    return f"ml_{secrets.token_urlsafe(16)}"