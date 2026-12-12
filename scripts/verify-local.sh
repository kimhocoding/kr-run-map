#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.local/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
echo "=== [1/3] 현재 브랜치 확인: ${CURRENT_BRANCH} ==="
if [[ "$CURRENT_BRANCH" == "main" ]]; then
  echo "⚠️  주의: 현재 'main'(실서버) 브랜치입니다. 수정 작업은 'staging' 브랜치에서 진행하세요."
  echo "   → git checkout staging"
fi

echo "=== [2/3] 데이터 무결성 & TypeScript/Vite 프로덕션 빌드 검증 ==="
node -e '
  const fs = require("fs");
  const trails = JSON.parse(fs.readFileSync("web/src/data/hikingTrailsData.json", "utf8"));
  const kfs = trails.filter(t => typeof t.kfs_number === "number");
  if (kfs.length !== 100) { console.error("KFS 100대 명산 개수 오류:", kfs.length); process.exit(1); }
  const races = JSON.parse(fs.readFileSync("web/public/data/races.json", "utf8"));
  console.log(`✓ 데이터 검증 통과: 100대 명산 ${kfs.length}곳, 전체 하이킹 ${trails.length}개, 대회 ${races.length}개`);
'

cd "$ROOT_DIR/web"
npm run build

echo "=== [3/3] 로컬 테스트 서버 확인 ==="
if lsof -iTCP:5173 -sTCP:LISTEN -n -P >/dev/null 2>&1; then
  echo "✓ 로컬 프리뷰 서버 실행 중: http://localhost:5173/"
else
  echo "ℹ️  로컬 프리뷰 서버가 꺼져 있습니다. 아래 명령으로 띄워서 테스트하세요:"
  echo "   cd $ROOT_DIR/web && npx vite preview --host 0.0.0.0 --port 5173 --strictPort"
fi

echo ""
echo "✅ 로컬 빌드 및 검증 완료! (아직 실서버에는 배포되지 않았습니다.)"
echo "   확인 후 실배포하려면: ./scripts/release-prod.sh"
