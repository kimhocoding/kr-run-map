# Supabase 무료 연동 가이드 (실시간 커뮤니티 모임 & 참가 신청)

현재 런맵 코리아의 **커뮤니티 모임 (러닝·트레일러닝·하이킹·트래킹)** 기능은 Supabase(PostgreSQL + Auth + RLS)와 완벽 호환됩니다. 환경변수를 연결하기 전에는 **체험 모드(로컬 미리보기)**로 동작하며, 아래 3단계를 완료하면 전 세계 사용자와 실시간으로 모임을 만들고 참가자를 모을 수 있습니다. (**월 0원 무료 티어**: MAU 50,000명 / DB 500MB)

---

## 1. Supabase 프로젝트 생성 & SQL 실행 (1분)
1. https://supabase.com/dashboard 에서 무료 프로젝트 생성 (Region: **Northeast Asia (Seoul)** 추천)
2. 좌측 메뉴 **SQL Editor → New query** 클릭
3. 저장소의 `supabase/schema.sql` 전체 내용을 복사해 붙여넣고 **Run** 클릭

## 2. 로그인 설정 (Google OAuth + 이메일 매직링크)
1. **Authentication → URL Configuration**:
   - Site URL: `https://kimhocoding.github.io/kr-run-map/`
   - Redirect URLs에 `https://kimhocoding.github.io/kr-run-map/**`, `http://localhost:5173/**` 추가
2. **Authentication → Providers → Email**: 활성화 (기본 켜짐, 이메일 로그인 링크 즉시 사용 가능)
3. **Authentication → Providers → Google**: Google Cloud OAuth Client ID/Secret 입력 후 활성화 (선택 — 이메일 로그인만으로도 바로 동작)

## 3. GitHub Secrets 등록 (자동 배포 연동)
GitHub 저장소 **Settings → Secrets and variables → Actions → New repository secret**에 아래 2개 추가:
- `VITE_SUPABASE_URL`: Supabase **Project Settings → API → Project URL** (`https://xxxx.supabase.co`)
- `VITE_SUPABASE_ANON_KEY`: Supabase **Project Settings → API → anon public key**

등록 후 GitHub Actions(`Deploy Static Site to GitHub Pages`)를 한 번 다시 실행하면 라이브 사이트가 즉시 실시간 DB 모드로 전환됩니다.
