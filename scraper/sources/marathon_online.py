"""Layer-1 comprehensive live scraper for Marathon Online (roadrun.co.kr/schedule/list.php).

Collects BOTH:
- Current + next year (2026 & 2027) full domestic race calendars (including small local/club races).
- Live registration status (`접수중` -> open, `접수완료` -> closed) via EUC-KR POST filters.
- Marks past-year races as recurring candidates so `predict.py` automatically surfaces
  not-yet-announced small local races as next-year predicted editions until confirmed.
"""

from __future__ import annotations

import calendar
import json
import re
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from early_close_checker import analyze_registration_html
from korea_geo import resolve_korea_geo

KST = timezone(timedelta(hours=9))
LIST_URL = "http://www.roadrun.co.kr/schedule/list.php"
VIEW_URL = "http://www.roadrun.co.kr/schedule/view.php?no={no}"

TRAIL_KEYWORDS = (
    "트레일",
    "산악",
    "종주",
    "버티컬",
    "스카이",
    "울트라",
    "임도",
    "오름",
    "둘레길",
    "trail",
    "tral",
    "skyrun",
    "100k",
)


def geocode_place(
    place_text: str, cache_path: Path | None = None
) -> tuple[str, str, float, float] | None:
    """Backward-compatible wrapper around comprehensive Korea geocoder."""
    return resolve_korea_geo(place_text, "", cache_path=cache_path)


def parse_distances(text: str) -> list[dict[str, Any]]:
    """Parse distance tokens such as '풀, 하프, 10km, 5km, 50K' into structured list."""
    found: list[dict[str, Any]] = []
    seen: set[str] = set()
    lower = text.lower()

    if "풀" in text or "full" in lower or "42.195" in lower:
        found.append({"label": "풀코스", "km": 42.195})
        seen.add("풀코스")
    if "하프" in text or "half" in lower or "21.0975" in lower:
        found.append({"label": "하프", "km": 21.0975})
        seen.add("하프")

    for m in re.finditer(r"(\d+(?:\.\d+)?)\s*(?:km|k)\b", lower):
        km = float(m.group(1))
        if km < 1 or km > 350:
            continue
        label = f"{int(km)}K" if km.is_integer() else f"{km}K"
        if label not in seen and not (abs(km - 42.195) < 0.3 and "풀코스" in seen):
            found.append({"label": label, "km": km})
            seen.add(label)

    if not found:
        found.append({"label": "10K", "km": 10.0})
    found.sort(key=lambda d: d["km"], reverse=True)
    return found


def slugify_korean(text: str, event_date: str) -> str:
    clean = re.sub(r"[^0-9a-zA-Z가-힣]+", "-", text).strip("-").lower()
    return f"mo-{clean[:28]}-{event_date}"


