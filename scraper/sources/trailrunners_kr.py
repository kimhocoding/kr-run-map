"""Layer-1 comprehensive live scraper for Trailrunners Korea (trailrunners.kr/races).

Collects BOTH:
- All upcoming domestic trail races from the default calendar view.
- Full past-year monthly domestic trail archive (`?month=YYYY-01` .. `YYYY-11`)
  so small local mountain/trail races without next-year notices yet are preserved
  as recurring series and automatically projected as next-year predicted editions.
"""

from __future__ import annotations

import html as html_lib
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from korea_geo import resolve_korea_geo
from sources.marathon_online import parse_distances

KST = timezone(timedelta(hours=9))


def _parse_trail_distances(text: str) -> list[dict[str, Any]]:
    cleaned = text.replace("100마일", "160K").replace("100M", "160K")
    return parse_distances(cleaned)


def _fetch_html(url: str, timeout: int = 10) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "kr-run-map-bot/1.0 (+public-archive)",
            "Accept": "text/html",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def _parse_cards(
    page_html: str,
    forced_year: int | None,
    now: datetime,
    now_iso: str,
    cache_path: Path | None,
    seen_keys: set[tuple[str, str]],
) -> list[dict[str, Any]]:
    card_pattern = re.compile(
        r'<span class="tag kr">([^<]+)</span>.*?'
        r'<b class="cal-nm">(.*?)</b>.*?'
        r'<div class="cal-mt">(.*?)</div>',
        re.IGNORECASE | re.DOTALL,
    )

    records: list[dict[str, Any]] = []

    for m in card_pattern.finditer(page_html):
        region_tag = html_lib.unescape(m.group(1)).strip()
        region_hint = region_tag.replace("국내", "").replace("·", "").strip()
        name_html = m.group(2)
        meta_html = m.group(3)

        link_match = re.search(r'href="([^"]+)"', name_html)
        href = link_match.group(1) if link_match else ""
        title = html_lib.unescape(re.sub(r"<[^>]+>", "", name_html)).strip()
        if not title or "취소" in title:
            continue

        dm = re.search(r"(\d{1,2})\.(\d{1,2})\([^)]*\)(?:~(?:(\d{1,2})\.)?(\d{1,2}))?", meta_html)
        if not dm:
            continue
        month, day = int(dm.group(1)), int(dm.group(2))
        end_month = int(dm.group(3)) if dm.group(3) else month
        end_day = int(dm.group(4)) if dm.group(4) else None

        if forced_year is not None:
            year = forced_year
        else:
            ym = re.search(r"(202[5-9])", title)
            if ym:
                year = int(ym.group(1))
                if month == 12 and year == now.year + 1 and now.month == 12:
                    year = now.year
            else:
                year = now.year
                if month < now.month - 1:
                    year += 1

        try:
            event_dt = datetime(year, month, day, tzinfo=KST).date()
        except ValueError:
            continue

        event_date = event_dt.isoformat()
        event_end_date = None
        if end_day:
            try:
                end_year = year + (1 if end_month < month else 0)
                event_end_date = datetime(end_year, end_month, end_day, tzinfo=KST).date().isoformat()
            except ValueError:
                event_end_date = None

        dedup_key = (title, event_date)
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)

        ds_match = re.search(r'class="ds"[^>]*>(.*?)</span>', meta_html, re.DOTALL)
        ds_text = (
            html_lib.unescape(re.sub(r"<[^>]+>", "", ds_match.group(1))).strip()
            if ds_match
            else ""
        )

        geo = resolve_korea_geo(title, region_hint, cache_path=cache_path)
        if not geo:
            continue
        region, city, lat, lng = geo

        official_url = (
            urllib.parse.urljoin("https://trailrunners.kr", href)
            if href
            else "https://trailrunners.kr/races"
        )
        clean_base = re.sub(r"20\d{2}|제\s*\d+\s*회", "", title)
        slug = re.sub(r"[^0-9a-zA-Z가-힣]+", "-", clean_base).strip("-").lower()[:28]

        certs: list[str] = []
        if "utmb" in title.lower():
            certs.append("UTMB World Series")
        if any(k in title for k in ("트랜스제주", "코리아50K", "부산50K", "TNF", "울주", "설악", "지리산", "거제")):
            certs.append("ITRA")

        records.append(
            {
                "id": f"tr-{slug}-{event_date}",
                "series_id": f"tr-{slug}",
                "name": title,
                "category": "trail",
                "status": "announced",
                "is_predicted": False,
                "is_recurring": True,
                "event_date": event_date,
                "event_end_date": event_end_date,
                "reg_start": None,
                "reg_end": None,
                "prev_year_ref": None,
                "location": {
                    "region": region,
                    "city": city,
                    "venue": f"{region_hint or region} 트레일 코스",
                    "lat": lat,
                    "lng": lng,
                },
                "distances": _parse_trail_distances(ds_text or title),
                "certifications": certs,
                "official_url": official_url,
                "course_map_url": official_url,
                "course_summary": f"트레일러닝 종목: {ds_text}" if ds_text else "상세 코스 및 접수 요강은 공식 페이지 참조",
                "has_gpx": False,
                "gpx_basis": "none",
                "sources": ["trailrunners_kr"],
                "last_verified_at": now_iso,
                "organizer": None,
            }
        )

    return records


def fetch_trailrunners_kr(
    cache_path: Path | None = None, timeout: int = 10
) -> tuple[list[dict[str, Any]], str]:
    """Fetch all upcoming + full current-year monthly Korean trail races from trailrunners.kr."""
    now = datetime.now(KST)
    now_iso = now.isoformat(timespec="seconds")
    seen_keys: set[tuple[str, str]] = set()
    all_records: list[dict[str, Any]] = []

    try:
        main_html = _fetch_html("https://trailrunners.kr/races", timeout=timeout)
        all_records.extend(_parse_cards(main_html, None, now, now_iso, cache_path, seen_keys))
    except Exception as exc:
        return [], f"skipped/offline ({type(exc).__name__}: {exc})"

    # Also collect full current-year months (Jan..Nov) to capture all small recurring local trail races
    months = [f"{now.year}-{m:02d}" for m in range(1, now.month)]
    for ym in months:
        try:
            time.sleep(0.15)  # Polite crawl pacing
            m_html = _fetch_html(f"https://trailrunners.kr/races?month={ym}", timeout=timeout)
            all_records.extend(
                _parse_cards(m_html, now.year, now, now_iso, cache_path, seen_keys)
            )
        except Exception:
            continue

    return all_records, f"ok ({len(all_records)} live + archive Korean trail races)"
