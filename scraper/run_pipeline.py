"""Unified 3-Layer Daily Sync Pipeline for kr-run-map.

Stages:
1. Layer-1 Structured Live Sources:
   - marathon.pe.kr / roadrun.co.kr (domestic road & trail marathons)
   - trailrunners.kr (domestic Korean trail running calendar)
   - Recurring major Series master (backbone + GPX courses)
2. Layer-2 Unstructured Discovery:
   - Naver Search API + Gemini AI extractor (active when API secrets are set)
3. Layer-3 Community Submissions:
   - New niche race additions & early sold-out overrides
4. Deduplication & merging across sources (`dedup.py`)
5. 6-stage lifecycle status calculation & next-year predicted generation (`predict.py`)
6. Schema validation & 20% drop-rate rollback guard (`validate.py`)
7. Export lightweight races.json, meta.json, and courses/*.json
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

SCRAPER_DIR = Path(__file__).resolve().parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from dedup import deduplicate_races
from early_close_checker import verify_open_races_early_close
from predict import apply_lifecycle_and_predictions
from sources.community_submissions import load_community_submissions
from sources.marathon_online import fetch_marathon_online
from sources.naver_discovery import discover_unstructured_races
from sources.seed_major_races import build_course_catalog, get_major_series_editions
from sources.trailrunners_kr import fetch_trailrunners_kr
from validate import validate_and_guard

KST = timezone(timedelta(hours=9))
ROOT_DIR = SCRAPER_DIR.parent
DATA_DIR = ROOT_DIR / "web" / "public" / "data"
COURSES_DIR = DATA_DIR / "courses"
CACHE_PATH = SCRAPER_DIR / "cache" / "geocode.json"
SUBMISSIONS_PATH = SCRAPER_DIR / "submissions" / "approved.json"


def run(skip_live: bool = False) -> dict[str, Any]:
    now = datetime.now(KST)
    now_iso = now.isoformat(timespec="seconds")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    COURSES_DIR.mkdir(parents=True, exist_ok=True)

    races_path = DATA_DIR / "races.json"
    previous_races: list[dict[str, Any]] = []
    if races_path.exists():
        try:
            previous_races = json.loads(races_path.read_text(encoding="utf-8"))
        except Exception:
            previous_races = []

    source_status: dict[str, str] = {}
    collected: list[dict[str, Any]] = []

    # 1A. Recurring major Series master (backbone + GPX links)
    master_records = get_major_series_editions()
    collected.extend(master_records)
    source_status["series_master"] = f"ok ({len(master_records)})"

    # 1B. Live Layer-1: marathon.pe.kr + trailrunners.kr
    if skip_live:
        source_status["marathon_online"] = "skipped (--skip-live)"
        source_status["trailrunners_kr"] = "skipped (--skip-live)"
        source_status["naver_ai_discovery"] = "skipped (--skip-live)"
    else:
        mo_records, mo_msg = fetch_marathon_online(cache_path=CACHE_PATH)
        collected.extend(mo_records)
        source_status["marathon_online"] = mo_msg

        tr_records, tr_msg = fetch_trailrunners_kr(cache_path=CACHE_PATH)
        collected.extend(tr_records)
        source_status["trailrunners_kr"] = tr_msg

        # 2. Live Layer-2: Naver Search + Gemini AI structured extraction
        ai_records, ai_msg = discover_unstructured_races(cache_path=CACHE_PATH)
        collected.extend(ai_records)
        source_status["naver_ai_discovery"] = ai_msg

    # 3. Layer-3: Community submissions & early soldout overrides
    sub_records, soldout_ids, sub_msg = load_community_submissions(SUBMISSIONS_PATH)
    collected.extend(sub_records)
    source_status["community"] = sub_msg

    # 4. Deduplicate & merge
    merged = deduplicate_races(collected)
    for rec in merged:
        if rec.get("id") in soldout_ids:
            rec["force_closed"] = True
            rec["confirmed_open"] = False
            rec["reg_availability"] = "early_closed"
            rec["reg_availability_note"] = "접수 기간 중 조기 마감 (커뮤니티 제보 확인)"
            rec["reg_checked_at"] = now_iso

    # 5. Lifecycle status calculation & next-year predicted generation
    all_lifecycle = apply_lifecycle_and_predictions(merged, now=now)

    # 5b. Live Early-Close Verification on official homepages for currently open races
    if skip_live:
        early_close_stats: dict[str, int] = {"checked": 0}
        source_status["early_close_checker"] = "skipped (--skip-live)"
    else:
        all_lifecycle, early_close_stats = verify_open_races_early_close(all_lifecycle)
        source_status["early_close_checker"] = (
            f"ok (checked:{early_close_stats['checked']}, "
            f"verified_open:{early_close_stats['verified_open']}, "
            f"early_closed:{early_close_stats['early_closed']}, "
            f"partial:{early_close_stats['partial_closed']}, "
            f"check_official:{early_close_stats['check_official']})"
        )

    # Archive finished historical editions separately and keep upcoming/active/predicted in web races.json
    past_archive = [r for r in all_lifecycle if r.get("status") == "finished"]
    final_candidates = [r for r in all_lifecycle if r.get("status") != "finished"]

    archive_path = SCRAPER_DIR / "cache" / "archive_past.json"
    archive_path.parent.mkdir(parents=True, exist_ok=True)
    archive_path.write_text(
        json.dumps(past_archive, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # 6. Validate & Rollback guard
    final_races, guard_report = validate_and_guard(final_candidates, previous_races)

    # 7. Write courses/*.json (lazy-loaded GPX simplified tracks)
    course_catalog = build_course_catalog()
    for cid, cdata in course_catalog.items():
        (COURSES_DIR / f"{cid}.json").write_text(
            json.dumps(cdata, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    # 8. Write compact races.json & meta.json
    races_path.write_text(
        json.dumps(final_races, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    status_counts: dict[str, int] = {}
    category_counts: dict[str, int] = {}
    gpx_count = 0
    for r in final_races:
        st = r["status"]
        cat = r["category"]
        status_counts[st] = status_counts.get(st, 0) + 1
        category_counts[cat] = category_counts.get(cat, 0) + 1
        if r.get("has_gpx"):
            gpx_count += 1

    meta = {
        "updated_at": now_iso,
        "total_races": len(final_races),
        "gpx_races": gpx_count,
        "course_files": len(course_catalog),
        "status_counts": status_counts,
        "category_counts": category_counts,
        "sources": source_status,
        "validation": guard_report,
    }
    (DATA_DIR / "meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return meta


def main() -> None:
    parser = argparse.ArgumentParser(description="Run kr-run-map 3-layer data pipeline")
    parser.add_argument("--skip-live", action="store_true", help="Skip live HTTP fetching")
    args = parser.parse_args()
    meta = run(skip_live=args.skip_live)
    print(json.dumps(meta, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