def _post_list(params: dict[str, str], timeout: int = 12) -> str:
    qs = urllib.parse.urlencode(params, encoding="euc-kr")
    req = urllib.request.Request(
        LIST_URL,
        data=qs.encode("ascii"),
        headers={
            "User-Agent": "kr-run-map-bot/1.0 (+public-archive)",
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "text/html",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("euc-kr", errors="replace")


def _extract_view_ids(html: str) -> set[str]:
    return set(re.findall(r"view\.php\?no=(\d+)", html, re.IGNORECASE))


def _safe_korean_date(y: int, m: int, d: int) -> date | None:
    if not (2020 <= y <= 2035 and 1 <= m <= 12):
        return None
    max_day = calendar.monthrange(y, m)[1]
    d_clamped = max(1, min(d, max_day))
    return date(y, m, d_clamped)


def _parse_reg_period(text: str) -> tuple[str | None, str | None]:
    """Parse Korean date range like '2026년10월28일~2026년12월14일' into ISO timestamps."""
    m = re.search(
        r"(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*[~\-]\s*"
        r"(?:(\d{4})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일",
        text,
    )
    if not m:
        return None, None
    sy, sm, sd = int(m.group(1)), int(m.group(2)), int(m.group(3))
    ey = int(m.group(4)) if m.group(4) else sy
    em, ed = int(m.group(5)), int(m.group(6))
    start_d = _safe_korean_date(sy, sm, sd)
    end_d = _safe_korean_date(ey, em, ed)
    if not start_d or not end_d:
        return None, None
    # Note: Do NOT blindly flip end year if end_d < start_d; roadrun sometimes has organizer typos
    # e.g. '2026년12월8일~2026년1월22일' (likely meant 2027-01-22). Keep only coherent ranges.
    if end_d < start_d:
        return f"{start_d.isoformat()}T00:00:00+09:00", None
    return f"{start_d.isoformat()}T00:00:00+09:00", f"{end_d.isoformat()}T23:59:59+09:00"


def _fetch_single_view(race_no: str, timeout: int = 8) -> dict[str, Any] | None:
    url = VIEW_URL.format(no=race_no)
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "kr-run-map-bot/1.0 (+public-archive)",
            "Accept": "text/html",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        html = resp.read().decode("euc-kr", errors="replace")

    plain = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html))
    reg_m = re.search(r"접수기간\s+(.{6,60}?)(?:홈페이지|대회장|기타소개)", plain)
    reg_start, reg_end = _parse_reg_period(reg_m.group(1)) if reg_m else (None, None)

    # Extract exact Naver Map coordinates if embedded in view.php
    lat: float | None = None
    lng: float | None = None
    coord_m = re.search(r"LatLng\(\s*([0-9]+\.[0-9]+)\s*,\s*([0-9]+\.[0-9]+)\s*\)", html)
    if coord_m:
        c_lat, c_lng = float(coord_m.group(1)), float(coord_m.group(2))
        if 33.0 <= c_lat <= 39.0 and 124.0 <= c_lng <= 132.5:
            lat, lng = round(c_lat, 5), round(c_lng, 5)

    # Inspect 기타소개 notice for explicit early sellout
    desc_m = re.search(r"기타소개\s*(.{10,1200})", plain)
    desc_text = desc_m.group(1) if desc_m else ""
    verdict, snippet = analyze_registration_html(f"<html><body>{desc_text}</body></html>") if desc_text else ("verified_open", None)

    return {
        "reg_start": reg_start,
        "reg_end": reg_end,
        "lat": lat,
        "lng": lng,
        "desc_verdict": verdict if verdict in ("early_closed", "partial_closed") else None,
        "desc_snippet": snippet if verdict in ("early_closed", "partial_closed") else None,
    }


def _enrich_with_view_details(
    records: list[dict[str, Any]],
    cache_dir: Path | None,
    now: datetime,
    timeout: int = 8,
) -> int:
    """Fetch view.php details for upcoming roadrun races (with 12h disk cache)."""
    today_iso = now.date().isoformat()
    view_cache_path = (cache_dir / "roadrun_views.json") if cache_dir else None
    cache: dict[str, dict[str, Any]] = {}
    if view_cache_path and view_cache_path.exists():
        try:
            cache = json.loads(view_cache_path.read_text(encoding="utf-8"))
        except Exception:
            cache = {}

    cutoff_ts = (now - timedelta(hours=12)).timestamp()
    targets: list[tuple[dict[str, Any], str]] = []
    to_fetch: list[str] = []
    seen_fetch: set[str] = set()

    for rec in records:
        race_no = rec.pop("_roadrun_no", None)
        if not race_no:
            continue
        # Only enrich upcoming/current races (skip past 2026 archive rows)
        if rec.get("event_date", "") < today_iso:
            continue
        targets.append((rec, race_no))
        cached = cache.get(race_no)
        if not cached or float(cached.get("_ts", 0)) < cutoff_ts:
            if race_no not in seen_fetch:
                seen_fetch.add(race_no)
                to_fetch.append(race_no)

    if to_fetch:
        now_ts = now.timestamp()

        def _worker(rno: str) -> tuple[str, dict[str, Any] | None]:
            try:
                return rno, _fetch_single_view(rno, timeout=timeout)
            except Exception:
                return rno, None

        with ThreadPoolExecutor(max_workers=8) as pool:
            for rno, info in pool.map(_worker, to_fetch):
                if info is not None:
                    info["_ts"] = now_ts
                    cache[rno] = info

        if view_cache_path:
            view_cache_path.parent.mkdir(parents=True, exist_ok=True)
            view_cache_path.write_text(
                json.dumps(cache, ensure_ascii=False, separators=(",", ":")),
                encoding="utf-8",
            )

    enriched = 0
    for rec, race_no in targets:
        info = cache.get(race_no)
        if not info:
            continue
        enriched += 1
        if info.get("reg_start") and not rec.get("reg_start"):
            rec["reg_start"] = info["reg_start"]
        if info.get("reg_end") and not rec.get("reg_end"):
            rec["reg_end"] = info["reg_end"]
        if info.get("lat") and info.get("lng"):
            rec["location"]["lat"] = info["lat"]
            rec["location"]["lng"] = info["lng"]

        reg_end = rec.get("reg_end")
        end_in_future = bool(reg_end and reg_end[:10] >= today_iso)

        # Check explicit early sellout inside 기타소개 notice
        if info.get("desc_verdict") == "early_closed":
            rec["force_closed"] = True
            rec["confirmed_open"] = False
            rec["status"] = "closed"
            rec["reg_availability"] = "early_closed"
            rec["reg_availability_note"] = (
                f"접수 기간 중 조기 마감 확인 (공지: '{info.get('desc_snippet')}')"
                if info.get("desc_snippet")
                else "접수 기간 중 조기 마감 확인 (마라톤온라인)"
            )
        elif rec.get("force_closed"):
            if end_in_future:
                rec["reg_availability"] = "early_closed"
                rec["reg_availability_note"] = (
                    f"접수 기간(~{reg_end[:10]}) 중 조기 마감 확인 (마라톤온라인)"
                )
            else:
                rec["reg_availability"] = "period_closed"
                rec["reg_availability_note"] = (
                    f"공식 접수 기간 종료 ({reg_end[:10]} 마감)"
                    if reg_end
                    else "공식 접수 마감 확인 (마라톤온라인)"
                )
        elif info.get("desc_verdict") == "partial_closed" and rec.get("confirmed_open"):
            rec["reg_availability"] = "partial_closed"
            rec["reg_availability_note"] = (
                f"일부 종목 조기마감 감지 ({info.get('desc_snippet')}) · 잔여 종목 확인 필요"
            )

    return enriched


