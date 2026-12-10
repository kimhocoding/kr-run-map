"""6-stage race status machine & next-year predicted edition generator."""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta, timezone
from typing import Any

from dedup import haversine_km, name_similarity

KST = timezone(timedelta(hours=9))


def _parse_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        if len(value) == 10:
            d = date.fromisoformat(value)
            return datetime(d.year, d.month, d.day, 0, 0, tzinfo=KST)
        dt = datetime.fromisoformat(value)
        return dt if dt.tzinfo else dt.replace(tzinfo=KST)
    except Exception:
        return None


def _parse_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except Exception:
        return None


def compute_status(race: dict[str, Any], now: datetime | None = None) -> str:
    """Compute canonical 6-stage status from dates and flags."""
    now = now or datetime.now(KST)
    today = now.date()

    event_date = _parse_date(race.get("event_date"))
    event_end_date = _parse_date(race.get("event_end_date")) or event_date
    if not event_date:
        return race.get("status", "announced")

    if race.get("is_predicted"):
        if (event_date - today).days <= 30:
            return "unconfirmed_expired"
        return "predicted"

    if event_end_date and today > event_end_date:
        return "finished"

    if race.get("force_closed"):
        return "closed"

    # Explicit verified '접수중' flag from official aggregator (requires race to be in future)
    if race.get("confirmed_open"):
        if today >= event_date:
            return "closed"
        return "open"

    reg_start = _parse_dt(race.get("reg_start"))
    reg_end = _parse_dt(race.get("reg_end"))

    if not reg_start:
        return "announced"

    if now < reg_start:
        return "upcoming"

    if reg_end and now > reg_end:
        return "closed"

    if not reg_end and today >= event_date:
        return "closed"

    return "open"


def shift_date_by_year(iso_date: str, years: int = 1) -> str:
    """Shift YYYY-MM-DD by N years, keeping approximate same weekday in the same week."""
    d = _parse_date(iso_date)
    if not d:
        return iso_date
    try:
        target = d.replace(year=d.year + years)
    except ValueError:
        target = d.replace(year=d.year + years, day=28)
    diff = (d.weekday() - target.weekday()) % 7
    if diff > 3:
        diff -= 7
    adjusted = target + timedelta(days=diff)
    return adjusted.isoformat()


def _bump_race_title(name: str, prev_year: int, next_year: int) -> str:
    updated = name.replace(str(prev_year), str(next_year))
    # Increment Korean edition number e.g. 제18회 -> 제19회
    updated = re.sub(
        r"제\s*(\d+)\s*회",
        lambda m: f"제{int(m.group(1)) + 1}회",
        updated,
        count=1,
    )
    if str(next_year) not in updated:
        updated = f"{next_year} {updated}"
    return updated


def _has_confirmed_counterpart(
    candidate_date: date,
    candidate_name: str,
    candidate_loc: dict[str, Any],
    confirmed_next: list[dict[str, Any]],
) -> bool:
    clat = float(candidate_loc.get("lat", 0))
    clng = float(candidate_loc.get("lng", 0))
    for ex in confirmed_next:
        ed = _parse_date(ex.get("event_date"))
        if not ed or abs((ed - candidate_date).days) > 25:
            continue
        eloc = ex.get("location", {})
        dist = haversine_km(clat, clng, float(eloc.get("lat", 0)), float(eloc.get("lng", 0)))
        if dist > 25.0:
            continue
        if name_similarity(candidate_name, ex.get("name", "")) >= 0.45:
            return True
    return False


