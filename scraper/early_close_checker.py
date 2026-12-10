"""Live early-sellout ("신청 기간 중 조기마감") verification engine for Korean running races.

Inspects official race homepages (and 1-hop direct registration subpages) for races
currently inside their registration window to distinguish:
- `verified_open`  : Reachable SSR official site with zero sellout notices.
- `partial_closed` : One or more distances sold out (e.g. 풀코스 마감), others may remain open.
- `early_closed`   : Definitive full early sellout detected during registration period
                     (visible text, disabled apply button, or JS alert() on apply button).
- `check_official` : Unreachable, timeout, generic portal root, or client-rendered SPA shell
                     (e.g. loading spinner) where automated verification is not conclusive.
"""

from __future__ import annotations

import re
import ssl
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from typing import Any

KST = timezone(timedelta(hours=9))

# Hosts that are aggregators or generic roots rather than a specific race's registration page
_GENERIC_ROOT_HOSTS = {
    "www.roadrun.co.kr",
    "roadrun.co.kr",
    "www.marathon.pe.kr",
    "marathon.pe.kr",
    "trailrunners.kr",
    "www.trailrunners.kr",
}

# Context phrases that mean a CONDITIONAL warning, table deadline label, or non-participant item
# (NOT an actual race registration sellout!)
_FALSE_POSITIVE_CONTEXT_RE = re.compile(
    r"(?:"
    r"될\s*수\s*있|할\s*수\s*있|가능\s*합니다|가능\s*함|예정\s*입니다|예정\)|"
    r"시\s*(?:조기\s*)?마감|경우\s*(?:조기\s*)?마감|까지\s*\(?\s*조기\s*마감|"
    r"조기\s*마감\s*(?:가능|예정|주의|안내|시\b)|"
    r"접수\s*마감\s*[:\-]?\s*20\d{2}|신청\s*마감\s*[:\-]?\s*20\d{2}|"
    r"마감\s*일시|마감\s*일자|마감\s*기한|마감\s*전까지|"
    r"페이스\s*메이커|페이서|자원\s*봉사|봉사자|이의\s*신청|환불|취소|정보\s*수정|기록\s*수정|"
    r"기념품\s*(?:변경|선택|마감)|셔틀\s*버스|숙박|얼리\s*버드|사전\s*접수|1차\s*접수|"
    r"단체\s*접수\s*마감|추가\s*접수\s*예정|필수\s*항목|체크\s*완료"
    r")",
    re.IGNORECASE,
)

# Explicit JS alert() on registration click (very common on Korean marathon platforms)
_ALERT_CLOSED_RE = re.compile(
    r"alert\s*\(\s*['\"]([^'\"]{3,140}(?:"
    r"조기\s*마감|선착순\s*마감|정원\s*(?:초과|마감)|"
    r"(?:참가\s*|대회\s*)?(?:접수|신청|모집)\s*(?:이|가)?\s*(?:모두\s*)?(?:조기\s*)?(?:마감|종료)|"
    r"마감\s*(?:되었|됐|하였습니다|했습니다|입니다)|"
    r"전\s*종목\s*마감"
    r")[^'\"]{0,40})['\"]\s*\)",
    re.IGNORECASE,
)

# Visible HTML text definitive FULL sellout patterns
_DEFINITIVE_CLOSED_RE = re.compile(
    r"(?:"
    r"전\s*종목\s*(?:조기\s*|선착순\s*)?마감|"
    r"전체\s*종목\s*(?:조기\s*|선착순\s*)?마감|"
    r"(?:참가\s*신청|참가\s*접수|대회\s*접수|대회\s*신청|온라인\s*접수|접수|신청|모집)\s*(?:이|가)?\s*"
    r"(?:조기\s*|선착순\s*|모두\s*|전\s*종목\s*)?마감\s*(?:되었|됐|완료|합니다|입니다)|"
    r"선착순\s*(?:조기\s*)?마감\s*(?:되었|됐|완료|합니다|입니다)|"
    r"조기\s*마감\s*(?:되었|됐|완료|합니다|입니다)|"
    r"정원\s*(?:초과|마감|충족)\s*(?:으로|로)?\s*(?:조기\s*)?(?:접수\s*)?(?:마감|종료)|"
    r"참가\s*접수\s*가\s*종료\s*(?:되었|됐|합니다)|"
    r"\bsold\s+out\b|\bregistration\s+(?:is\s+)?closed\b"
    r")",
    re.IGNORECASE,
)

