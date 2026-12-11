# 런맵 코리아 (`kr-run-map`)

[![On GitHub's Eye View](https://img.shields.io/badge/on-GitHub's_Eye_View-39d0ff)](https://johnnythetank.github.io/githubs-eye-view/#layers=korea-running-races)

국내 모든 러닝·트레일러닝 대회의 신청일, 일정, 코스(GPX·경사도 고도표)를 **네이버 지도**와 **연간 시즌 캘린더**로 탐색하고 매일 자동으로 업데이트하는 공공 아카이브 웹앱입니다.

---

## 완성된 전체 기능 (Phase 1 + 2 + 3 통합)

### 1. 프리미엄 탐색 UI/UX (`web/`)
- **지도 뷰 ↔ 연간 캘린더 뷰 원클릭 전환**: 공간 기반 탐색과 월별 시즌 플래너(KPI 요약 + 월별 그룹 카드 + 우측 상세 드로어)를 동일한 필터로 즉시 전환
- **네이버 지도 신규 단독 `Maps` API (`ncpKeyId`) + 무키 미리보기 자동 폴백**:
  - 일반 지도(`NORMAL`) ↔ 등고선 지형도(`TERRAIN`) 전환 (트레일 선택 시 지형도 자동 전환)
  - 미니멀 화이트 캡슐 핀(상태 도트·날짜·유형), 클러스터 버블, 출발(`S`)·도착(`F`)·체크포인트(`CP`) 마커, 커스텀 글래스 줌/위치 컨트롤, "이 지도 영역에서 재검색"
- **경사도 컬러 세그먼트 고도표 (`ElevationChart.tsx`)**:
  - 완만 / 업힐(4~8%) / 급경사(8%+) 경사도별 컬러 고도 프로필 + 마우스/터치 스크럽 시 **지도 위 실시간 위치 포인터 연동**
- **러너 실용 도구**:
  - 시그니처 히어로 헤더 + 4단계 시각적 접수 타임라인 스텝퍼
  - 관심 대회 북마크(`localStorage` 영구 저장) & "관심 대회만 보기" 필터
  - `.ics` 캘린더 내보내기(대회 당일 / 접수 오픈일 선택), 네이버 지도 길찾기, 공유 링크 복사, 1분 대회 제보·마감 신고 모달

### 2. 3계층 완전 자동 수집·예측 파이프라인 (`scraper/`)
- **1계층 라이브 수집**:
  - `marathon_online.py`: 국내 마라톤 일정(`roadrun.co.kr/schedule/list.php`) 실시간 파싱
  - `trailrunners_kr.py`: 국내 트레일러닝 포털(`trailrunners.kr/races`) 실시간 파싱
  - `seed_major_races.py`: 국내 메이저·트레일 정기 시리즈 마스터 + 경량 GPX 코스 카탈로그
- **2계층 비정형 AI 탐지**: `naver_discovery.py` (네이버 검색 API + Gemini JSON 구조화, GitHub Secrets 설정 시 자동 활성)
- **3계층 커뮤니티 제보 반영**: `community_submissions.py` (`scraper/submissions/approved.json` 신규 추가 & 조기 마감 오버라이드)
- **중복 병합·예측·롤백 가드**: `dedup.py` + `predict.py` (미발표 정기 대회 전년도 패턴 기반 `predicted` 자동 생성) + `validate.py` (20% 급감 시 자동 롤백)
- **매일 자동화**: `.github/workflows/daily-sync.yml` (매일 04:00 KST 자동 동기화 → 테스트 → 커밋 → 빌드 검증)

### 3. SEO & Cloudflare Pages 무료 배포
- 빌드 시 `web/scripts/generate-seo.mjs`가 `dist/sitemap.xml`, `dist/robots.txt`, 대회별 OpenGraph 정적 페이지(`dist/race/<id>/index.html`) 자동 생성
- Cloudflare Pages 연결 설정:
  - Root directory: `web`
  - Build command: `npm run build`
  - Build output directory: `dist`
  - Environment variable: `VITE_NAVER_MAP_CLIENT_ID` (네이버 신규 `Maps` 상품 Client ID)

---

## 로컬 실행 명령어

```bash
# 1) 3계층 데이터 파이프라인 실행 & 단위 테스트
python3 scraper/run_pipeline.py
python3 -m unittest scraper/test_pipeline.py -v

# 2) 네이버 지도 연동 (선택 — 미설정 시 미리보기 지도로 즉시 동작)
cp web/.env.example web/.env

# 3) 웹앱 실행 & 프로덕션 빌드 (SEO 생성 포함)
cd web && npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # web/dist
```
