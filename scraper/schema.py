"""Data schema definitions and validation helpers for kr-run-map."""

from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import Any, Literal

RaceCategory = Literal["road", "trail"]
RaceStatus = Literal[
    "predicted",
    "announced",
    "upcoming",
    "open",
    "closed",
    "finished",
    "unconfirmed_expired",
]

VALID_CATEGORIES = {"road", "trail"}
VALID_STATUSES = {
    "predicted",
    "announced",
    "upcoming",
    "open",
    "closed",
    "finished",
    "unconfirmed_expired",
}


@dataclass
class RaceDistance:
    label: str
    km: float
    elevation_gain_m: int | None = None
    cutoff_hours: float | None = None
    fee_krw: int | None = None
    course_file: str | None = None


@dataclass
class RaceLocation:
    region: str
    city: str
    venue: str
    lat: float
    lng: float


@dataclass
class PrevYearRef:
    event_date: str | None = None
    reg_start: str | None = None


@dataclass
class RaceEdition:
    id: str
    series_id: str
    name: str
    category: RaceCategory
    status: RaceStatus
    is_predicted: bool
    is_recurring: bool
    event_date: str  # YYYY-MM-DD
    location: RaceLocation
    distances: list[RaceDistance] = field(default_factory=list)
    event_end_date: str | None = None
    reg_start: str | None = None  # ISO-8601 or YYYY-MM-DD
    reg_end: str | None = None
    prev_year_ref: PrevYearRef | None = None
    certifications: list[str] = field(default_factory=list)
    official_url: str = ""
    course_map_url: str | None = None
    course_summary: str | None = None
    has_gpx: bool = False
    gpx_basis: Literal["current_year", "prev_year", "none"] = "none"
    sources: list[str] = field(default_factory=list)
    last_verified_at: str = ""
    organizer: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def validate_race_dict(race: dict[str, Any]) -> list[str]:
    """Return a list of schema error messages (empty list means valid)."""
    errors: list[str] = []
    required_top = [
        "id",
        "series_id",
        "name",
        "category",
        "status",
        "event_date",
        "location",
        "distances",
    ]
    for key in required_top:
        if key not in race or race[key] in (None, ""):
            errors.append(f"missing required field: {key}")

    if race.get("category") not in VALID_CATEGORIES:
        errors.append(f"invalid category: {race.get('category')}")

    if race.get("status") not in VALID_STATUSES:
        errors.append(f"invalid status: {race.get('status')}")

    loc = race.get("location")
    if isinstance(loc, dict):
        lat = loc.get("lat")
        lng = loc.get("lng")
        if not isinstance(lat, (int, float)) or not (32.5 <= lat <= 39.0):
            errors.append(f"lat out of Korea bounds: {lat}")
        if not isinstance(lng, (int, float)) or not (124.0 <= lng <= 132.0):
            errors.append(f"lng out of Korea bounds: {lng}")
    else:
        errors.append("location must be an object")

    if not isinstance(race.get("distances"), list) or len(race["distances"]) == 0:
        errors.append("distances must be a non-empty list")

    return errors
