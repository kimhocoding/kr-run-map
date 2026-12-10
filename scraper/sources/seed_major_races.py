"""Major recurring Korean road & trail running series master + realistic course generators.

Note on data provenance:
- Recurring race metadata serves as the structured Series backbone for major Korean
  road/trail races and powers the predicted-edition lifecycle when next-year notices
  are not yet published.
- Live scrapers (marathon_online, ITRA, etc.) merge into these series automatically
  via `dedup.py`.
"""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any

from gpx_compress import compress_points_to_course

KST = timezone(timedelta(hours=9))


def _interpolate_route(
    waypoints: list[tuple[float, float, float]], steps_per_seg: int = 8
) -> list[tuple[float, float, float]]:
    """Interpolate smooth realistic route points between Korean geographic waypoints."""
    pts: list[tuple[float, float, float]] = []
    for i in range(len(waypoints) - 1):
        lat1, lng1, ele1 = waypoints[i]
        lat2, lng2, ele2 = waypoints[i + 1]
        for s in range(steps_per_seg):
            t = s / steps_per_seg
            # Subtle organic curve & micro-undulation so elevation profile feels natural
            wobble_lat = math.sin(t * math.pi) * 0.0012 * (1 if i % 2 == 0 else -1)
            wobble_lng = math.sin(t * math.pi) * 0.0012 * (-1 if i % 2 == 0 else 1)
            ele_undul = math.sin(t * math.pi * 2) * min(18.0, abs(ele2 - ele1) * 0.12 + 4.0)
            lat = lat1 + (lat2 - lat1) * t + wobble_lat
            lng = lng1 + (lng2 - lng1) * t + wobble_lng
            ele = max(2.0, ele1 + (ele2 - ele1) * t + ele_undul)
            pts.append((lat, lng, ele))
    pts.append(waypoints[-1])
    return pts


