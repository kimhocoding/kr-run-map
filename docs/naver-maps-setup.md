# 네이버 지도 API (신규 Maps 상품) 연동 가이드

네이버 클라우드 플랫폼(NCP)의 기존 `AI NAVER API` 무료 제공이 종료되었으므로, 반드시 **신규 단독 `Maps` 상품**으로 신청해야 무료 이용량이 적용됩니다.

## 1. 네이버 클라우드 플랫폼 콘솔 설정
1. [네이버 클라우드 플랫폼](https://www.ncloud.com) 로그인
2. `Services > Application Services > Maps` 메뉴에서 이용 신청
3. `Application 등록` 클릭
   - **Service 선택**: `Web Dynamic Map` 체크 *(파이프라인 주소 좌표 변환까지 자동화하려면 `Geocoding` 추가 체크)*
   - **Web 서비스 URL**: 포트 번호 없이 호스트만 등록
     - 로컬 개발용: `http://localhost`, `http://127.0.0.1`
     - 배포 도메인: `https://your-domain.pages.dev`
4. 발급된 **Client ID** 복사

## 2. 로컬 웹앱에 적용
`web/.env` 파일을 만들고 아래 내용을 저장합니다:

```env
VITE_NAVER_MAP_CLIENT_ID=여기에_Client_ID_입력
```

앱은 자동으로 `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=...` 엔드포인트로 전환되며, 트레일러닝 지형도(`TERRAIN`) 레이어까지 모두 활성화됩니다.

## 3. GitHub Actions 자동 지오코딩 연동 (선택)
GitHub 저장소 `Settings > Secrets and variables > Actions`에 아래 2개 시크릿을 등록하면 매일 새벽 수집 시 신규 주소의 정확한 좌표를 네이버 Geocoding API로 자동 조회하고 `scraper/cache/geocode.json`에 영구 캐싱합니다.
- `NCP_MAPS_CLIENT_ID`
- `NCP_MAPS_CLIENT_SECRET`