def _parse_year_html(
    html: str,
    year: int,
    open_ids: set[str],
    closed_ids: set[str],
    cache_path: Path | None,
    now_iso: str,
) -> list[dict[str, Any]]:
    marker = "<!--리스트 시작-->"
    body = html.split(marker, 1)[1] if marker in html else html

    tr_pattern = re.compile(r"<tr[^>]*>(.*?)</tr>", re.IGNORECASE | re.DOTALL)
    td_pattern = re.compile(r"<td[^>]*>(.*?)</td>", re.IGNORECASE | re.DOTALL)

    records: list[dict[str, Any]] = []
    seen_nos: set[str] = set()

    for tr_match in tr_pattern.finditer(body):
        tds = td_pattern.findall(tr_match.group(1))
        if len(tds) < 4:
            continue

        date_td, name_td, venue_td, org_td = tds[0], tds[1], tds[2], tds[3]
        dm = re.search(r"(\d{1,2})\s*/\s*(\d{1,2})", date_td)
        if not dm:
            continue
        month, day = int(dm.group(1)), int(dm.group(2))
        if not (1 <= month <= 12 and 1 <= day <= 31):
            continue

        nm = re.search(r"view\.php\?no=(\d+)[^>]*>(.*?)</a>", name_td, re.IGNORECASE | re.DOTALL)
        if not nm:
            continue
        race_no = nm.group(1)
        if race_no in seen_nos:
            continue
        seen_nos.add(race_no)

        raw_name = re.sub(r"<[^>]+>", "", nm.group(2)).strip()
        raw_name = re.sub(r"\s+", " ", raw_name)
        if not raw_name or "취소" in raw_name or raw_name == "대회취소":
            continue

        try:
            event_dt = datetime(year, month, day, tzinfo=KST).date()
        except ValueError:
            continue
        event_date = event_dt.isoformat()

        dist_match = re.search(
            r"color=['\"]?#990000['\"]?[^>]*>(.*?)</font>", name_td, re.IGNORECASE | re.DOTALL
        )
        dist_text = re.sub(r"<[^>]+>", "", dist_match.group(1)).strip() if dist_match else ""

        venue_text = re.sub(r"<[^>]+>", " ", venue_td)
        venue_text = re.sub(r"\s+", " ", venue_text).strip()
        if "취소" in venue_text:
            continue

        org_plain = re.sub(r"<br\s*/?>", "\n", org_td, flags=re.IGNORECASE)
        org_plain = re.sub(r"<[^>]+>", "", org_plain)
        org_lines = [ln.strip() for ln in org_plain.splitlines() if ln.strip()]
        organizer = next((ln for ln in org_lines if "☎" not in ln), None)

        home_match = re.search(
            r"<a[^>]*href=['\"](https?://[^'\"]+)['\"][^>]*>\s*<img[^>]*home\.gif",
            org_td,
            re.IGNORECASE | re.DOTALL,
        )
        official_url = (
            home_match.group(1).strip()
            if home_match
            else f"http://www.roadrun.co.kr/schedule/view.php?no={race_no}"
        )

        geo = resolve_korea_geo(
            venue_text,
            f"{raw_name} {organizer or ''} {' '.join(org_lines)}",
            cache_path=cache_path,
        )
        if not geo:
            continue
        region, city, lat, lng = geo

        combined_text = f"{raw_name} {dist_text} {venue_text}".lower()
        is_trail = any(k in combined_text for k in TRAIL_KEYWORDS)

        # Clean series_id stripped of edition numbers & year so 2026/2027 merge cleanly
        clean_base = re.sub(r"제\s*\d+\s*회|20\d{2}", "", raw_name)
        sid = re.sub(r"[^0-9a-zA-Z가-힣]+", "-", clean_base).strip("-").lower()[:28]

        is_open = race_no in open_ids
        is_closed = race_no in closed_ids

        # Only mark confirmed_open when the source explicitly lists the race under '접수중'
        # AND it is not closed and has not yet occurred. Do NOT fabricate synthetic reg_start/reg_end dates.
        confirmed_open = bool(is_open and not is_closed)

        records.append(
            {
                "_roadrun_no": race_no,
                "id": slugify_korean(raw_name, event_date),
                "series_id": f"mo-{sid}" if sid else f"mo-{race_no}",
                "name": raw_name,
                "category": "trail" if is_trail else "road",
                "status": "open" if confirmed_open else ("closed" if is_closed else "announced"),
                "confirmed_open": confirmed_open,
                "force_closed": is_closed,
                "reg_availability": "period_closed" if is_closed else "unknown",
                "reg_availability_note": "공식 접수 마감 확인 (마라톤온라인)" if is_closed else None,
                "is_predicted": False,
                "is_recurring": True,
                "event_date": event_date,
                "event_end_date": None,
                "reg_start": None,
                "reg_end": None,
                "prev_year_ref": None,
                "location": {
                    "region": region,
                    "city": city,
                    "venue": venue_text or city,
                    "lat": lat,
                    "lng": lng,
                },
                "distances": parse_distances(dist_text or raw_name),
                "certifications": [],
                "official_url": official_url,
                "course_map_url": None,
                "course_summary": f"{venue_text} 출발 · 종목: {dist_text}" if dist_text else None,
                "has_gpx": False,
                "gpx_basis": "none",
                "sources": ["marathon_online"],
                "last_verified_at": now_iso,
                "organizer": organizer,
            }
        )

    return records


