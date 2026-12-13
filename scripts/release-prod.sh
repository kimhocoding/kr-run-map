#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.local/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$CURRENT_BRANCH" == "main" ]]; then
  echo "❌ 오류: 실배포 스크립트는 반드시 'staging' 브랜치에서 실행해야 합니다."
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "❌ 커밋되지 않은 변경사항이 있습니다. 먼저 staging 브랜치에 커밋한 뒤 다시 실행하세요."
  git status -s
  exit 1
fi

echo "=== [1/5] 배포 전 최종 로컬 검증 실행 ==="
"$ROOT_DIR/scripts/verify-local.sh"
git checkout -- web/tsconfig.tsbuildinfo 2>/dev/null || true

echo "=== [2/5] staging 브랜치 원격 백업 푸시 ==="
git push origin "$CURRENT_BRANCH"

echo "=== [3/5] main 브랜치 최신화 및 staging 머지 ==="
git fetch origin main
git checkout main
git pull --rebase origin main
git merge --no-ff "$CURRENT_BRANCH" -m "release: promote ${CURRENT_BRANCH} to production ($(date +'%Y-%m-%d %H:%M'))"

echo "=== [4/5] 실서버(main) 푸시 및 GitHub Pages 배포 모니터링 ==="
ALLOW_PROD_DEPLOY=1 git push origin main

sleep 4
RUN_ID="$(gh run list --workflow=deploy-pages.yml --limit 1 --json databaseId --jq '.[0].databaseId' || true)"
if [[ -n "$RUN_ID" ]]; then
  echo "GitHub Pages 배포 워크플로우(#${RUN_ID}) 모니터링 중..."
  gh run watch "$RUN_ID" --exit-status
fi

echo "=== [5/5] 다음 작업을 위해 로컬 브랜치를 다시 'staging'으로 동기화 ==="
git checkout "$CURRENT_BRANCH"
git merge --ff-only main || git rebase main
git push origin "$CURRENT_BRANCH"

echo ""
echo "🚀 실서버 배포 완료: https://kimhocoding.github.io/kr-run-map/"
echo "🛡️  안전하게 '${CURRENT_BRANCH}' 브랜치로 복귀했습니다."
