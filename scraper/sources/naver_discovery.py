"""Layer-2 unstructured race discovery via Naver Search API + LLM structured extraction.

Runs automatically in GitHub Actions when credentials are provided:
- NAVER_SEARCH_CLIENT_ID / NAVER_SEARCH_CLIENT_SECRET (Naver Developers Open API)
- GEMINI_API_KEY (or OPENAI_API_KEY) for normalizing unstructured Korean race announcements
  into strict RaceEdition JSON records.

Safely skips with clear status log when keys are not configured.
"""

from __future__ import annotations

import json
import os
import re
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from sources.marathon_online import TRAIL_KEYWORDS, geocode_place, parse_distances

KST = timezone(timedelta(hours=9))

DISCOVERY_QUERIES = [
    "마라톤 대회 참가 접수 2027",
    "트레일러닝 대회 참가 신청 2027",
    "마라톤 대회 모집 10K 하프",
]


def _naver_search(query: str, client_id: str, client_secret: str, display: int = 10) -> list[dict[str, str]]:
    qs = urllib.parse.urlencode({"query": query, "display": display, "sort": "date"})
    url = f"https://openapi.naver.com/v1/search/news.json?{qs}"
    req = urllib.request.Request(
        url,
        headers={
            "X-Naver-Client-Id": client_id,
            "X-Naver-Client-Secret": client_secret,
        },
    )
    with urllib.request.urlopen(req, timeout=8) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return data.get("items", [])


def _extract_with_gemini(snippets: list[dict[str, str]], api_key: str) -> list[dict[str, Any]]:
    """Use Gemini REST API to normalize Korean news/announcement snippets into race JSON."""
    prompt = (
        "다음 한국어 기사/공지 목록에서 실제 '국내 러닝/마라톤/트레일러닝 대회'만 추출해 JSON 배열로 반환해줘.\n"
        "각 항목 형식: {\"name\": \"대회명\", \"category\": \"road|trail\", \"event_date\": \"YYYY-MM-DD\", "
        "\"reg_start\": \"YYYY-MM-DD or null\", \"reg_end\": \"YYYY-MM-DD or null\", "
        "\"venue\": \"지역/장소\", \"distances_text\": \"풀, 하프, 10K\", \"official_url\": \"원문 URL\"}\n"
        "개최일(YYYY-MM-DD)이 불명확하거나 해외 대회, 과거 결과 기사는 제외해. 순수 JSON 배열만 출력해.\n\n"
        + json.dumps(snippets[:15], ensure_ascii=False)
    )
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.0-flash:generateContent?key={urllib.parse.quote(api_key)}"
    )
    body = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1},
        }
    ).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=20) as resp:
        res = json.loads(resp.read().decode("utf-8"))
    text = res["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(text)
    return parsed if isinstance(parsed, list) else []


def discover_unstructured_races(
    cache_path: Path | None = None,
) -> tuple[list[dict[str, Any]], str]:
    """Run Layer-2 Naver Search + AI extraction when API credentials are present."""
    n_id = os.environ.get("NAVER_SEARCH_CLIENT_ID")
    n_secret = os.environ.get("NAVER_SEARCH_CLIENT_SECRET")
    gemini_key = os.environ.get("GEMINI_API_KEY")

    if not (n_id and n_secret):
        return [], "idle (set NAVER_SEARCH_CLIENT_ID/SECRET to enable Layer-2 discovery)"

    snippets: list[dict[str, str]] = []
    try:
        for q in DISCOVERY_QUERIES:
            for item in _naver_search(q, n_id, n_secret, display=8):
                clean_title = re.sub(r"<[^>]+>", "", item.get("title", ""))
                clean_desc = re.sub(r"<[^>]+>", "", item.get("description", ""))
                snippets.append(
                    {
                        "title": clean_title,
                        "desc": clean_desc,
                        "url": item.get("originallink") or item.get("link") or "",
                    }
                )
    except Exception as exc:
        return [], f"search error ({type(exc).__name__}: {exc})"

    if not gemini_key:
        return [], f"fetched {len(snippets)} news items (set GEMINI_API_KEY to enable AI parsing)"

    try:
        extracted = _extract_with_gemini(snippets, gemini_key)
    except Exception as exc:
        return [], f"ai parse error ({type(exc).__name__}: {exc})"

    now_iso = datetime.now(KST).isoformat(timespec="seconds")
    records: list[dict[str, Any]] = []
    for item in extracted:
        name = str(item.get("name", "")).strip()
        event_date = str(item.get("event_date", "")).strip()[:10]
        venue = str(item.get("venue", "")).strip()
        if not name or not re.match(r"^202[6-9]-\d{2}-\d{2}$", event_date):
            continue
        geo = geocode_place(f"{venue} {name}", cache_path=cache_path)
        if not geo:
            continue
        region, city, lat, lng = geo
        cat = item.get("category")
        if cat not in ("road", "trail"):
            cat = "trail" if any(k in name.lower() for k in TRAIL_KEYWORDS) else "road"
        slug = re.sub(r"[^0-9a-zA-Z가-힣]+", "-", name).strip("-").lower()[:24]
        records.append(
            {
                "id": f"ai-{slug}-{event_date}",
                "series_id": f"ai-{slug}",
                "name": name,
                "category": cat,
                "status": "announced",
                "is_predicted": False,
                "is_recurring": False,
                "event_date": event_date,
                "event_end_date": None,
                "reg_start": item.get("reg_start"),
                "reg_end": item.get("reg_end"),
                "prev_year_ref": None,
                "location": {"region": region, "city": city, "venue": venue or city, "lat": lat, "lng": lng},
                "distances": parse_distances(str(item.get("distances_text", "10K"))),
                "certifications": [],
                "official_url": item.get("official_url") or "",
                "course_map_url": None,
                "course_summary": None,
                "has_gpx": False,
                "gpx_basis": "none",
                "sources": ["naver_ai_discovery"],
                "last_verified_at": now_iso,
                "organizer": None,
            }
        )

    return records, f"ok ({len(records)} discovered via Naver+AI)"
