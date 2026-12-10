"""Layer-3 community submission loader (new races & early sold-out status overrides)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


def load_community_submissions(
    submissions_file: Path,
) -> tuple[list[dict[str, Any]], set[str], str]:
    """Return (new_race_records, force_closed_race_ids, status_message)."""
    if not submissions_file.exists():
        return [], set(), "ok (0 submissions)"

    try:
        data = json.loads(submissions_file.read_text(encoding="utf-8"))
    except Exception as exc:
        return [], set(), f"parse error ({type(exc).__name__}: {exc})"

    new_races: list[dict[str, Any]] = []
    force_closed_ids: set[str] = set()

    for entry in data.get("submissions", []):
        kind = entry.get("type")
        if kind == "soldout" and entry.get("race_id"):
            force_closed_ids.add(str(entry["race_id"]))
        elif kind == "new" and isinstance(entry.get("record"), dict):
            rec = dict(entry["record"])
            rec["sources"] = sorted(set(rec.get("sources", []) + ["community"]))
            new_races.append(rec)

    return (
        new_races,
        force_closed_ids,
        f"ok ({len(new_races)} added, {len(force_closed_ids)} soldout overrides)",
    )