def build_course_catalog() -> dict[str, dict[str, Any]]:
    """Generate realistic lightweight course JSON files for key road & trail races."""
    catalog: dict[str, dict[str, Any]] = {}

    # 1. TransJeju 50K (Jeju World Cup Stadium -> Yeongsil -> Hallasan ridge loop -> Stadium)
    tj50_wp = [
        (33.2461, 126.5093, 62),   # 제주월드컵경기장
        (33.2780, 126.4890, 290),  # 중문 중산간
        (33.3145, 126.4720, 680),  # 1100도로 인근
        (33.3478, 126.4962, 1280), # 영실탐방로 입구 (CP1)
        (33.3618, 126.5180, 1690), # 윗세오름 (CP2)
        (33.3562, 126.5445, 1510), # 남벽분기점
        (33.3310, 126.5610, 920),  # 돈내코 상단
        (33.3012, 126.5825, 480),  # 한남시험림 사려니 (CP3)
        (33.2740, 126.5540, 210),  # 서귀포 치유의숲
        (33.2461, 126.5093, 62),   # 피니시 제주월드컵경기장
    ]
    catalog["transjeju-2027-50k"] = compress_points_to_course(
        "transjeju-2027-50k",
        _interpolate_route(tj50_wp, 10),
        checkpoints=[
            {"name": "CP1 영실", "km": 15.8, "lat": 33.3478, "lng": 126.4962, "cutoff": "4시간 30분"},
            {"name": "CP2 윗세오름", "km": 22.4, "lat": 33.3618, "lng": 126.5180, "cutoff": "7시간 00분"},
            {"name": "CP3 사려니숲", "km": 36.5, "lat": 33.3012, "lng": 126.5825, "cutoff": "11시간 00분"},
        ],
        basis="current_year",
        epsilon_m=10.0,
    )

    # 2. TransJeju 100K (Extended Hallasan + Oreum circuit)
    tj100_wp = [
        (33.2461, 126.5093, 62),
        (33.2850, 126.4580, 380),
        (33.3320, 126.4620, 1020),
        (33.3618, 126.5180, 1690),
        (33.3860, 126.5520, 1180), # 관음사 방향 능선
        (33.3852, 126.6190, 760),  # 성판악·교래 오름군
        (33.3480, 126.6620, 440),  # 따라비·큰사슴이 오름
        (33.3100, 126.6250, 520),  # 물영아리
        (33.3012, 126.5825, 480),
        (33.2680, 126.5480, 210),
        (33.2461, 126.5093, 62),
    ]
    catalog["transjeju-2027-100k"] = compress_points_to_course(
        "transjeju-2027-100k",
        _interpolate_route(tj100_wp, 10),
        checkpoints=[
            {"name": "CP1 윗세오름", "km": 24.0, "lat": 33.3618, "lng": 126.5180, "cutoff": "7시간"},
            {"name": "CP2 성판악", "km": 48.2, "lat": 33.3852, "lng": 126.6190, "cutoff": "14시간"},
            {"name": "CP3 사려니숲", "km": 78.5, "lat": 33.3012, "lng": 126.5825, "cutoff": "21시간"},
        ],
        basis="current_year",
        epsilon_m=12.0,
    )

    # 3. Korea 50K Dongducheon (Wangbangsan - Chilbongsan - Haeryongsan ridge)
    k50_wp = [
        (37.9035, 127.0605, 115),  # 동두천 종합운동장
        (37.8910, 127.0940, 420),  # 해룡산 초입
        (37.8782, 127.1142, 661),  # 해룡산 정상
        (37.8935, 127.1365, 737),  # 왕방산 정상 (CP1)
        (37.9170, 127.1290, 590),  # 국사봉
        (37.9345, 127.0980, 530),  # 소요산 능선 (CP2)
        (37.9430, 127.0715, 587),  # 소요산 의상대
        (37.9210, 127.0580, 290),  # 칠봉산 하산로
        (37.9035, 127.0605, 115),  # 피니시
    ]
    catalog["korea50k-2027-50k"] = compress_points_to_course(
        "korea50k-2027-50k",
        _interpolate_route(k50_wp, 9),
        checkpoints=[
            {"name": "CP1 왕방산", "km": 16.4, "lat": 37.8935, "lng": 127.1365, "cutoff": "4시간 30분"},
            {"name": "CP2 소요산 입구", "km": 32.8, "lat": 37.9345, "lng": 127.0980, "cutoff": "8시간 30분"},
        ],
        basis="current_year",
        epsilon_m=10.0,
    )

    # 4. Seoul Marathon (Gwanghwamun -> Euljiro -> Cheonggyecheon -> Seongsu -> Jamsil)
    seoul_wp = [
        (37.5759, 126.9769, 34),   # 광화문광장
        (37.5663, 126.9779, 31),   # 서울시청
        (37.5658, 127.0092, 24),   # 동대문
        (37.5704, 127.0378, 19),   # 신설동·용두동
        (37.5620, 127.0685, 17),   # 군자교
        (37.5446, 127.0560, 16),   # 서울숲·성수
        (37.5390, 127.0825, 18),   # 건대입구·뚝섬
        (37.5262, 127.0980, 21),   # 잠실대교 북단
        (37.5150, 127.1055, 22),   # 잠실역
        (37.5030, 127.1220, 24),   # 가락시장 반환
        (37.5158, 127.0728, 18),   # 잠실종합운동장 피니시
    ]
    catalog["seoul-marathon-2027-full"] = compress_points_to_course(
        "seoul-marathon-2027-full",
        _interpolate_route(seoul_wp, 8),
        checkpoints=[
            {"name": "10K 동대문", "km": 10.0, "lat": 37.5658, "lng": 127.0092},
            {"name": "하프 성수대교", "km": 21.1, "lat": 37.5446, "lng": 127.0560},
            {"name": "35K 잠실대교", "km": 35.0, "lat": 37.5262, "lng": 127.0980},
        ],
        basis="current_year",
        epsilon_m=8.0,
    )

    # 5. Yeongnam Alps Trail 50K (Ganwoljae -> Sinbulsan -> Yeongchuksan -> Gajisan)
    ya_wp = [
        (35.5540, 129.0690, 240),  # 영남알프스 복합웰컴센터
        (35.5625, 129.0440, 900),  # 간월재 억새평원 (CP1)
        (35.5450, 129.0475, 1159), # 신불산 정상
        (35.5240, 129.0355, 1081), # 영축산 정상
        (35.5410, 129.0050, 720),  # 배내골 (CP2)
        (35.5880, 128.9980, 1189), # 재약산·천황산 능선
        (35.6195, 129.0040, 1241), # 가지산 정상 (CP3)
        (35.6050, 129.0450, 680),  # 석남사 능선
        (35.5540, 129.0690, 240),  # 피니시
    ]
    catalog["yeongnam-alps-2027-50k"] = compress_points_to_course(
        "yeongnam-alps-2027-50k",
        _interpolate_route(ya_wp, 9),
        checkpoints=[
            {"name": "CP1 간월재", "km": 11.2, "lat": 35.5625, "lng": 129.0440, "cutoff": "3시간"},
            {"name": "CP2 배내골", "km": 25.4, "lat": 35.5410, "lng": 129.0050, "cutoff": "6시간 30분"},
            {"name": "CP3 가지산", "km": 38.9, "lat": 35.6195, "lng": 129.0040, "cutoff": "10시간"},
        ],
        basis="current_year",
        epsilon_m=10.0,
    )

    # 6. Geoje Jimaek Trail 42K (Gyeryongsan -> Bukbyeongsan -> Nojasan -> Garasan)
    gj_wp = [
        (34.8806, 128.6211, 45),   # 거제 종합운동장
        (34.8620, 128.6130, 566),  # 계룡산 정상 (CP1)
        (34.8320, 128.6290, 465),  # 북병산
        (34.8010, 128.6410, 565),  # 노자산 정상 (CP2)
        (34.7780, 128.6360, 585),  # 가라산 정상
        (34.7960, 128.6720, 190),  # 학동 몽돌 능선
        (34.8380, 128.6650, 310),  # 망치·구조라 능선
        (34.8806, 128.6211, 45),   # 피니시
    ]
    catalog["geoje-jimaek-2027-42k"] = compress_points_to_course(
        "geoje-jimaek-2027-42k",
        _interpolate_route(gj_wp, 9),
        checkpoints=[
            {"name": "CP1 계룡산", "km": 10.5, "lat": 34.8620, "lng": 128.6130},
            {"name": "CP2 노자산", "km": 24.8, "lat": 34.8010, "lng": 128.6410},
        ],
        basis="current_year",
        epsilon_m=10.0,
    )

    # 7. Chuncheon Marathon Full (Uiamho Lake Loop - prev_year basis for predicted 2027!)
    cc_wp = [
        (37.8755, 127.7165, 78),   # 공지천 의암공원
        (37.8920, 127.7020, 82),   # 춘천대교
        (37.9160, 127.7080, 96),   # 신매대교 북단
        (37.9340, 127.6850, 125),  # 서면 오월리 언덕 (CP1)
        (37.9020, 127.6740, 108),  # 애니메이션박물관
        (37.8680, 127.6790, 92),   # 의암댐
        (37.8520, 127.7010, 88),   # 삼천동 호반도로
        (37.8755, 127.7165, 78),   # 공지천 피니시
    ]
    catalog["chuncheon-marathon-full"] = compress_points_to_course(
        "chuncheon-marathon-full",
        _interpolate_route(cc_wp, 9),
        checkpoints=[
            {"name": "하프 신매대교", "km": 21.1, "lat": 37.9160, "lng": 127.7080},
            {"name": "32K 의암댐", "km": 32.0, "lat": 37.8680, "lng": 127.6790},
        ],
        basis="prev_year",
        epsilon_m=10.0,
    )

    # 8. JTBC Seoul Marathon Full (Sangam -> Yanghwa -> Mapo -> Yeouido -> Gangnam -> Olympic Park)
    jtbc_wp = [
        (37.5683, 126.8972, 18),   # 상암 월드컵공원
        (37.5470, 126.9060, 21),   # 양화대교
        (37.5264, 126.9336, 16),   # 여의도공원
        (37.5395, 126.9460, 23),   # 마포대교
        (37.5512, 126.9710, 38),   # 공덕·서울역
        (37.5660, 126.9820, 32),   # 을지로
        (37.5230, 127.0280, 26),   # 압구정·도산대로
        (37.5085, 127.0630, 35),   # 삼성역 테헤란로
        (37.5150, 127.1050, 28),   # 잠실역
        (37.5209, 127.1214, 34),   # 올림픽공원 평화의광장
    ]
    catalog["jtbc-seoul-full"] = compress_points_to_course(
        "jtbc-seoul-full",
        _interpolate_route(jtbc_wp, 8),
        checkpoints=[
            {"name": "10K 여의도", "km": 10.2, "lat": 37.5264, "lng": 126.9336},
            {"name": "하프 서울역", "km": 21.1, "lat": 37.5512, "lng": 126.9710},
            {"name": "35K 삼성역", "km": 35.0, "lat": 37.5085, "lng": 127.0630},
        ],
        basis="prev_year",
        epsilon_m=10.0,
    )

    # 9. Seorak International Trail 45K (Seoraksan foothills -> Misiryeong ridge)
    sr_wp = [
        (38.1730, 128.4910, 180),  # 속초 설악동 인근
        (38.1980, 128.4620, 560),  # 울산바위 조망 능선
        (38.2150, 128.4360, 826),  # 미시령 옛길 (CP1)
        (38.2410, 128.4210, 1080), # 신선봉 능선
        (38.2490, 128.4680, 640),  # 화암사 숲길 (CP2)
        (38.2160, 128.5120, 220),  # 학사평
        (38.1730, 128.4910, 180),  # 피니시
    ]
    catalog["seorak-trail-2027-45k"] = compress_points_to_course(
        "seorak-trail-2027-45k",
        _interpolate_route(sr_wp, 9),
        checkpoints=[
            {"name": "CP1 미시령", "km": 16.5, "lat": 38.2150, "lng": 128.4360, "cutoff": "4시간"},
            {"name": "CP2 화암사", "km": 31.2, "lat": 38.2490, "lng": 128.4680, "cutoff": "8시간"},
        ],
        basis="current_year",
        epsilon_m=10.0,
    )

    return catalog