def fetch_marathon_online(
    cache_path: Path | None = None, timeout: int = 12
) -> tuple[list[dict[str, Any]], str]:
    """Fetch complete current-year and next-year domestic schedules + live open/closed status."""
    now = datetime.now(KST)
    now_iso = now.isoformat(timespec="seconds")
    cur_year = now.year
    next_year = cur_year + 1

    all_records: list[dict[str, Any]] = []
    counts: list[str] = []

    for yr in (next_year, cur_year):
        try:
            full_html = _post_list({"syear_key": str(yr), "search": "submit"}, timeout=timeout)
            open_ids = _extract_view_ids(
                _post_list({"syear_key": str(yr), "take_key": "접수중", "search": "submit"}, timeout=timeout)
            )
            closed_ids = _extract_view_ids(
                _post_list({"syear_key": str(yr), "take_key": "접수완료", "search": "submit"}, timeout=timeout)
            )
            recs = _parse_year_html(full_html, yr, open_ids, closed_ids, cache_path, now_iso)
            all_records.extend(recs)
            counts.append(f"{yr}:{len(recs)}(open:{len(open_ids)})")
        except Exception as exc:
            counts.append(f"{yr}:err({type(exc).__name__})")

    if not all_records:
        return [], f"skipped/offline ({', '.join(counts)})"

    cache_dir = cache_path.parent if cache_path else None
    enriched = _enrich_with_view_details(all_records, cache_dir, now=now, timeout=min(timeout, 8))
    return all_records, f"ok ({', '.join(counts)}, details:{enriched})"
