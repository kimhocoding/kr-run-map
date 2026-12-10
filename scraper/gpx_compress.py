"""GPX parser and Douglas-Peucker polyline compressor for lightweight course JSON."""

from __future__ import annotations

import math
import xml.etree.ElementTree as ET
from typing import Any

from dedup import haversine_km


def _perp_distance_m(
    pt: tuple[float, float, float],
    start: tuple[float, float, float],
    end: tuple[float, float, float],
) -> float:
    """Approximate perpendicular distance in meters using local equirectangular projection."""
    lat_rad = math.radians((start[0] + end[0]) / 2.0)
    mx = 111320.0 * math.cos(lat_rad)
    my = 110540.0

    x0, y0 = pt[1] * mx, pt[0] * my
    x1, y1 = start[1] * mx, start[0] * my
    x2, y2 = end[1] * mx, end[0] * my

    dx, dy = x2 - x1, y2 - y1
    denom = math.hypot(dx, dy)
    if denom < 1e-6:
        return math.hypot(x0 - x1, y0 - y1)
    return abs(dy * x0 - dx * y0 + x2 * y1 - y2 * x1) / denom


def douglas_peucker(
    points: list[tuple[float, float, float]], epsilon_m: float = 15.0
) -> list[tuple[float, float, float]]:
    """Simplify (lat, lng, ele) points while keeping shape within epsilon_m."""
    if len(points) <= 2:
        return points

    max_dist = 0.0
    max_idx = 0
    start, end = points[0], points[-1]

    for i in range(1, len(points) - 1):
        d = _perp_distance_m(points[i], start, end)
        if d > max_dist:
            max_dist = d
            max_idx = i

    if max_dist > epsilon_m:
        left = douglas_peucker(points[: max_idx + 1], epsilon_m)
        right = douglas_peucker(points[max_idx:], epsilon_m)
        return left[:-1] + right
    return [start, end]


def compress_points_to_course(
    course_id: str,
    raw_points: list[tuple[float, float, float]],
    checkpoints: list[dict[str, Any]] | None = None,
    basis: str = "current_year",
    epsilon_m: float = 12.0,
) -> dict[str, Any]:
    """Convert raw (lat, lng, ele_m) points to lightweight course JSON."""
    simplified = douglas_peucker(raw_points, epsilon_m=epsilon_m)

    cum_km = 0.0
    gain = 0.0
    loss = 0.0
    max_ele = simplified[0][2] if simplified else 0.0
    min_ele = simplified[0][2] if simplified else 0.0
    output_pts: list[list[float]] = []

    for i, (lat, lng, ele) in enumerate(simplified):
        if i > 0:
            prev_lat, prev_lng, prev_ele = simplified[i - 1]
            cum_km += haversine_km(prev_lat, prev_lng, lat, lng)
            diff_ele = ele - prev_ele
            if diff_ele > 0:
                gain += diff_ele
            else:
                loss += abs(diff_ele)
        max_ele = max(max_ele, ele)
        min_ele = min(min_ele, ele)
        output_pts.append([round(lat, 5), round(lng, 5), round(ele, 1), round(cum_km, 2)])

    return {
        "course_id": course_id,
        "basis": basis,
        "total_km": round(cum_km, 2),
        "elevation_gain_m": int(round(gain)),
        "elevation_loss_m": int(round(loss)),
        "max_elevation_m": int(round(max_ele)),
        "min_elevation_m": int(round(min_ele)),
        "points": output_pts,
        "checkpoints": checkpoints or [],
    }


def parse_gpx_xml(gpx_xml: str) -> list[tuple[float, float, float]]:
    """Parse standard GPX XML into [(lat, lng, ele_m), ...] without external deps."""
    root = ET.fromstring(gpx_xml)
    pts: list[tuple[float, float, float]] = []
    for elem in root.iter():
        if elem.tag.endswith("trkpt") or elem.tag.endswith("rtept"):
            lat = float(elem.attrib["lat"])
            lng = float(elem.attrib["lon"])
            ele = 0.0
            for child in elem:
                if child.tag.endswith("ele") and child.text:
                    ele = float(child.text.strip())
                    break
            pts.append((lat, lng, ele))
    return pts
