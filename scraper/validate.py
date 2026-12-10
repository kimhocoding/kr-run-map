"""Schema validation and drop-rate rollback guard for fully automated updates."""

from __future__ import annotations

from typing import Any

from schema import validate_race_dict


def validate_and_guard(
    new_races: list[dict[str, Any]],
    previous_races: list[dict[str, Any]],
    max_drop_ratio: float = 0.20,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Validate records and prevent accidental wipeouts caused by scraper failures."""
    valid: list[dict[str, Any]] = []
    invalid_records: list[dict[str, Any]] = []

    for race in new_races:
        errs = validate_race_dict(race)
        if errs:
            invalid_records.append({"id": race.get("id"), "errors": errs})
        else:
            valid.append(race)

    report: dict[str, Any] = {
        "total_input": len(new_races),
        "valid_count": len(valid),
        "invalid_count": len(invalid_records),
        "invalid_samples": invalid_records[:5],
        "rollback_triggered": False,
        "reason": None,
    }

    if previous_races and len(valid) < len(previous_races) * (1.0 - max_drop_ratio):
        report["rollback_triggered"] = True
        report["reason"] = (
            f"Valid count dropped from {len(previous_races)} to {len(valid)} "
            f"(>{int(max_drop_ratio * 100)}% drop). Retaining previous dataset."
        )
        return previous_races, report

    if not valid and previous_races:
        report["rollback_triggered"] = True
        report["reason"] = "No valid records produced. Retaining previous dataset."
        return previous_races, report

    return valid, report