def apply_lifecycle_and_predictions(
    races: list[dict[str, Any]], now: datetime | None = None
) -> list[dict[str, Any]]:
    """Update statuses and auto-generate next-year predicted editions for recurring series."""
    now = now or datetime.now(KST)
    today = now.date()

    # 1. Recompute status for all existing races & normalize reg_availability
    for r in races:
        st = compute_status(r, now=now)
        r["status"] = st
        if r.get("is_predicted") or st in ("upcoming", "announced", "finished", "unconfirmed_expired"):
            r["reg_availability"] = "unknown"
            r["reg_availability_note"] = None
        elif st == "closed":
            if r.get("reg_availability") != "early_closed":
                reg_end_dt = _parse_dt(r.get("reg_end"))
                if r.get("force_closed") and reg_end_dt and now <= reg_end_dt:
                    r["reg_availability"] = "early_closed"
                    r["reg_availability_note"] = (
                        r.get("reg_availability_note")
                        or f"접수 기간(~{r['reg_end'][:10]}) 중 조기 마감 확인"
                    )
                else:
                    r["reg_availability"] = "period_closed"
                    r["reg_availability_note"] = (
                        r.get("reg_availability_note")
                        or (
                            f"공식 접수 기간 종료 ({r['reg_end'][:10]} 마감)"
                            if r.get("reg_end")
                            else "공식 접수 마감"
                        )
                    )
        elif st == "open":
            if not r.get("reg_availability") or r.get("reg_availability") in ("early_closed", "period_closed"):
                r["reg_availability"] = "unknown"

    # 2. Index existing (series_id, year) pairs and upcoming confirmed races
    existing_series_years: set[tuple[str, int]] = set()
    latest_by_series: dict[str, dict[str, Any]] = {}
    confirmed_upcoming: list[dict[str, Any]] = []

    for r in races:
        d = _parse_date(r.get("event_date"))
        sid = r.get("series_id")
        if not d or not sid:
            continue
        existing_series_years.add((sid, d.year))
        if not r.get("is_predicted") and r.get("status") != "finished":
            confirmed_upcoming.append(r)
        prev = latest_by_series.get(sid)
        if not prev or r["event_date"] > prev["event_date"]:
            latest_by_series[sid] = r

    # 3. Generate predicted next-year editions for all recurring finished races without confirmed next edition
    generated: list[dict[str, Any]] = []
    for sid, latest in latest_by_series.items():
        if not latest.get("is_recurring"):
            continue
        if latest.get("status") != "finished":
            continue

        latest_date = _parse_date(latest["event_date"])
        if not latest_date:
            continue

        next_date_str = shift_date_by_year(latest["event_date"], years=1)
        next_date = _parse_date(next_date_str)
        if not next_date:
            continue
        if (sid, next_date.year) in existing_series_years:
            continue

        days_ahead = (next_date - today).days
        if not (30 < days_ahead <= 400):
            continue

        new_name = _bump_race_title(latest["name"], latest_date.year, next_date.year)

        # Avoid duplicate predicted race if already announced under slightly different series_id
        if _has_confirmed_counterpart(
            next_date, new_name, latest.get("location", {}), confirmed_upcoming
        ):
            continue

        predicted_edition = {
            **latest,
            "id": f"{sid}-{next_date.year}",
            "name": new_name,
            "status": "predicted",
            "confirmed_open": False,
            "force_closed": False,
            "reg_availability": "unknown",
            "reg_availability_note": None,
            "reg_checked_at": None,
            "is_predicted": True,
            "event_date": next_date_str,
            "event_end_date": (
                shift_date_by_year(latest["event_end_date"], years=1)
                if latest.get("event_end_date")
                else None
            ),
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {
                "event_date": latest["event_date"],
                "reg_start": (latest.get("reg_start") or "")[:10] or None,
            },
            "gpx_basis": "prev_year" if latest.get("has_gpx") else "none",
            "sources": sorted(set(latest.get("sources", []) + ["predicted_series"])),
        }
        predicted_edition["status"] = compute_status(predicted_edition, now=now)
        generated.append(predicted_edition)

    combined = [r for r in (races + generated) if r.get("status") != "unconfirmed_expired"]
    combined.sort(key=lambda r: (r.get("event_date", "9999-99-99"), r.get("name", "")))
    return combined
