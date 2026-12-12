# kr-run-map (런맵 코리아) 프로젝트 규칙 — 테스트 우선 & 승인 후 실배포

이 저장소는 라이브 서비스(https://kimhocoding.github.io/kr-run-map/)를 운영 중입니다.
**모든 에이전트와 새로운 대화 세션은 아래 배포 안전 규칙을 예외 없이 준수해야 합니다.**

## 1. 브랜치 구조 및 금지 사항
- **`staging` 브랜치 (기본 개발·테스트 브랜치)**: 모든 코드·디자인·데이터 수정은 반드시 `staging` 브랜치에서 진행합니다.
- **`main` 브랜치 (실서버 프로덕션 브랜치)**: `main`에 푸시되면 GitHub Pages 실서버가 즉시 배포됩니다.
- **절대 금지**: 사용자의 **명시적 실배포 승인** 없이 `main` 브랜치에 직접 커밋하거나 `git push origin main`을 실행하지 마세요. (로컬 `.git/hooks/pre-push` 훅에서도 직접 푸시를 차단합니다.)

## 2. 필수 작업 흐름 (개발 → 테스트 → 확인 → 실배포)
1. **브랜치 확인**: 작업 시작 전 반드시 `git checkout staging` 상태인지 확인합니다. (`main`에 새벽 자동 대회 수집 커밋이 있으면 `git fetch origin main && git rebase origin/main`으로 최신화)
2. **구현 및 로컬 검증**:
   - 수정 후 `./scripts/verify-local.sh` 실행 (데이터 무결성 + `tsc -b` + `vite build` 통과 확인)
   - 필요 시 `staging` 브랜치에 커밋 & 푸시하여 GitHub Actions `Staging Build & Verification Check` 통과 확인 (실서버 배포 안 됨)
   - 로컬 프리뷰 서버(`http://localhost:5173/`)에서 화면·콘솔 에러를 검증
3. **사용자 테스트 요청 (여기서 멈춤)**:
   - 변경 요약과 **로컬 테스트 주소(`http://localhost:5173/`)**를 안내하고, 사용자가 직접 확인한 뒤 실배포 여부를 결정할 수 있게 대기합니다.
4. **명시적 승인 후 실배포**:
   - 사용자가 `"실배포해줘"`, `"배포해줘"`, `"오케이 배포 진행"` 등으로 승인한 경우에만 `./scripts/release-prod.sh`를 실행해 `staging → main` 머지 및 실서버 배포를 진행합니다.
   - 배포 완료 후 자동으로 `staging` 브랜치로 복귀합니다.

## 3. 예외 (자동 데이터 수집)
- `.github/workflows/daily-sync.yml`(매일 04:00 KST 대회 데이터 자동 수집)은 기존처럼 `main`에서 자동 실행됩니다.
- 코드 변경 없이 데이터 동기화만 확인하는 경우에도 코드 커밋은 항상 `staging`을 기준으로 유지합니다.