# Partial sellout (specific distance/category closed, other distances may remain open)
_PARTIAL_CLOSED_RE = re.compile(
    r"((?:풀\s*코스|풀\b|하프\s*코스|하프\b|32\s*km|30\s*km|21\s*km|10\s*km|10k|5\s*km|5k|울트라|100\s*k|50\s*k)"
    r"[^.\n<>]{0,18}(?:조기\s*마감|선착순\s*마감|정원\s*마감|마감\s*완료|마감\s*되었|마감\s*됐|매진))",
    re.IGNORECASE,
)

# Disabled button explicitly labeled closed/sold out
_DISABLED_CLOSED_BTN_RE = re.compile(
    r"<(?:button|input)[^>]*disabled[^>]*>([^<]{0,40}(?:접수\s*마감|신청\s*마감|조기\s*마감|선착순\s*마감|매진|접수\s*종료)[^<]{0,20})</button>",
    re.IGNORECASE,
)

# Direct registration subpage link discovery (1-hop)
_APPLY_LINK_RE = re.compile(
    r'<a[^>]+href=["\']([^"\'#]+)["\'][^>]*>[^<]{0,35}(?:참가\s*신청|접수\s*신청|신청\s*하기|개인\s*신청|접수\s*하기)',
    re.IGNORECASE,
)

# Client-rendered SPA shell markers (page hasn't rendered race details without JS execution)
_SPA_LOADING_RE = re.compile(
    r"(?:페이지\s*로딩\s*중|열심히\s*달리는\s*중|loading\.\.\.|please\s+enable\s+javascript|you\s+need\s+to\s+enable\s+javascript)",
    re.IGNORECASE,
)


def _build_ssl_context() -> ssl.SSLContext:
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


def _sanitize_url(url: str) -> str:
    parsed = urllib.parse.urlsplit(url.strip())
    return urllib.parse.urlunsplit(
        (
            parsed.scheme,
            parsed.netloc,
            urllib.parse.quote(parsed.path, safe="/%:@!$&'()*+,;=-._~"),
            parsed.query,
            parsed.fragment,
        )
    )


def _fetch_html_with_fallback(url: str, timeout: int = 6) -> tuple[str, str]:
    """Fetch HTML, trying https:// upgrade automatically if http:// fails."""
    ctx = _build_ssl_context()
    candidates = [url]
    if url.startswith("http://"):
        candidates.append("https://" + url[len("http://") :])

    last_exc: Exception | None = None
    for cand in candidates:
        try:
            req = urllib.request.Request(
                _sanitize_url(cand),
                headers={
                    "User-Agent": (
                        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
                    ),
                    "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
                    "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.5",
                },
            )
            with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
                raw = resp.read(320_000)
                ct = (resp.headers.get("Content-Type") or "").lower()
                if "euc-kr" in ct or "ks_c_5601" in ct or "cp949" in ct:
                    html = raw.decode("cp949", errors="replace")
                else:
                    try:
                        html = raw.decode("utf-8")
                    except UnicodeDecodeError:
                        html = raw.decode("cp949", errors="replace")
                return html, resp.geturl()
        except Exception as exc:
            last_exc = exc
            continue
    raise last_exc or RuntimeError("fetch failed")


_SINGLE_DISTANCE_PREFIX_RE = re.compile(
    r"(?:풀\s*코스|풀\b|하프\s*코스|하프\b|32\s*km|30\s*km|21\s*km|10\s*km|10k|5\s*km|5k|100\s*k|50\s*k)\s*$",
    re.IGNORECASE,
)


