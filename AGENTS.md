# Back to Raw (`kr-run-map`) 프로젝트 가이드 & 배포 안전 규칙

> 이 규칙은 **`kr-run-map` (`Back to Raw`) 프로젝트에만 적용**됩니다.
> 새로운 Antigravity 대화에서 이 앱의 수정을 이어서 진행할 때, 이 파일을 기준으로 브랜드 정체성·아키텍처·디자인 원칙·테스트 후 실배포 절차를 그대로 유지하세요.

---

## 0. 브랜드 정체성 (필수 기억)
- **브랜드 네임**: **`Back to Raw`** (백투로우)
- **슬로건**: **`Back to Raw, Move Time Outside`**
- **브랜드 철학**: *"인간은 가장 원초적인 모습으로 돌아갈 때, 가장 높은 수준의 에너지를 유지하게 된다."*
- **현재 UI 시스템 (시안 1 · Raw Stone & Contour 적용 완료)**:
  - **캔버스/카드/알약**: `#F6F5F1` (웜 스톤) / `#FDFCFA` (페이퍼 화이트) / `#ECEAE3` (린넨 스톤) · `rgba(23,24,22,0.09)` 1px 경계선
  - **주/보조 잉크 & 포인트**: `#171816` / `#686A65` / **`#2D4239` (딥 모스 그린, hover `#1E3028`)** · 소프트 모스(`#E6ECE9`/`#21382E`) · 어스 상태(`#EFE8DC`/`#7C5225`)
  - **등고선 & 서브 히어로**: `.btr-contour-bg` (홈 히어로) · `.btr-contour-bg-dark` + 딥 모스 그라데이션(`#273730 → #374A41 → #46584E`) 서브 히어로 (`App.tsx`, `HikingHub.tsx`)

---

## 1. 기본 정보 & 실행 환경
- **저장소 경로**: `/Users/gimhojin/.gemini/antigravity/scratch/kr-run-map`
- **GitHub 저장소**: `kimhocoding/kr-run-map` (`gh` CLI 인증 완료, `~/.local/bin/gh`)
- **실서버 URL**: `https://kimhocoding.github.io/kr-run-map/`
- **로컬 테스트 URL**: `http://localhost:5173/`
- **필수 PATH 접두사**: `export PATH="$HOME/.local/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"`
- **로컬 프리뷰 실행**: `cd web && npx vite preview --host 0.0.0.0 --port 5173 --strictPort`

---

## 2. 필수 개발 → 테스트 → 승인 → 실배포 흐름
1. **항상 `staging` 브랜치에서 작업**:
   - 작업 시작 전 `git checkout staging` 확인 (`main`에 새벽 자동 대회 수집 커밋이 쌓였으면 `git fetch origin main && git rebase origin/main`으로 동기화).
   - **절대 금지**: 사용자 승인 없이 `main`에 직접 커밋·푸시 금지 (`.git/hooks/pre-push` 훅에서도 직접 푸시 차단).
2. **로컬 빌드·검증 및 테스트 준비**:
   - 수정 후 `./scripts/verify-local.sh` 실행 (데이터 무결성 + `tsc -b` + `vite build` 검증).
   - `staging` 브랜치 커밋/푸시 시 `.github/workflows/staging-check.yml`이 자동 검증만 수행하며 **실서버에는 배포되지 않음**.
   - 로컬 프리뷰(`http://localhost:5173/`)에서 화면·기능·콘솔 에러(0건) 확인.
3. **사용자 테스트 확인 대기**:
   - 변경 요약과 테스트 방법(`http://localhost:5173/`)을 안내하고 **사용자의 확인 및 실배포 승인 대기**.
4. **승인 후 실배포**:
   - 사용자가 명시적으로 실배포를 승인할 때만 `./scripts/release-prod.sh` 실행 → `main` 머지 & GitHub Pages 실배포 완료 확인 → 자동 `staging` 복귀.

---