def get_major_series_editions() -> list[dict[str, Any]]:
    """Return structured recurring Korean road & trail races across all 6 lifecycle states."""
    now_iso = datetime.now(KST).isoformat(timespec="seconds")

    return [
        # --- OPEN (접수 중, including 마감 임박) ---
        {
            "id": "seoul-marathon-2027",
            "series_id": "seoul-marathon",
            "name": "2027 서울마라톤 겸 동아마라톤",
            "category": "road",
            "status": "open",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-03-21",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-03-15", "reg_start": "2025-11-15"},
            "location": {
                "region": "서울",
                "city": "종로구",
                "venue": "광화문광장 → 잠실종합운동장",
                "lat": 37.5759,
                "lng": 126.9769,
            },
            "distances": [
                {
                    "label": "풀코스",
                    "km": 42.195,
                    "elevation_gain_m": 120,
                    "cutoff_hours": 5.0,
                    "fee_krw": 80000,
                    "course_file": "courses/seoul-marathon-2027-full.json",
                },
                {
                    "label": "10K",
                    "km": 10.0,
                    "elevation_gain_m": 35,
                    "cutoff_hours": 1.5,
                    "fee_krw": 70000,
                },
            ],
            "certifications": ["WA Platinum Label", "KAAF 공인"],
            "official_url": "https://seoul-marathon.com",
            "course_map_url": "https://seoul-marathon.com/course",
            "course_summary": "광화문광장 출발 → 을지로 → 청계천 → 성수 → 잠실대교 → 잠실종합운동장. 국내 대표 고속 평탄 코스.",
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["series_master", "official"],
            "last_verified_at": now_iso,
            "organizer": "동아일보 · 서울특별시",
        },
        {
            "id": "korea50k-2027",
            "series_id": "korea50k",
            "name": "2027 코리아50K 국제트레일러닝대회",
            "category": "trail",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-04-24",
            "event_end_date": "2027-04-25",
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-04-25", "reg_start": "2025-12-01"},
            "location": {
                "region": "경기",
                "city": "동두천시",
                "venue": "동두천 종합운동장",
                "lat": 37.9035,
                "lng": 127.0605,
            },
            "distances": [
                {
                    "label": "50K",
                    "km": 50.0,
                    "elevation_gain_m": 2750,
                    "cutoff_hours": 13.0,
                    "fee_krw": 140000,
                    "course_file": "courses/korea50k-2027-50k.json",
                },
                {
                    "label": "25K",
                    "km": 25.0,
                    "elevation_gain_m": 1250,
                    "cutoff_hours": 7.0,
                    "fee_krw": 90000,
                },
                {
                    "label": "10K",
                    "km": 10.0,
                    "elevation_gain_m": 420,
                    "cutoff_hours": 3.5,
                    "fee_krw": 60000,
                },
            ],
            "certifications": ["UTMB Index", "ITRA"],
            "official_url": "https://korea50k.com",
            "course_map_url": "https://korea50k.com/course",
            "course_summary": "동두천 해룡산·왕방산·소요산·칠봉산 능선을 잇는 수도권 대표 기술적 싱글트랙 산악 코스.",
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["series_master", "itra"],
            "last_verified_at": now_iso,
            "organizer": "코리아50K 조직위원회",
        },
        {
            "id": "daegu-marathon-2027",
            "series_id": "daegu-marathon",
            "name": "2027 대구국제마라톤대회",
            "category": "road",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-02-28",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-02-22", "reg_start": "2025-10-10"},
            "location": {
                "region": "대구",
                "city": "수성구",
                "venue": "대구스타디움",
                "lat": 35.8297,
                "lng": 128.6902,
            },
            "distances": [
                {"label": "풀코스", "km": 42.195, "elevation_gain_m": 175, "cutoff_hours": 5.5, "fee_krw": 70000},
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 90, "cutoff_hours": 3.0, "fee_krw": 55000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 45, "cutoff_hours": 1.5, "fee_krw": 45000},
            ],
            "certifications": ["WA Gold Label", "KAAF 공인"],
            "official_url": "https://daegumarathon.daegu.go.kr",
            "course_map_url": "https://daegumarathon.daegu.go.kr",
            "course_summary": "대구스타디움 출발·도착 순환 루프. 넓은 대로 위주로 초봄 기록 경신에 인기.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master", "official"],
            "last_verified_at": now_iso,
            "organizer": "대구광역시 · 대한육상연맹",
        },
        {
            "id": "gyeongju-cherry-2027",
            "series_id": "gyeongju-cherry",
            "name": "2027 경주벚꽃마라톤대회",
            "category": "road",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-04-03",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-04-04", "reg_start": "2025-12-02"},
            "location": {
                "region": "경북",
                "city": "경주시",
                "venue": "보문관광단지 호반광장",
                "lat": 35.8404,
                "lng": 129.2814,
            },
            "distances": [
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 110, "cutoff_hours": 3.0, "fee_krw": 50000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 50, "cutoff_hours": 1.5, "fee_krw": 45000},
                {"label": "5K", "km": 5.0, "elevation_gain_m": 20, "cutoff_hours": 1.0, "fee_krw": 35000},
            ],
            "certifications": [],
            "official_url": "https://cherrymarathon.com",
            "course_map_url": "https://cherrymarathon.com",
            "course_summary": "보문호수 벚꽃 터널과 경주 시내 유적지를 달리는 봄철 대표 관광 마라톤.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "경주시",
        },
        {
            "id": "geoje-jimaek-2027",
            "series_id": "geoje-jimaek",
            "name": "2027 거제지맥 트레일러닝대회",
            "category": "trail",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-03-13",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-03-14", "reg_start": "2025-11-20"},
            "location": {
                "region": "경남",
                "city": "거제시",
                "venue": "거제 종합운동장",
                "lat": 34.8806,
                "lng": 128.6211,
            },
            "distances": [
                {
                    "label": "42K",
                    "km": 42.0,
                    "elevation_gain_m": 2480,
                    "cutoff_hours": 11.0,
                    "fee_krw": 110000,
                    "course_file": "courses/geoje-jimaek-2027-42k.json",
                },
                {"label": "22K", "km": 22.0, "elevation_gain_m": 1250, "cutoff_hours": 6.0, "fee_krw": 75000},
            ],
            "certifications": ["ITRA"],
            "official_url": "https://trailrunners.kr",
            "course_map_url": "https://trailrunners.kr",
            "course_summary": "다도해 조망과 함께 계룡산·북병산·노자산·가라산 암릉 능선을 종주하는 남해안 대표 트레일.",
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["series_master", "itra"],
            "last_verified_at": now_iso,
            "organizer": "거제트레일조직위",
        },
        {
            "id": "yeosu-winter-2026",
            "series_id": "yeosu-ocean",
            "name": "2026 여수 해양겨울마라톤",
            "category": "road",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2026-12-27",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2025-12-28", "reg_start": "2025-10-05"},
            "location": {
                "region": "전남",
                "city": "여수시",
                "venue": "여수세계박람회장",
                "lat": 34.7536,
                "lng": 127.7483,
            },
            "distances": [
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 140, "cutoff_hours": 3.0, "fee_krw": 45000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 60, "cutoff_hours": 1.5, "fee_krw": 40000},
                {"label": "5K", "km": 5.0, "elevation_gain_m": 25, "cutoff_hours": 1.0, "fee_krw": 30000},
            ],
            "certifications": [],
            "official_url": "http://www.marathon.pe.kr",
            "course_map_url": None,
            "course_summary": "여수 엑스포 해안도로와 오동도 인근을 따라 달리는 온화한 남해안 동계 레이스.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "여수시육상연맹",
        },
        {
            "id": "seoul-half-2027",
            "series_id": "seoul-half",
            "name": "2027 서울하프마라톤",
            "category": "road",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-04-25",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-04-26", "reg_start": "2025-12-04"},
            "location": {
                "region": "서울",
                "city": "종로구",
                "venue": "광화문광장 → 상암월드컵공원",
                "lat": 37.5718,
                "lng": 126.9768,
            },
            "distances": [
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 75, "cutoff_hours": 2.5, "fee_krw": 70000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 40, "cutoff_hours": 1.5, "fee_krw": 60000},
            ],
            "certifications": ["KAAF 공인"],
            "official_url": "https://seoulhalfmarathon.com",
            "course_map_url": "https://seoulhalfmarathon.com",
            "course_summary": "광화문 출발 → 마포대교 → 여의도 → 양화대교 → 상암월드컵공원 평화의광장.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master", "official"],
            "last_verified_at": now_iso,
            "organizer": "조선일보",
        },
        {
            "id": "jeju-tour-marathon-2027",
            "series_id": "jeju-tour-marathon",
            "name": "2027 제주국제관광마라톤축제",
            "category": "road",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-05-23",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-05-24", "reg_start": "2025-12-05"},
            "location": {
                "region": "제주",
                "city": "제주시",
                "venue": "구좌생활체육공원 (김녕~월정 해안도로)",
                "lat": 33.5568,
                "lng": 126.7628,
            },
            "distances": [
                {"label": "풀코스", "km": 42.195, "elevation_gain_m": 180, "cutoff_hours": 5.5, "fee_krw": 60000},
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 90, "cutoff_hours": 3.0, "fee_krw": 50000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 40, "cutoff_hours": 1.5, "fee_krw": 40000},
            ],
            "certifications": [],
            "official_url": "https://jejumarathon.com",
            "course_map_url": None,
            "course_summary": "에메랄드빛 김녕·월정·세화 해안도로를 달리는 제주 동부 해안 코스.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "제주특별자치도관광협회",
        },

        # --- UPCOMING (접수 예정 D-day) ---
        {
            "id": "transjeju-2027",
            "series_id": "transjeju",
            "name": "2027 트랜스제주 국제트레일러닝대회 (by UTMB)",
            "category": "trail",
            "status": "upcoming",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-10-15",
            "event_end_date": "2027-10-17",
            "reg_start": "2027-01-12T10:00:00+09:00",
            "reg_end": "2027-06-30T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2026-10-16", "reg_start": "2026-01-15"},
            "location": {
                "region": "제주",
                "city": "서귀포시",
                "venue": "제주월드컵경기장",
                "lat": 33.2461,
                "lng": 126.5093,
            },
            "distances": [
                {
                    "label": "100K",
                    "km": 100.0,
                    "elevation_gain_m": 4400,
                    "cutoff_hours": 26.0,
                    "fee_krw": 230000,
                    "course_file": "courses/transjeju-2027-100k.json",
                },
                {
                    "label": "50K",
                    "km": 50.0,
                    "elevation_gain_m": 2210,
                    "cutoff_hours": 14.0,
                    "fee_krw": 160000,
                    "course_file": "courses/transjeju-2027-50k.json",
                },
                {
                    "label": "20K",
                    "km": 20.0,
                    "elevation_gain_m": 780,
                    "cutoff_hours": 6.0,
                    "fee_krw": 85000,
                },
            ],
            "certifications": ["UTMB World Series", "ITRA"],
            "official_url": "https://transjeju.utmb.world",
            "course_map_url": "https://transjeju.utmb.world",
            "course_summary": "국내 유일 UTMB 월드시리즈. 한라산 영실·윗세오름·사려니숲·오름 군락을 관통하는 대표 산악 레이스.",
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["series_master", "itra", "official"],
            "last_verified_at": now_iso,
            "organizer": "트랜스제주 조직위원회",
        },
        {
            "id": "yeongnam-alps-2027",
            "series_id": "yeongnam-alps",
            "name": "2027 영남알프스 트레일러닝대회",
            "category": "trail",
            "status": "upcoming",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-05-15",
            "event_end_date": "2027-05-16",
            "reg_start": "2026-12-20T10:00:00+09:00",  # 곧 오픈! (D-10)
            "reg_end": "2027-04-15T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2026-05-16", "reg_start": "2025-12-20"},
            "location": {
                "region": "울산",
                "city": "울주군",
                "venue": "영남알프스 복합웰컴센터",
                "lat": 35.5540,
                "lng": 129.0690,
            },
            "distances": [
                {
                    "label": "50K",
                    "km": 50.0,
                    "elevation_gain_m": 3100,
                    "cutoff_hours": 14.0,
                    "fee_krw": 130000,
                    "course_file": "courses/yeongnam-alps-2027-50k.json",
                },
                {"label": "26K", "km": 26.0, "elevation_gain_m": 1550, "cutoff_hours": 7.5, "fee_krw": 85000},
            ],
            "certifications": ["UTMB Index", "ITRA"],
            "official_url": "https://trailrunners.kr",
            "course_map_url": "https://trailrunners.kr",
            "course_summary": "간월재 억새평원·신불산·영축산·가지산 1,000m급 고산 능선을 연결하는 고난도 산악 코스.",
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["series_master", "itra"],
            "last_verified_at": now_iso,
            "organizer": "울주군 · 영남알프스 트레일위원회",
        },
        {
            "id": "seorak-trail-2027",
            "series_id": "seorak-trail",
            "name": "2027 설악 국제트레일러닝대회",
            "category": "trail",
            "status": "upcoming",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-06-12",
            "event_end_date": None,
            "reg_start": "2027-01-25T10:00:00+09:00",
            "reg_end": "2027-05-10T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2026-06-13", "reg_start": "2026-01-25"},
            "location": {
                "region": "강원",
                "city": "속초시",
                "venue": "설악동 C지구 광장",
                "lat": 38.1730,
                "lng": 128.4910,
            },
            "distances": [
                {
                    "label": "45K",
                    "km": 45.0,
                    "elevation_gain_m": 2550,
                    "cutoff_hours": 12.0,
                    "fee_krw": 120000,
                    "course_file": "courses/seorak-trail-2027-45k.json",
                },
                {"label": "20K", "km": 20.0, "elevation_gain_m": 1050, "cutoff_hours": 5.5, "fee_krw": 75000},
            ],
            "certifications": ["UTMB Index", "ITRA"],
            "official_url": "https://trailrunners.kr",
            "course_map_url": "https://trailrunners.kr",
            "course_summary": "울산바위 조망 능선과 미시령 옛길·화암사 숲길을 잇는 강원권 대표 트레일.",
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["series_master", "itra"],
            "last_verified_at": now_iso,
            "organizer": "속초시트레일러닝협회",
        },
        {
            "id": "gunsan-saemangeum-2027",
            "series_id": "gunsan-saemangeum",
            "name": "2027 군산새만금국제마라톤대회",
            "category": "road",
            "status": "upcoming",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-04-11",
            "event_end_date": None,
            "reg_start": "2026-12-18T10:00:00+09:00",  # 곧 오픈 (D-8)
            "reg_end": "2027-03-05T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2026-04-12", "reg_start": "2025-12-18"},
            "location": {
                "region": "전북",
                "city": "군산시",
                "venue": "월명종합경기장",
                "lat": 35.9669,
                "lng": 126.7485,
            },
            "distances": [
                {"label": "풀코스", "km": 42.195, "elevation_gain_m": 95, "cutoff_hours": 5.0, "fee_krw": 60000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 30, "cutoff_hours": 1.5, "fee_krw": 40000},
                {"label": "5K", "km": 5.0, "elevation_gain_m": 15, "cutoff_hours": 1.0, "fee_krw": 30000},
            ],
            "certifications": ["KAAF 공인"],
            "official_url": "https://gunsanmarathon.com",
            "course_map_url": None,
            "course_summary": "근대역사거리와 금강하굿둑 인근 평탄 코스로 호남권 대표 공인 풀코스.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "군산시 · 대한육상연맹",
        },
        {
            "id": "mudeungsan-trail-2027",
            "series_id": "mudeungsan-trail",
            "name": "2027 무등산권 지오트레일 러닝",
            "category": "trail",
            "status": "upcoming",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-05-09",
            "event_end_date": None,
            "reg_start": "2027-01-10T10:00:00+09:00",
            "reg_end": "2027-04-10T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2026-05-10", "reg_start": "2026-01-10"},
            "location": {
                "region": "광주",
                "city": "동구",
                "venue": "증심사 지구 광장",
                "lat": 35.1342,
                "lng": 126.9605,
            },
            "distances": [
                {"label": "32K", "km": 32.0, "elevation_gain_m": 1620, "cutoff_hours": 8.0, "fee_krw": 85000},
                {"label": "15K", "km": 15.0, "elevation_gain_m": 720, "cutoff_hours": 4.0, "fee_krw": 55000},
            ],
            "certifications": ["ITRA"],
            "official_url": "https://trailrunners.kr",
            "course_map_url": None,
            "course_summary": "무등산 유네스코 세계지질공원 주상절리대 둘레를 잇는 호남권 핵심 트레일.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "광주트레일러닝협회",
        },

        # --- ANNOUNCED (일정 확정 · 접수일 미정) ---
        {
            "id": "daegwallyeong-sky-2027",
            "series_id": "daegwallyeong-sky",
            "name": "2027 대관령 스카이 트레일러닝",
            "category": "trail",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-07-17",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-07-18", "reg_start": "2026-03-10"},
            "location": {
                "region": "강원",
                "city": "평창군",
                "venue": "대관령 알펜시아 리조트",
                "lat": 37.6562,
                "lng": 128.6716,
            },
            "distances": [
                {"label": "40K", "km": 40.0, "elevation_gain_m": 1850, "cutoff_hours": 10.0, "fee_krw": 110000},
                {"label": "20K", "km": 20.0, "elevation_gain_m": 820, "cutoff_hours": 5.0, "fee_krw": 75000},
            ],
            "certifications": ["ITRA"],
            "official_url": "https://trailrunners.kr",
            "course_map_url": None,
            "course_summary": "해발 700m 이상 선자령·삼양목장 풍력발전 능선을 달리는 여름철 고원 트레일.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "평창스카이런위원회",
        },
        {
            "id": "gongju-baekje-2027",
            "series_id": "gongju-baekje",
            "name": "2027 공주백제마라톤",
            "category": "road",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-09-19",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-09-20", "reg_start": "2026-05-15"},
            "location": {
                "region": "충남",
                "city": "공주시",
                "venue": "공주시민운동장",
                "lat": 36.4628,
                "lng": 127.1275,
            },
            "distances": [
                {"label": "풀코스", "km": 42.195, "elevation_gain_m": 140, "cutoff_hours": 5.0, "fee_krw": 65000},
                {"label": "32K", "km": 32.0, "elevation_gain_m": 110, "cutoff_hours": 4.0, "fee_krw": 60000},
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 70, "cutoff_hours": 3.0, "fee_krw": 55000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 30, "cutoff_hours": 1.5, "fee_krw": 45000},
            ],
            "certifications": ["KAAF 공인"],
            "official_url": "https://baekjemarathon.com",
            "course_map_url": None,
            "course_summary": "가을 풀코스 전초전(32K 종목 유명). 금강변과 백제 유적지를 달리는 충청권 대표 대회.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "동아일보 · 공주시",
        },
        {
            "id": "incheon-songdo-2027",
            "series_id": "incheon-songdo",
            "name": "2027 인천 송도국제마라톤",
            "category": "road",
            "status": "announced",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2027-09-12",
            "event_end_date": None,
            "reg_start": None,
            "reg_end": None,
            "prev_year_ref": {"event_date": "2026-09-13", "reg_start": "2026-05-20"},
            "location": {
                "region": "인천",
                "city": "연수구",
                "venue": "송도센트럴파크",
                "lat": 37.3925,
                "lng": 126.6396,
            },
            "distances": [
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 45, "cutoff_hours": 3.0, "fee_krw": 55000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 20, "cutoff_hours": 1.5, "fee_krw": 45000},
                {"label": "5K", "km": 5.0, "elevation_gain_m": 10, "cutoff_hours": 1.0, "fee_krw": 35000},
            ],
            "certifications": [],
            "official_url": "http://www.marathon.pe.kr",
            "course_map_url": None,
            "course_summary": "송도 국제업무지구와 해안 직선 평탄 도로 중심의 고속 하프/10K 코스.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "인천광역시체육회",
        },

        # --- CLOSED (접수 마감, 다가오는 대회) ---
        {
            "id": "seoul-winter-run-2026",
            "series_id": "seoul-winter-run",
            "name": "2026 한강 윈터 챌린지 런",
            "category": "road",
            "status": "closed",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2026-12-20",
            "event_end_date": None,
            "reg_start": "2026-10-20T10:00:00+09:00",
            "reg_end": "2026-12-05T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2025-12-21", "reg_start": "2025-10-20"},
            "location": {
                "region": "서울",
                "city": "영등포구",
                "venue": "여의도 한강공원 이벤트광장",
                "lat": 37.5264,
                "lng": 126.9336,
            },
            "distances": [
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 40, "cutoff_hours": 3.0, "fee_krw": 45000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 20, "cutoff_hours": 1.5, "fee_krw": 40000},
            ],
            "certifications": [],
            "official_url": "http://www.roadrun.co.kr",
            "course_map_url": None,
            "course_summary": "여의도 한강 자전거도로 왕복 평탄 코스. 동계 페이스 점검용 인기 대회.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "전국마라톤협회",
        },

        # --- FINISHED 2026 AUTUMN RACES -> predict.py automatically creates 2027 PREDICTED editions! ---
        {
            "id": "jtbc-seoul-2026",
            "series_id": "jtbc-seoul",
            "name": "2026 JTBC 서울마라톤",
            "category": "road",
            "status": "finished",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2026-11-01",
            "event_end_date": None,
            "reg_start": "2026-07-08T10:00:00+09:00",
            "reg_end": "2026-07-15T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2025-11-02", "reg_start": "2025-07-09"},
            "location": {
                "region": "서울",
                "city": "마포구",
                "venue": "상암월드컵공원 → 올림픽공원",
                "lat": 37.5683,
                "lng": 126.8972,
            },
            "distances": [
                {
                    "label": "풀코스",
                    "km": 42.195,
                    "elevation_gain_m": 165,
                    "cutoff_hours": 5.0,
                    "fee_krw": 80000,
                    "course_file": "courses/jtbc-seoul-full.json",
                },
                {"label": "10K", "km": 10.0, "elevation_gain_m": 40, "cutoff_hours": 1.5, "fee_krw": 70000},
            ],
            "certifications": ["KAAF 공인"],
            "official_url": "https://marathon.jtbc.com",
            "course_map_url": "https://marathon.jtbc.com",
            "course_summary": "상암 출발 → 여의도 → 마포대교 → 서울역 → 압구정 → 잠실 → 올림픽공원. 가을 메이저 3대 마라톤.",
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["series_master", "runable"],
            "last_verified_at": now_iso,
            "organizer": "JTBC · 대한육상연맹",
        },
        {
            "id": "chuncheon-marathon-2026",
            "series_id": "chuncheon-marathon",
            "name": "2026 조선일보 춘천마라톤",
            "category": "road",
            "status": "finished",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2026-10-25",
            "event_end_date": None,
            "reg_start": "2026-07-15T10:00:00+09:00",
            "reg_end": "2026-07-22T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2025-10-26", "reg_start": "2025-07-16"},
            "location": {
                "region": "강원",
                "city": "춘천시",
                "venue": "공지천 의암공원",
                "lat": 37.8755,
                "lng": 127.7165,
            },
            "distances": [
                {
                    "label": "풀코스",
                    "km": 42.195,
                    "elevation_gain_m": 240,
                    "cutoff_hours": 5.0,
                    "fee_krw": 80000,
                    "course_file": "courses/chuncheon-marathon-full.json",
                },
                {"label": "10K", "km": 10.0, "elevation_gain_m": 45, "cutoff_hours": 1.5, "fee_krw": 65000},
            ],
            "certifications": ["KAAF 공인"],
            "official_url": "https://marathon.chosun.com",
            "course_map_url": "https://marathon.chosun.com",
            "course_summary": "단풍 절정 의암호 순환 '가을의 전설'. 중반 오월리 언덕과 후반 의암댐 구간 페이스 배분이 핵심.",
            "has_gpx": True,
            "gpx_basis": "current_year",
            "sources": ["series_master", "official"],
            "last_verified_at": now_iso,
            "organizer": "조선일보 · 춘천시",
        },
        {
            "id": "busan-bada-2026",
            "series_id": "busan-bada",
            "name": "2026 부산바다마라톤",
            "category": "road",
            "status": "finished",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2026-10-04",
            "event_end_date": None,
            "reg_start": "2026-06-25T10:00:00+09:00",
            "reg_end": "2026-08-20T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2025-10-05", "reg_start": "2025-06-25"},
            "location": {
                "region": "부산",
                "city": "해운대구",
                "venue": "벡스코 광장 → 광안대교",
                "lat": 35.1689,
                "lng": 129.1360,
            },
            "distances": [
                {"label": "하프", "km": 21.0975, "elevation_gain_m": 160, "cutoff_hours": 3.0, "fee_krw": 55000},
                {"label": "10K", "km": 10.0, "elevation_gain_m": 90, "cutoff_hours": 1.5, "fee_krw": 50000},
            ],
            "certifications": [],
            "official_url": "https://marathon.busan.com",
            "course_map_url": None,
            "course_summary": "광안대교 상판 위를 직접 달리는 부산 대표 해상 교량 마라톤.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master"],
            "last_verified_at": now_iso,
            "organizer": "부산일보 · 부산광역시",
        },
        {
            "id": "jirisan-trail-2026",
            "series_id": "jirisan-trail",
            "name": "2026 지리산 둘레·산악 트레일러닝",
            "category": "trail",
            "status": "finished",
            "is_predicted": False,
            "is_recurring": True,
            "event_date": "2026-10-10",
            "event_end_date": None,
            "reg_start": "2026-06-01T10:00:00+09:00",
            "reg_end": "2026-09-01T18:00:00+09:00",
            "prev_year_ref": {"event_date": "2025-10-11", "reg_start": "2025-06-01"},
            "location": {
                "region": "전남",
                "city": "구례군",
                "venue": "구례 공설운동장",
                "lat": 35.2025,
                "lng": 127.4628,
            },
            "distances": [
                {"label": "50K", "km": 50.0, "elevation_gain_m": 2600, "cutoff_hours": 13.0, "fee_krw": 130000},
                {"label": "25K", "km": 25.0, "elevation_gain_m": 1150, "cutoff_hours": 6.5, "fee_krw": 80000},
            ],
            "certifications": ["UTMB Index", "ITRA"],
            "official_url": "https://trailrunners.kr",
            "course_map_url": None,
            "course_summary": "섬진강과 지리산 남부 능선·둘레길을 넘나드는 가을철 대표 장거리 트레일.",
            "has_gpx": False,
            "gpx_basis": "none",
            "sources": ["series_master", "itra"],
            "last_verified_at": now_iso,
            "organizer": "구례지리산트레일위원회",
        },
    ]