def analyze_registration_html(html: str) -> tuple[str, str | None]:
    """Pure analyzer for HTML content -> (verdict, snippet).

    Returns one of:
    - ("early_closed", snippet)
    - ("partial_closed", snippet)
    - ("spa_shell", reason)
    - ("verified_open", None)
    """
    # 1. Check JS alert() messages on apply handlers before stripping scripts
    for m in _ALERT_CLOSED_RE.finditer(html):
        msg = m.group(1).strip()
        if not _FALSE_POSITIVE_CONTEXT_RE.search(msg):
            return ("early_closed", msg[:70])

    # 2. Check explicitly disabled registration buttons
    for m in _DISABLED_CLOSED_BTN_RE.finditer(html):
        btn_txt = re.sub(r"\s+", " ", m.group(1)).strip()
        if not _FALSE_POSITIVE_CONTEXT_RE.search(btn_txt):
            return ("early_closed", btn_txt[:70])

    # 3. Strip script / style / noscript blocks completely so JS i18n keys never false-trigger
    no_script = re.sub(
        r"<(script|style|noscript)[^>]*>.*?</\1>",
        " ",
        html,
        flags=re.IGNORECASE | re.DOTALL,
    )
    # Also remove any dangling unclosed <script> block
    no_script = re.sub(r"<script[^>]*>.*$", " ", no_script, flags=re.IGNORECASE | re.DOTALL)

    # Extract meaningful alt/title attributes (Korean marathon sites often use banner images)
    alts = " ".join(re.findall(r'(?:alt|title)=["\']([^"\']{2,100})["\']', no_script, re.IGNORECASE))
    visible_text = re.sub(r"<[^>]+>", " ", no_script)
    visible_text = re.sub(r"&nbsp;|&amp;|&lt;|&gt;", " ", visible_text)
    visible_text = re.sub(r"\s+", " ", visible_text).strip()
    combined = f"{visible_text} {alts}".strip()

    # 4. Check definitive full early sellout in visible text / banner alt BEFORE spa_shell check
    #    (organizers sometimes replace the whole page with a short "조기마감되었습니다" notice!)
    for m in _DEFINITIVE_CLOSED_RE.finditer(combined):
        matched_str = m.group(0).strip()
        window = combined[max(0, m.start() - 28) : min(len(combined), m.end() + 28)].strip()
        if _FALSE_POSITIVE_CONTEXT_RE.search(window):
            continue
        # If preceded directly by a single distance (e.g. "풀코스 조기마감 완료"), let partial_closed handle it
        prefix = combined[max(0, m.start() - 16) : m.start()]
        if "전" not in matched_str and _SINGLE_DISTANCE_PREFIX_RE.search(prefix):
            continue
        return ("early_closed", matched_str[:70])

    # 5. Check partial sellout (specific distance closed)
    for m in _PARTIAL_CLOSED_RE.finditer(combined):
        window = combined[max(0, m.start() - 18) : min(len(combined), m.end() + 22)].strip()
        if _FALSE_POSITIVE_CONTEXT_RE.search(window):
            continue
        return ("partial_closed", m.group(1).strip()[:60])

    # 6. Detect client-rendered SPA shell (cannot reliably verify open status without executing JS)
    if len(visible_text) < 90 or (len(visible_text) < 600 and _SPA_LOADING_RE.search(visible_text)):
        return ("spa_shell", "공식 사이트가 동적 페이지(SPA)여서 조기마감 여부 직접 확인 필요")

    return ("verified_open", None)


