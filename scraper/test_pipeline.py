"""Unit tests for deduplication, 6-stage lifecycle prediction, GPX compression, and rollback guard."""

from __future__ import annotations

import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

SCRAPER_DIR = Path(__file__).resolve().parent
if str(SCRAPER_DIR) not in sys.path:
    sys.path.insert(0, str(SCRAPER_DIR))

from dedup import deduplicate_races, normalize_name
from gpx_compress import compress_points_to_course, parse_gpx_xml
from predict import apply_lifecycle_and_predictions, compute_status
from validate import validate_and_guard

KST = timezone(timedelta(hours=9))


class PipelineTests(unittest.TestCase):
    def test_dedup_merges_same_race_with_different_titles(self) -> None:
        r1 = {
            "id": "a",
            "series_id": "seoul-marathon",
            "name": "2027 서울마라톤 겸 동아마라톤",
            "category": "road",
            "status": "open",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-03-21",
            "location": {"region": "서울", "city": "종로구", "venue": "광화문", "lat": 37.5759, "lng": 126.9769},
            "distances": [{"label": "풀코스", "km": 42.195}],
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["official"],
            "certifications": ["KAAF 공인"],
            "last_verified_at": "2026-12-10T04:00:00+09:00",
        }
        r2 = {
            "id": "b",
            "series_id": "mo-seoul",
            "name": "제97회 서울국제마라톤대회",
            "category": "road",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": False,
            "event_date": "2027-03-21",
            "location": {"region": "서울", "city": "중구", "venue": "시청", "lat": 37.5665, "lng": 126.9780},
            "distances": [{"label": "풀코스", "km": 42.195}, {"label": "10K", "km": 10.0}],
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["marathon_online"],
            "certifications": [],
            "last_verified_at": "2026-12-10T04:05:00+09:00",
        }
        merged = deduplicate_races([r1, r2])
        self.assertEqual(len(merged), 1)
        self.assertIn("marathon_online", merged[0]["sources"])
        self.assertIn("official", merged[0]["sources"])
        self.assertTrue(merged[0]["has_gpx"])
        self.assertEqual(len(merged[0]["distances"]), 2)
        self.assertEqual(normalize_name("제97회 2027 서울국제마라톤대회"), "서울")

    def test_predicted_next_year_generation_and_expiry(self) -> None:
        now = datetime(2026, 12, 10, 9, 0, tzinfo=KST)
        finished_race = {
            "id": "chuncheon-2026",
            "series_id": "chuncheon",
            "name": "2026 춘천마라톤",
            "category": "road",
            "status": "finished",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2026-10-25",
            "reg_start": "2026-07-15T10:00:00+09:00",
            "location": {"region": "강원", "city": "춘천시", "venue": "공지천", "lat": 37.8755, "lng": 127.7165},
            "distances": [{"label": "풀코스", "km": 42.195}],
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["official"],
        }
        res = apply_lifecycle_and_predictions([finished_race], now=now)
        predicted = [r for r in res if r["status"] == "predicted"]
        self.assertEqual(len(predicted), 1)
        self.assertEqual(predicted[0]["id"], "chuncheon-2027")
        self.assertEqual(predicted[0]["gpx_basis"], "prev_year")
        self.assertEqual(predicted[0]["prev_year_ref"]["reg_start"], "2026-07-15")

        # Expired predicted race (within 30 days without confirmation) should be hidden
        expired = dict(predicted[0], event_date="2027-01-01")
        self.assertEqual(compute_status(expired, now=now), "unconfirmed_expired")

    def test_gpx_parse_and_compress(self) -> None:
        sample_gpx = """<?xml version="1.0"?>
        <gpx version="1.1">
          <trk><trkseg>
            <trkpt lat="33.2461" lon="126.5093"><ele>60</ele></trkpt>
            <trkpt lat="33.2500" lon="126.5100"><ele>120</ele></trkpt>
            <trkpt lat="33.2600" lon="126.5120"><ele>250</ele></trkpt>
          </trkseg></trk>
        </gpx>"""
        pts = parse_gpx_xml(sample_gpx)
        self.assertEqual(len(pts), 3)
        course = compress_points_to_course("test-course", pts)
        self.assertGreater(course["total_km"], 1.0)
        self.assertEqual(course["elevation_gain_m"], 190)

    def test_rollback_guard_protects_against_wipeout(self) -> None:
        prev = [{"id": f"r{i}"} for i in range(10)]
        valid_one = {
            "id": "r0",
            "series_id": "s0",
            "name": "테스트",
            "category": "road",
            "status": "open",
            "event_date": "2027-03-01",
            "location": {"region": "서울", "city": "중구", "venue": "시청", "lat": 37.56, "lng": 126.97},
            "distances": [{"label": "10K", "km": 10}],
        }
        kept, report = validate_and_guard([valid_one], prev, max_drop_ratio=0.20)
        self.assertTrue(report["rollback_triggered"])
        self.assertEqual(len(kept), 10)

    def test_community_submission_override_and_trail_parser(self) -> None:
        import json
        import tempfile
        from sources.community_submissions import load_community_submissions
        from sources.trailrunners_kr import _parse_trail_distances

        dists = _parse_trail_distances("100마일 · 50K · 20km")
        self.assertEqual([d["km"] for d in dists], [160.0, 50.0, 20.0])

        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "approved.json"
            p.write_text(
                json.dumps({"submissions": [{"type": "soldout", "race_id": "seoul-marathon-2027"}]}),
                encoding="utf-8",
            )
            added, soldouts, _ = load_community_submissions(p)
            self.assertEqual(len(added), 0)
            self.assertIn("seoul-marathon-2027", soldouts)

    def test_early_close_analyzer_precision_and_recall(self) -> None:
        from early_close_checker import analyze_registration_html

        # 1. False positives that MUST remain verified_open (conditional warnings, deadline labels, non-runner roles, JS i18n)
        fp_html = """<html><body>
        <main>
          <h1>2027 테스트 마라톤 대회 공식 안내</h1>
          <p>접수기간: 2026.11.01 ~ 2027.01.20 (선착순 조기 마감 될 수 있습니다)</p>
          <p>접수마감 2027.01.20(수) 24:00 · 페이스메이커 모집마감 · 이의신청 마감</p>
          <p>대회장소: 서울 광화문광장 출발 · 종목: 풀코스, 하프, 10K, 5K · 참가비 안내 및 코스 안내</p>
        </main>
        <script>
          function validate() { alert('필수항목을 체크완료.'); }
          var LOCALIZE = { soldout: "SOLDOUT" };
        </script>
        </body></html>"""
        verdict, _ = analyze_registration_html(fp_html)
        self.assertEqual(verdict, "verified_open")

        # 2. True positive: definitive full early sellout text
        sold_html = """<html><body>
        <main>
          <h1>2027 인기 마라톤 대회</h1>
          <p>참가자 여러분의 성원에 감사드립니다. 전 종목 조기마감 되었습니다. 접수 기간은 남아있으나 정원 초과로 접수가 마감되었습니다.</p>
        </main>
        </body></html>"""
        verdict, snippet = analyze_registration_html(sold_html)
        self.assertEqual(verdict, "early_closed")
        self.assertIsNotNone(snippet)

        # 3. True positive: JS alert() on apply button click
        alert_html = """<html><body>
        <div>2027 인기 마라톤 대회 안내 페이지입니다. 코스, 일정, 기념품, 참가요강을 확인하세요.</div>
        <a href="javascript:alert('선착순 정원 초과로 접수가 마감되었습니다.');">참가신청</a>
        </body></html>"""
        verdict, _ = analyze_registration_html(alert_html)
        self.assertEqual(verdict, "early_closed")

        # 4. True positive: partial sellout (one distance sold out)
        partial_html = """<html><body>
        <main>
          <h1>2027 한강 마라톤</h1>
          <p>대회일시: 2027년 3월 14일 · 장소: 여의도 한강공원 · 참가신청 안내 및 유의사항입니다.</p>
          <p>안내: 풀코스 조기마감 완료! 10km 및 5km 종목은 정상 접수 중입니다.</p>
        </main>
        </body></html>"""
        verdict, snippet = analyze_registration_html(partial_html)
        self.assertEqual(verdict, "partial_closed")
        self.assertIn("풀코스", snippet or "")

        # 5. Client-rendered SPA shell -> spa_shell (do not pretend verified_open!)
        spa_html = """<html><body><div>전국마라톤협회 대회 페이지 로딩 중 열심히 달리는 중...</div></body></html>"""
        verdict, _ = analyze_registration_html(spa_html)
        self.assertEqual(verdict, "spa_shell")

    def test_dedup_force_closed_always_overrides_open(self) -> None:
        seed_open = {
            "id": "daegu-marathon-2027",
            "series_id": "daegu-marathon",
            "name": "2027 대구국제마라톤대회",
            "category": "road",
            "status": "open",
            "confirmed_open": True,
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-02-28",
            "location": {"region": "대구", "city": "수성구", "venue": "대구스타디움", "lat": 35.8297, "lng": 128.6902},
            "distances": [{"label": "풀코스", "km": 42.195}],
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "certifications": ["WA Gold Label"],
            "last_verified_at": "2026-12-10T04:00:00+09:00",
        }
        live_closed = {
            "id": "mo-2027-대구마라톤-2027-02-28",
            "series_id": "mo-대구마라톤",
            "name": "2027 대구마라톤",
            "category": "road",
            "status": "closed",
            "confirmed_open": False,
            "force_closed": True,
            "reg_availability": "early_closed",
            "reg_availability_note": "접수 기간 중 조기 마감 확인",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-02-28",
            "location": {"region": "대구", "city": "중구", "venue": "대구시청", "lat": 35.8714, "lng": 128.6014},
            "distances": [{"label": "풀코스", "km": 42.195}],
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["marathon_online"],
            "certifications": [],
            "last_verified_at": "2026-12-10T04:05:00+09:00",
        }
        merged = deduplicate_races([seed_open, live_closed])
        self.assertEqual(len(merged), 1)
        self.assertTrue(merged[0]["force_closed"])
        self.assertFalse(merged[0]["confirmed_open"])
        self.assertEqual(merged[0]["reg_availability"], "early_closed")


if __name__ == "__main__":
    unittest.main()
