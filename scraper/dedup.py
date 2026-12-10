"""Duplicate race detection & merging engine.

Merges records referring to the same race across different sources using:
1. Same series_id & same year, OR
2. Event date within +/- 1 day AND location within 5 km AND normalized name similarity >= 0.45
"""

from __future__ import annotations

import math
import re
from datetime import date
from difflib import SequenceMatcher
from typing import Any

# Noise words commonly differing across aggregators
_STOPWORDS = [
    r"제\s*\d+\s*회",
    r"20\d{2}",
    r"국제",
    r"전국",
    r"마라톤대회",
    r"트레일러닝대회",
    r"트레일러닝",
    r"마라톤",
    r"대회",
    r"페스티벌",
    r"레이스",
    r"런",
    r"[\s\-_/·()\[\],.]",
]


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(min(1.0, a)))


def normalize_name(name: str) -> str:
    cleaned = name.lower()
    for pat in _STOPWORDS:
        cleaned = re.sub(pat, "", cleaned)
    return cleaned.strip()


def name_similarity(a: str, b: str) -> float:
    na, nb = normalize_name(a), normalize_name(b)
    if not na or not nb:
        return 0.0
    if na in nb or nb in na:
        return 1.0
    return SequenceMatcher(None, na, nb).ratio()


def _parse_date(s: str) -> date | None:
    try:
        return date.fromisoformat(s[:10])
    except Exception:
        return None


def is_same_race(a: dict[str, Any], b: dict[str, Any]) -> bool:
    da = _parse_date(a.get("event_date", ""))
    db = _parse_date(b.get("event_date", ""))
    if not da or not db:
        return False

    # Same series & same calendar year
    if a.get("series_id") and a.get("series_id") == b.get("series_id") and da.year == db.year:
        return True

    # Date within +/- 1 day
    if abs((da - db).days) > 1:
        return False

    # Distance within 5 km (or up to 25 km when normalized name is a near-exact match, e.g. city center vs stadium)
    la, lb = a.get("location", {}), b.get("location", {})
    dist = haversine_km(
        float(la.get("lat", 0)),
        float(la.get("lng", 0)),
        float(lb.get("lat", 0)),
        float(lb.get("lng", 0)),
    )
    sim = name_similarity(a.get("name", ""), b.get("name", ""))
    if dist <= 5.0:
        return sim >= 0.45
    if dist <= 25.0 and la.get("region") and la.get("region") == lb.get("region"):
        return sim >= 0.85
    return False


_AVAIL_PRIORITY = {
    "early_closed": 5,
    "period_closed": 4,
    "partial_closed": 3,
    "verified_open": 2,
    "check_official": 1,
    "unknown": 0,
}


def merge_two_records(primary: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Merge incoming race metadata into primary, preferring confirmed over predicted."""
    # If primary is predicted and incoming is confirmed, flip roles so confirmed wins
    if primary.get("is_predicted") and not incoming.get("is_predicted"):
        base = dict(incoming)
        other = primary
    else:
        base = dict(primary)
        other = incoming

    # If base is seed-only and incoming is a live source with real reg dates, prefer live reg dates
    base_is_seed = set(base.get("sources", [])).issubset({"series_master", "official", "itra"})
    other_is_live = bool(set(other.get("sources", [])) & {"marathon_online", "trailrunners_kr"})
    if base_is_seed and other_is_live:
        if other.get("reg_start"):
            base["reg_start"] = other["reg_start"]
            base["reg_end"] = other.get("reg_end")

    # Prefer richer / non-null fields
    for field in [
        "reg_start",
        "reg_end",
        "event_end_date",
        "official_url",
        "course_map_url",
        "course_summary",
        "organizer",
        "prev_year_ref",
    ]:
        if not base.get(field) and other.get(field):
            base[field] = other[field]

    # Preserve GPX if either side has it
    if not base.get("has_gpx") and other.get("has_gpx"):
        base["has_gpx"] = True
        base["gpx_basis"] = other.get("gpx_basis", "prev_year")
        # Copy course_file links on matching distance labels
        other_course_map = {
            d.get("label"): d.get("course_file")
            for d in other.get("distances", [])
            if d.get("course_file")
        }
        for d in base.get("distances", []):
            if not d.get("course_file") and d.get("label") in other_course_map:
                d["course_file"] = other_course_map[d["label"]]

    # Live closure (`force_closed`) ALWAYS wins over open status
    if base.get("force_closed") or other.get("force_closed"):
        base["force_closed"] = True
        base["confirmed_open"] = False
    elif not base.get("confirmed_open") and other.get("confirmed_open"):
        base["confirmed_open"] = True

    # Merge registration availability by severity priority
    b_avail = base.get("reg_availability") or "unknown"
    o_avail = other.get("reg_availability") or "unknown"
    if _AVAIL_PRIORITY.get(o_avail, 0) > _AVAIL_PRIORITY.get(b_avail, 0):
        base["reg_availability"] = o_avail
        if other.get("reg_availability_note"):
            base["reg_availability_note"] = other["reg_availability_note"]
        if other.get("reg_checked_at"):
            base["reg_checked_at"] = other["reg_checked_at"]
    elif not base.get("reg_availability_note") and other.get("reg_availability_note"):
        base["reg_availability_note"] = other["reg_availability_note"]

    # Union sources & certifications
    base["sources"] = sorted(set(base.get("sources", []) + other.get("sources", [])))
    base["certifications"] = sorted(
        set(base.get("certifications", []) + other.get("certifications", []))
    )

    # Merge missing distance entries if incoming has richer metadata
    if len(other.get("distances", [])) > len(base.get("distances", [])):
        existing_labels = {d.get("label") for d in base.get("distances", [])}
        for d in other.get("distances", []):
            if d.get("label") not in existing_labels:
                base["distances"].append(d)

    # Latest verification timestamp
    base["last_verified_at"] = max(
        base.get("last_verified_at", ""), other.get("last_verified_at", "")
    )
    return base


def deduplicate_races(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Deduplicate a list of race edition dicts."""
    merged: list[dict[str, Any]] = []
    for rec in records:
        matched_idx = None
        for idx, existing in enumerate(merged):
            if is_same_race(existing, rec):
                matched_idx = idx
                break
        if matched_idx is None:
            merged.append(dict(rec))
        else:
            merged[matched_idx] = merge_two_records(merged[matched_idx], rec)
    return merged