def check_single_race_early_close(race: dict[str, Any], timeout: int = 6) -> dict[str, Any]:
    """Check one open race's official homepage (+ 1-hop apply page) for early sellout."""
    now_iso = datetime.now(KST).isoformat(timespec="seconds")
    url = (race.get("official_url") or "").strip()

    if not url:
        return {
            "reg_availability": "check_official",
            "reg_availability_note": "공식 홈페이지 링크 없음 · 접수처에서 마감 여부 직접 확인 필요",
            "reg_checked_at": now_iso,
        }

    parsed = urllib.parse.urlsplit(url)
    host = parsed.netloc.lower()
    if host in _GENERIC_ROOT_HOSTS and parsed.path.strip("/") in ("", "races", "schedule/list.php"):
        return {
            "reg_availability": "check_official",
            "reg_availability_note": "통합 포털 링크 · 공식 홈페이지에서 조기마감 여부 직접 확인 권장",
            "reg_checked_at": now_iso,
        }

    try:
        html, final_url = _fetch_html_with_fallback(url, timeout=timeout)
    except Exception:
        return {
            "reg_availability": "check_official",
            "reg_availability_note": "공식 사이트 응답 지연/차단 · 접속해 조기마감 여부 직접 확인 권장",
            "reg_checked_at": now_iso,
        }

    verdict, snippet = analyze_registration_html(html)

    # Follow 1-hop direct "참가신청" link on the same host if landing page looks open
    if verdict == "verified_open":
        am = _APPLY_LINK_RE.search(html)
        if am:
            sub_url = urllib.parse.urljoin(final_url, am.group(1))
            if (
                sub_url != final_url
                and urllib.parse.urlsplit(sub_url).netloc == urllib.parse.urlsplit(final_url).netloc
            ):
                try:
                    sub_html, _ = _fetch_html_with_fallback(sub_url, timeout=timeout)
                    sub_verdict, sub_snippet = analyze_registration_html(sub_html)
                    if sub_verdict in ("early_closed", "partial_closed"):
                        verdict, snippet = sub_verdict, sub_snippet
                except Exception:
                    pass

    if verdict == "early_closed":
        return {
            "early_closed_detected": True,
            "reg_availability": "early_closed",
            "reg_availability_note": (
                f"접수 기간 중 조기 마감 확인 (공식 페이지: '{snippet}')"
                if snippet
                else "접수 기간 중 조기 마감 확인 (공식 홈페이지)"
            ),
            "reg_checked_at": now_iso,
        }
    if verdict == "partial_closed":
        return {
            "reg_availability": "partial_closed",
            "reg_availability_note": f"일부 종목 조기마감 감지 ({snippet}) · 잔여 종목 확인 필요",
            "reg_checked_at": now_iso,
        }
    if verdict == "spa_shell":
        return {
            "reg_availability": "check_official",
            "reg_availability_note": snippet or "공식 사이트 자동 확인 불가 · 조기마감 여부 직접 확인 권장",
            "reg_checked_at": now_iso,
        }
    return {
        "reg_availability": "verified_open",
        "reg_availability_note": "공식 페이지 자동 점검 완료 · 조기마감 공지 없음",
        "reg_checked_at": now_iso,
    }


def verify_open_races_early_close(
    races: list[dict[str, Any]], max_workers: int = 12, timeout: int = 6
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Run live early-sellout verification across all currently open confirmed races."""
    open_indices = [
        idx
        for idx, r in enumerate(races)
        if not r.get("is_predicted") and r.get("status") == "open"
    ]
    stats = {
        "checked": len(open_indices),
        "verified_open": 0,
        "early_closed": 0,
        "partial_closed": 0,
        "check_official": 0,
    }
    if not open_indices:
        return races, stats

    targets = [races[i] for i in open_indices]
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        results = list(pool.map(lambda r: check_single_race_early_close(r, timeout=timeout), targets))

    for idx, res in zip(open_indices, results):
        race = races[idx]
        avail = res["reg_availability"]
        race["reg_availability"] = avail
        race["reg_availability_note"] = res.get("reg_availability_note")
        race["reg_checked_at"] = res.get("reg_checked_at")

        if res.get("early_closed_detected"):
            race["force_closed"] = True
            race["confirmed_open"] = False
            race["status"] = "closed"
            stats["early_closed"] += 1
        elif avail in stats:
            stats[avail] += 1

    return races, stats
