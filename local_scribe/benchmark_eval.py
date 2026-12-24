"""Offline evaluation metrics for Project 12: On-Device vs Cloud clinical documentation.

Computes:
- Word Error Rate (WER)
- Levenshtein Edit Distance (character & word level)
- Medical Terminology Precision / Recall / F1
- Negation Preservation Accuracy
- SOAP Section Completeness
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Dict, List

from nlp_medical import analyze_medical_text


def _normalize_words(text: str) -> List[str]:
    cleaned = re.sub(r"[^\w\s\u0900-\u097F]", " ", (text or "").lower())
    return [w for w in cleaned.split() if w]


def levenshtein_distance(seq_a: list | str, seq_b: list | str) -> int:
    m, n = len(seq_a), len(seq_b)
    if m == 0:
        return n
    if n == 0:
        return m
    prev = list(range(n + 1))
    for i in range(1, m + 1):
        curr = [i] + [0] * n
        for j in range(1, n + 1):
            cost = 0 if seq_a[i - 1] == seq_b[j - 1] else 1
            curr[j] = min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
        prev = curr
    return prev[n]


def compute_wer(reference: str, hypothesis: str) -> float:
    ref = _normalize_words(reference)
    hyp = _normalize_words(hypothesis)
    if not ref:
        return 0.0 if not hyp else 1.0
    return round(levenshtein_distance(ref, hyp) / len(ref), 4)


def compare_clinical_notes(reference_note: dict, candidate_note: dict) -> Dict[str, object]:
    """Compare a candidate (on-device) SOAP note against a reference (cloud/gold) SOAP note."""
    sections = ["subjective", "objective", "assessment", "plan"]
    ref_text = ". ".join(str(reference_note.get(s, "")).strip() for s in sections + ["diagnosis"] if str(reference_note.get(s, "")).strip())
    cand_text = ". ".join(str(candidate_note.get(s, "")).strip() for s in sections + ["diagnosis"] if str(candidate_note.get(s, "")).strip())

    ref_nlp = analyze_medical_text(ref_text)
    cand_nlp = analyze_medical_text(cand_text)

    ref_terms = {t["term"] for t in ref_nlp["affirmed_terms"]}
    cand_terms = {t["term"] for t in cand_nlp["affirmed_terms"]}
    tp = len(ref_terms & cand_terms)
    precision = tp / len(cand_terms) if cand_terms else (1.0 if not ref_terms else 0.0)
    recall = tp / len(ref_terms) if ref_terms else 1.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0

    ref_neg = {t["term"] for t in ref_nlp["negated_terms"]} | set(reference_note.get("negated_findings", []))
    cand_neg = {t["term"] for t in cand_nlp["negated_terms"]} | set(candidate_note.get("negated_findings", []))
    neg_preserved = len(ref_neg & cand_neg) / len(ref_neg) if ref_neg else 1.0

    # Check if any negated reference finding leaked as an affirmed symptom (safety error!)
    negation_flips = sorted(ref_neg & cand_terms)

    filled_sections = sum(1 for s in sections if str(candidate_note.get(s, "")).strip())
    completeness = filled_sections / len(sections)

    word_edit_dist = levenshtein_distance(_normalize_words(ref_text), _normalize_words(cand_text))

    return {
        "wer_against_reference": compute_wer(ref_text, cand_text),
        "word_edit_distance": word_edit_dist,
        "term_precision": round(precision, 4),
        "term_recall": round(recall, 4),
        "term_f1": round(f1, 4),
        "negation_preservation": round(neg_preserved, 4),
        "negation_flips_safety_errors": negation_flips,
        "soap_completeness": round(completeness, 4),
        "shared_terms": sorted(ref_terms & cand_terms),
        "missed_terms": sorted(ref_terms - cand_terms),
        "extra_terms": sorted(cand_terms - ref_terms),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Compare On-Device vs Cloud/Gold SOAP notes offline.")
    parser.add_argument("--reference", required=True, help="Path to reference/cloud SOAP JSON file")
    parser.add_argument("--candidate", required=True, help="Path to on-device SOAP JSON file")
    args = parser.parse_args()

    ref = json.loads(Path(args.reference).read_text(encoding="utf-8"))
    cand = json.loads(Path(args.candidate).read_text(encoding="utf-8"))
    result = compare_clinical_notes(ref, cand)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