## 3. 현재 앱 구조 & 유지해야 할 핵심 원칙
- **디자인 철학 (Luma 미니멀 스타일 유지)**:
  - 메인 대시보드(`web/src/components/DashboardHome.tsx`) 상단 바에는 통합 내비게이션 탭을 두지 않음 (`Back to Raw✦` + 시계 + `로그인`만 유지).
  - 대시보드 본문은 **플로팅 포스터 히어로 → 추천 세션 → 카테고리별 탐색(상단 풀폭: 나의 아웃도어 지도 / 하단 2x2: 로드러닝 대회 · 트레일러닝 대회 · 하이킹 · 트래킹)** 구성 유지 (`MAIN` 문구 미사용).
  - 모든 지도는 **애플 스타일 한국어 벡터 지도(OpenFreeMap `bright`, 일반 모드 고정)** (`maplibre-gl@5.3.0`).
- **4대 핵심 기능 모듈**:
  1. **실시간 커뮤니티 세션 (`web/src/components/community/`)**:
     - Supabase Postgres 17 (`project_id: grtxlksmtbyymleadyyp`, URL `https://grtxlksmtbyymleadyyp.supabase.co`, 경량 native `fetch` 클라이언트 `web/src/lib/supabase.ts`).
     - 인증: **Google OAuth** 활성화 + **5초 이메일·비밀번호 즉시 가입/로그인** (Supabase Edge Function `quick-signup`).
  2. **로드러닝 · 트레일러닝 대회 (`web/src/components/LumaTimeline.tsx`, `MapCanvas.tsx`)**:
     - 매일 04:00 KST 자동 스크래핑(`.github/workflows/daily-sync.yml`, `scraper/run_pipeline.py`).
     - `지금 신청 가능` 엄격 필터(`isStrictlyOpenNow`), 공식 확정 vs 예상 명확 구분, 마감/조기마감 대회 화면 유지(`includeClosed: true`), 도/광역시/권역 지역 필터, 겹치는 출발지 핀 선택 팝오버 유지.
  3. **하이킹 허브 & 트래킹 허브 분리 (`web/src/components/hiking/HikingHub.tsx` `mode="hiking" | "trekking"`)**:
     - **하이킹 섹션**: 산림청 **100대 명산 100곳 전체** + 국내 대표 **종주 코스 48곳** = 총 **148개 코스** (`전체 / 100대 명산 / 종주 코스 / 초보 추천 / 찜한 코스`).
     - **트래킹 섹션**: **둘레길·국가숲길·해안길·섬길 73곳** (`전체 / 숲길·국가숲길 / 해안·섬길 / 도심·역사둘레길 / 찜한 코스`).
     - 전 코스 **221개**(`web/src/data/hikingTrailsData.json`, `hikingTrails.ts`) 공통으로 외부 지도 이탈 없이 **앱 내 경사도 컬러 GPX 지도 + 고도표 실시간 연동 + 구간별 권장 코스 상세 타임라인 + 전체화면 GPX 탐색기 + Open-Meteo 실시간 산행 기상 + 원클릭 세션 개설** 유지.
  4. **나의 아웃도어 지도 (`web/src/components/social/MyOutdoorMapHub.tsx`, `FootprintMap.tsx`)**:
     - **시안 1(풀스크린 포토 지도형) + 시안 2(시간순 발자취 라인) 결합**: 100% 풀스크린 한국 지도 + 상단 플로팅 캡슐 바 + 지도 위 Apple Photos 스타일 둥근 사각 사진 핀(다중 사진 카운트·순번 배지) + 우측 플로팅 추억 카드(여백 없는 풀블리드 사진·썸네일 스트립) + 하단 시간순 발자취 재생/탐색 타임라인 도크(전체 점선 경로 + 현재 시점까지 테라코타 실선 추적).
     - Supabase `outdoor_logs` + Storage `outdoor-photos`(브라우저 WebP 자동 압축 업로드) + 현재·과거 마라톤/트레일 대회(`race-catalog.json` 1,297개 + 직접 입력) & 100대 명산 스탬프 + 세션 상세 호스트 신뢰 프로필 연결 + 인스타 공유 카드 PNG.
  5. **무비용($0/월) 원칙**:
     - GitHub Pages + GitHub Actions + Supabase Free + OpenFreeMap + Open-Meteo 구조 유지.
