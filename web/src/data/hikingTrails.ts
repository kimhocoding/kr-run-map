import type { CourseData } from "../types/race";

export type HikingType = "mountain" | "trekking";
export type HikingDifficulty = "beginner" | "intermediate" | "advanced";

export interface HikingTrail {
  id: string;
  name: string;
  subtitle: string;
  type: HikingType;
  region: string;
  city: string;
  trailhead: string;
  lat: number;
  lng: number;
  distance_km: number;
  elevation_gain_m: number;
  max_elevation_m: number;
  duration_hours: number;
  duration_label: string;
  difficulty: HikingDifficulty;
  difficulty_label: string;
  badges: string[]; // e.g. ["100대 명산", "국립공원", "탐방예약제"]
  best_seasons: string[];
  parking_info: string;
  transit_info: string;
  reservation_required?: boolean;
  reservation_note?: string;
  summary: string;
  cover_theme: string;
  /** Waypoints [lat, lng, elevation_m, optional checkpoint label] */
  waypoints: [number, number, number, string?][];
}

export const DIFFICULTY_META: Record<
  HikingDifficulty,
  { label: string; bg: string; text: string; pinColor: string }
> = {
  beginner: {
    label: "초급",
    bg: "bg-[#e4f5ec]",
    text: "text-[#0d7a48]",
    pinColor: "#0d7a48",
  },
  intermediate: {
    label: "중급",
    bg: "bg-amber-50",
    text: "text-amber-800",
    pinColor: "#d97706",
  },
  advanced: {
    label: "상급",
    bg: "bg-[#fdecec]",
    text: "text-[#c92a2a]",
    pinColor: "#dc2626",
  },
};

export const HIKING_TRAILS: HikingTrail[] = [
  {
    id: "bukhansan-baegundae",
    name: "북한산 백운대 (북한산성 코스)",
    subtitle: "수도권 최고봉 화강암 암릉 대표 산행",
    type: "mountain",
    region: "서울",
    city: "은평구",
    trailhead: "북한산성 탐방지원센터",
    lat: 37.6563,
    lng: 126.9498,
    distance_km: 8.2,
    elevation_gain_m: 680,
    max_elevation_m: 836,
    duration_hours: 4.0,
    duration_label: "약 4시간",
    difficulty: "intermediate",
    difficulty_label: "중급",
    badges: ["100대 명산", "국립공원"],
    best_seasons: ["봄", "가을"],
    parking_info: "북한산성 제1·2공영주차장 (주말 오전 7시 이전 만차 빈번)",
    transit_info: "지하철 3호선 구파발역 1번 출구 → 704·34번 버스 (15분)",
    summary:
      "대서문과 보리사를 지나 위문(백운봉암문)을 거쳐 서울 최고봉 백운대(836m) 정상에 오르는 정통 코스입니다. 정상부 화강암 슬랩 구간은 와이어 로프가 설치되어 있어 장갑 착용을 권장합니다.",
    cover_theme: "forest",
    waypoints: [
      [37.6563, 126.9498, 155, "들머리 북한산성"],
      [37.6568, 126.9575, 240, "대서문"],
      [37.6572, 126.9688, 390, "보리사 갈림길"],
      [37.6584, 126.9762, 695, "위문 (백운봉암문)"],
      [37.6588, 126.9779, 836, "백운대 정상"],
      [37.6584, 126.9762, 695],
      [37.6568, 126.9575, 240],
      [37.6563, 126.9498, 155, "원점 복귀"],
    ],
  },
  {
    id: "gwanaksan-yeonjudae",
    name: "관악산 연주대 (서울대입구 코스)",
    subtitle: "도심 조망과 암릉 재미를 겸비한 남서울 대표 명산",
    type: "mountain",
    region: "서울",
    city: "관악구",
    trailhead: "관악산공원 입구 광장",
    lat: 37.4665,
    lng: 126.9476,
    distance_km: 7.4,
    elevation_gain_m: 560,
    max_elevation_m: 632,
    duration_hours: 3.5,
    duration_label: "약 3시간 30분",
    difficulty: "intermediate",
    difficulty_label: "초중급",
    badges: ["100대 명산", "도심 근교"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "관악산 공영주차장 또는 서울대 방문자 주차장 이용",
    transit_info: "신림선 관악산역 1번 출구 도보 5분 (최고 대중교통 접근성)",
    summary:
      "계곡길과 호수공원을 지나 연주암·연주대까지 오르는 관악산 표준 코스입니다. 암반 구간이 많아 접지력 좋은 등산화나 트레일화가 유리합니다.",
    cover_theme: "alpine",
    waypoints: [
      [37.4665, 126.9476, 110, "관악산역 들머리"],
      [37.4588, 126.9512, 185, "제2광장"],
      [37.4512, 126.9574, 340, "깔딱고개 초입"],
      [37.4455, 126.9618, 540, "연주암"],
      [37.4449, 126.9639, 632, "연주대 정상"],
      [37.4512, 126.9574, 340],
      [37.4665, 126.9476, 110, "하산 완료"],
    ],
  },
  {
    id: "cheonggyesan-maebong",
    name: "청계산 매봉 (원터골 코스)",
    subtitle: "초보자·아침 일출 산행의 정석, 강남권 최단 명산",
    type: "mountain",
    region: "서울",
    city: "서초구",
    trailhead: "청계산입구역 2번 출구 (원터골)",
    lat: 37.4472,
    lng: 127.0558,
    distance_km: 6.2,
    elevation_gain_m: 490,
    max_elevation_m: 582,
    duration_hours: 2.6,
    duration_label: "약 2시간 40분",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["100대 명산", "초보 추천"],
    best_seasons: ["봄", "여름", "가을", "겨울"],
    parking_info: "원터골 공영주차장 (주말 혼잡, 대중교통 추천)",
    transit_info: "신분당선 청계산입구역 2번 출구 도보 8분",
    summary:
      "정비된 나무 계단과 흙길이 조화를 이뤄 입문자도 부담 없이 오를 수 있습니다. 옥녀봉~깔딱고개~돌문바위를 지나 매봉 정상석에서 서울 남부 조망을 감상합니다.",
    cover_theme: "sunrise",
    waypoints: [
      [37.4472, 127.0558, 95, "원터골 들머리"],
      [37.4418, 127.0522, 210, "원터골 쉼터"],
      [37.4342, 127.0496, 370, "깔딱고개"],
      [37.4285, 127.0472, 515, "돌문바위"],
      [37.4264, 127.0458, 582, "매봉 정상"],
      [37.4342, 127.0496, 370],
      [37.4472, 127.0558, 95, "원점 복귀"],
    ],
  },
  {
    id: "inwangsan-fortress",
    name: "인왕산 한양도성 성곽길",
    subtitle: "경복궁·남산·북한산을 한눈에 담는 야경·일출 명소",
    type: "mountain",
    region: "서울",
    city: "종로구",
    trailhead: "사직공원 (단군성전 옆)",
    lat: 37.5761,
    lng: 126.9686,
    distance_km: 4.6,
    elevation_gain_m: 310,
    max_elevation_m: 338,
    duration_hours: 2.0,
    duration_label: "약 2시간",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["야경 명소", "초보 추천"],
    best_seasons: ["봄", "가을"],
    parking_info: "사직공원 공영주차장 (공간 협소, 지하철 권장)",
    transit_info: "지하철 3호선 경복궁역 1번 출구 도보 10분",
    summary:
      "한양도성 성곽을 따라 범바위와 인왕산 정상(338m)을 넘어 창의문·윤동주문학관으로 내려오는 도심 최고의 뷰 코스입니다.",
    cover_theme: "obsidian",
    waypoints: [
      [37.5761, 126.9686, 65, "사직공원"],
      [37.5812, 126.9625, 215, "범바위"],
      [37.5849, 126.9578, 338, "인왕산 정상"],
      [37.5904, 126.9635, 225, "기차바위 갈림길"],
      [37.5926, 126.9665, 130, "창의문 · 윤동주문학관"],
    ],
  },
  {
    id: "achasan-yongmasan",
    name: "아차산 ~ 용마산 한강 조망 능선",
    subtitle: "잠실 롯데타워와 한강이 펼쳐지는 초보 최애 능선",
    type: "mountain",
    region: "서울",
    city: "광진구",
    trailhead: "아차산 생태공원",
    lat: 37.5522,
    lng: 127.1016,
    distance_km: 6.8,
    elevation_gain_m: 390,
    max_elevation_m: 348,
    duration_hours: 2.5,
    duration_label: "약 2시간 30분",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["일출 명소", "초보 추천"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "아차산 생태공원 공영주차장",
    transit_info: "지하철 5호선 아차산역 2번 출구 도보 12분 → 하산 7호선 용마산역",
    summary:
      "고구려정과 해맞이광장을 거쳐 용마봉(348m)까지 완만하게 이어지는 능선 코스로, 러닝·패스트하이킹 입문 훈련에도 최적입니다.",
    cover_theme: "sunrise",
    waypoints: [
      [37.5522, 127.1016, 65, "아차산 생태공원"],
      [37.5608, 127.1032, 210, "고구려정"],
      [37.5685, 127.1014, 287, "아차산 해맞이광장"],
      [37.5742, 127.0958, 348, "용마봉 정상"],
      [37.5736, 127.0884, 80, "용마폭포공원"],
    ],
  },
  {
    id: "dobongsan-sinsundae",
    name: "도봉산 신선대 (도봉탐방지원센터)",
    subtitle: "자운봉·만장봉·선인봉 화강암 첨봉 파노라마",
    type: "mountain",
    region: "서울",
    city: "도봉구",
    trailhead: "도봉탐방지원센터",
    lat: 37.6894,
    lng: 127.0398,
    distance_km: 7.6,
    elevation_gain_m: 670,
    max_elevation_m: 726,
    duration_hours: 4.0,
    duration_label: "약 4시간",
    difficulty: "intermediate",
    difficulty_label: "중급",
    badges: ["100대 명산", "국립공원"],
    best_seasons: ["봄", "가을"],
    parking_info: "도봉산역 환승공영주차장 (넓고 저렴)",
    transit_info: "지하철 1·7호선 도봉산역 1번 출구 도보 10분",
    summary:
      "도봉서원과 마당바위를 지나 웅장한 자운봉 바로 옆 신선대(726m)에 오르는 코스입니다. 마당바위 위쪽 암릉 구간은 경치가 압도적입니다.",
    cover_theme: "alpine",
    waypoints: [
      [37.6894, 127.0398, 70, "도봉탐방지원센터"],
      [37.6928, 127.0285, 220, "천축사 갈림길"],
      [37.6952, 127.0218, 490, "마당바위"],
      [37.6986, 127.0158, 726, "신선대 정상"],
      [37.6952, 127.0218, 490],
      [37.6894, 127.0398, 70, "하산 완료"],
    ],
  },
  {
    id: "seoraksan-ulsanbawi",
    name: "설악산 울산바위 (소공원 코스)",
    subtitle: "동해 바다와 6개 화강암 봉우리가 압도하는 설악 대표 코스",
    type: "mountain",
    region: "강원",
    city: "속초시",
    trailhead: "설악산 소공원 매표소",
    lat: 38.1726,
    lng: 128.4859,
    distance_km: 7.6,
    elevation_gain_m: 650,
    max_elevation_m: 873,
    duration_hours: 3.7,
    duration_label: "약 3시간 40분",
    difficulty: "intermediate",
    difficulty_label: "초중급",
    badges: ["100대 명산", "국립공원"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "설악동 소공원 대형 주차장 (성수기 B·C지구 셔틀 운영)",
    transit_info: "속초시외버스터미널 → 7·7-1번 시내버스 종점 하차 (30분)",
    summary:
      "신흥사와 흔들바위(계조암)를 지나 808 철계단을 올라 울산바위 정상(873m)에 닿습니다. 정상에서는 속초 시내·동해·외설악 능선이 360도로 펼쳐집니다.",
    cover_theme: "sunrise",
    waypoints: [
      [38.1726, 128.4859, 225, "설악산 소공원"],
      [38.1778, 128.4782, 310, "신흥사"],
      [38.1912, 128.4724, 540, "계조암 · 흔들바위"],
      [38.1995, 128.4698, 873, "울산바위 정상"],
      [38.1912, 128.4724, 540],
      [38.1726, 128.4859, 225, "소공원 복귀"],
    ],
  },
  {
    id: "seoraksan-daecheongbong",
    name: "설악산 대청봉 (오색 최단 코스)",
    subtitle: "남한 제3고봉(1,708m) 최단 직등 정복 코스",
    type: "mountain",
    region: "강원",
    city: "양양군",
    trailhead: "남설악 오색탐방지원센터",
    lat: 38.0751,
    lng: 128.4488,
    distance_km: 10.0,
    elevation_gain_m: 1280,
    max_elevation_m: 1708,
    duration_hours: 6.5,
    duration_label: "약 6시간 30분",
    difficulty: "advanced",
    difficulty_label: "상급",
    badges: ["100대 명산", "국립공원", "고산"],
    best_seasons: ["여름", "가을"],
    parking_info: "오색그린야드 호텔 인근 공영주차장 (탐방소 도보 5분)",
    transit_info: "동서울터미널 → 오색 시외버스 정류장 하차",
    summary:
      "편도 5km 동안 1,200m 이상 꾸준히 치고 오르는 체력 집중형 코스입니다. 정상 대청봉(1,708m)에서는 공룡능선·천불동계곡·동해가 한눈에 들어옵니다.",
    cover_theme: "midnight",
    waypoints: [
      [38.0751, 128.4488, 460, "오색탐방지원센터"],
      [38.0912, 128.4544, 940, "설악폭포"],
      [38.1088, 128.4602, 1410, "제2쉼터"],
      [38.1194, 128.4655, 1708, "대청봉 정상"],
      [38.0912, 128.4544, 940],
      [38.0751, 128.4488, 460, "오색 하산"],
    ],
  },
  {
    id: "odaesan-birobong",
    name: "오대산 비로봉 (상원사 코스)",
    subtitle: "부드러운 육산 숲길과 적멸보궁이 어우러진 힐링 명산",
    type: "mountain",
    region: "강원",
    city: "평창군",
    trailhead: "상원사 주차장",
    lat: 37.7866,
    lng: 128.5647,
    distance_km: 7.0,
    elevation_gain_m: 640,
    max_elevation_m: 1563,
    duration_hours: 3.5,
    duration_label: "약 3시간 30분",
    difficulty: "intermediate",
    difficulty_label: "초중급",
    badges: ["100대 명산", "국립공원"],
    best_seasons: ["여름", "가을", "겨울"],
    parking_info: "상원사 주차장 (고도 920m 출발이라 체력 부담이 적음)",
    transit_info: "KTX 진부역 → 월정사·상원사행 농어촌버스 (35분)",
    summary:
      "해발 920m 상원사에서 출발해 중대사자암과 적멸보궁을 거쳐 비로봉(1,563m)까지 오르는 가장 효율적인 1,500m급 고산 산행 코스입니다.",
    cover_theme: "forest",
    waypoints: [
      [37.7866, 128.5647, 920, "상원사 들머리"],
      [37.7918, 128.5542, 1180, "적멸보궁"],
      [37.7955, 128.5431, 1563, "비로봉 정상"],
      [37.7918, 128.5542, 1180],
      [37.7866, 128.5647, 920, "상원사 복귀"],
    ],
  },
  {
    id: "taebaeksan-cheonjedan",
    name: "태백산 천제단 (유일사 원점회귀)",
    subtitle: "겨울 상고대와 주목 군락이 장관인 민족의 영산",
    type: "mountain",
    region: "강원",
    city: "태백시",
    trailhead: "유일사 탐방지원센터",
    lat: 37.1165,
    lng: 128.8942,
    distance_km: 8.4,
    elevation_gain_m: 660,
    max_elevation_m: 1567,
    duration_hours: 4.0,
    duration_label: "약 4시간",
    difficulty: "intermediate",
    difficulty_label: "초중급",
    badges: ["100대 명산", "국립공원", "설산 명소"],
    best_seasons: ["겨울", "봄"],
    parking_info: "유일사 주차장 (무료, 동계 눈꽃 시즌 오전 조기 도착 권장)",
    transit_info: "태백역·터미널 → 유일사 입구 버스 또는 택시 (20분)",
    summary:
      "경사가 완만한 임도와 숲길을 따라 장군봉·천제단(1,567m)까지 오릅니다. 1,500m급 고산 중 가장 안전하고 초보자도 겨울 설산에 도전하기 좋습니다.",
    cover_theme: "minimal",
    waypoints: [
      [37.1165, 128.8942, 910, "유일사 들머리"],
      [37.1058, 128.9052, 1270, "유일사 쉼터"],
      [37.0982, 128.9154, 1567, "장군봉 · 천제단"],
      [37.1058, 128.9052, 1270],
      [37.1165, 128.8942, 910, "유일사 복귀"],
    ],
  },
  {
    id: "chiaksan-birobong",
    name: "치악산 비로봉 (구룡사 사다리병창)",
    subtitle: "악산 특유의 급경사와 세 개의 돌탑이 맞이하는 정상",
    type: "mountain",
    region: "강원",
    city: "원주시",
    trailhead: "구룡탐방지원센터",
    lat: 37.3992,
    lng: 128.0518,
    distance_km: 11.4,
    elevation_gain_m: 960,
    max_elevation_m: 1288,
    duration_hours: 5.5,
    duration_label: "약 5시간 30분",
    difficulty: "advanced",
    difficulty_label: "상급",
    badges: ["100대 명산", "국립공원"],
    best_seasons: ["봄", "가을"],
    parking_info: "구룡사 제1·2주차장 (넓음)",
    transit_info: "KTX 원주역 → 41번 시내버스 구룡사 종점 (45분)",
    summary:
      "구룡사와 세렴폭포를 지나 치악산의 명물 사다리병창 급경사 능선을 올라 비로봉(1,288m) 돌탑에 도착하는 보람 가득한 산행 코스입니다.",
    cover_theme: "forest",
    waypoints: [
      [37.3992, 128.0518, 360, "구룡탐방지원센터"],
      [37.3848, 128.0528, 520, "세렴폭포"],
      [37.3725, 128.0545, 950, "사다리병창 능선"],
      [37.3652, 128.0558, 1288, "비로봉 정상"],
      [37.3848, 128.0528, 520],
      [37.3992, 128.0518, 360, "구룡사 복귀"],
    ],
  },
  {
    id: "sobaeksan-birobong",
    name: "소백산 비로봉 (삼가동 코스)",
    subtitle: "광활한 초원 능선과 봄 철쭉·겨울 상고대 명산",
    type: "mountain",
    region: "경북",
    city: "영주시",
    trailhead: "삼가탐방지원센터",
    lat: 36.9242,
    lng: 128.5042,
    distance_km: 11.0,
    elevation_gain_m: 890,
    max_elevation_m: 1439,
    duration_hours: 5.0,
    duration_label: "약 5시간",
    difficulty: "intermediate",
    difficulty_label: "중급",
    badges: ["100대 명산", "국립공원"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "삼가야영장 공영주차장",
    transit_info: "KTX 풍기역 → 택시 15분 또는 삼가리행 버스",
    summary:
      "비로사를 지나 탁 트인 초원 능선이 펼쳐지는 소백산 최고봉 비로봉(1,439m)까지 오릅니다. 정상 칼바람이 유명해 방풍 자켓 필수입니다.",
    cover_theme: "alpine",
    waypoints: [
      [36.9242, 128.5042, 540, "삼가탐방지원센터"],
      [36.9392, 128.4968, 790, "달밭골"],
      [36.9522, 128.4882, 1190, "양반바위"],
      [36.9574, 128.4852, 1439, "비로봉 정상"],
      [36.9392, 128.4968, 790],
      [36.9242, 128.5042, 540, "삼가동 복귀"],
    ],
  },
  {
    id: "woraksan-yeongbong",
    name: "월악산 영봉 (덕주사 코스)",
    subtitle: "충주호를 내려다보는 압도적 수직 암봉 & 철계단",
    type: "mountain",
    region: "충북",
    city: "제천시",
    trailhead: "덕주탐방지원센터",
    lat: 36.8632,
    lng: 128.1062,
    distance_km: 9.2,
    elevation_gain_m: 870,
    max_elevation_m: 1097,
    duration_hours: 5.0,
    duration_label: "약 5시간",
    difficulty: "advanced",
    difficulty_label: "상급",
    badges: ["100대 명산", "국립공원"],
    best_seasons: ["봄", "가을"],
    parking_info: "덕주사 공영주차장 (무료)",
    transit_info: "충주시외버스터미널 → 송계·덕주사 방면 버스",
    summary:
      "덕주산성과 마애불을 지나 송계삼거리~영봉(1,097m) 직벽 철계단에 오릅니다. 정상에서 바라보는 충주호와 백두대간 조망이 일품입니다.",
    cover_theme: "obsidian",
    waypoints: [
      [36.8632, 128.1062, 240, "덕주탐방지원센터"],
      [36.8732, 128.1054, 480, "마애불"],
      [36.8818, 128.1048, 860, "송계삼거리"],
      [36.8861, 128.1052, 1097, "영봉 정상"],
      [36.8732, 128.1054, 480],
      [36.8632, 128.1062, 240, "덕주사 복귀"],
    ],
  },
  {
    id: "gyeryongsan-gwaneumbong",
    name: "계룡산 관음봉 ~ 삼불봉 (동학사 원점)",
    subtitle: "충청권 최고 인기 자연성능 암릉 원점회귀 코스",
    type: "mountain",
    region: "충남",
    city: "공주시",
    trailhead: "동학사 탐방지원센터",
    lat: 36.3578,
    lng: 127.2248,
    distance_km: 9.6,
    elevation_gain_m: 720,
    max_elevation_m: 766,
    duration_hours: 4.5,
    duration_label: "약 4시간 30분",
    difficulty: "intermediate",
    difficulty_label: "중급",
    badges: ["100대 명산", "국립공원"],
    best_seasons: ["봄", "가을"],
    parking_info: "동학사 대형 주차장 (주차 편리)",
    transit_info: "대전 유성온천역 → 107번 시내버스 동학사 종점 (30분)",
    summary:
      "은선폭포~관음봉(766m)~자연성능~삼불봉~남매탑을 잇는 충청권 최고 명품 루프 코스입니다. 자연성능 능선 뷰가 백미입니다.",
    cover_theme: "sunrise",
    waypoints: [
      [36.3578, 127.2248, 195, "동학사 입구"],
      [36.3468, 127.2112, 410, "은선폭포"],
      [36.3408, 127.2055, 766, "관음봉 정상"],
      [36.3485, 127.2038, 725, "삼불봉"],
      [36.3522, 127.2135, 510, "남매탑"],
      [36.3578, 127.2248, 195, "동학사 원점"],
    ],
  },
  {
    id: "jirisan-cheonwangbong",
    name: "지리산 천왕봉 (중산리 최단 코스)",
    subtitle: "내륙 최고봉(1,915m) 장엄한 운해와 일출의 성지",
    type: "mountain",
    region: "경남",
    city: "산청군",
    trailhead: "중산리 탐방안내소",
    lat: 35.3016,
    lng: 127.7478,
    distance_km: 10.8,
    elevation_gain_m: 1310,
    max_elevation_m: 1915,
    duration_hours: 6.5,
    duration_label: "약 6시간 30분",
    difficulty: "advanced",
    difficulty_label: "상급",
    badges: ["100대 명산", "국립공원", "내륙 최고봉"],
    best_seasons: ["봄", "여름", "가을"],
    parking_info: "중산리 대형 공영주차장 (탐방안내소까지 셔틀버스 운행)",
    transit_info: "진주시외버스터미널 → 중산리행 시외버스 (1시간)",
    summary:
      "칼바위~로타리대피소(법계사)~개선문을 거쳐 대한민국 내륙 최고봉 천왕봉(1,915m)에 오르는 대표 당일 산행 코스입니다.",
    cover_theme: "midnight",
    waypoints: [
      [35.3016, 127.7478, 610, "중산리 탐방안내소"],
      [35.3125, 127.7402, 890, "칼바위"],
      [35.3248, 127.7344, 1450, "로타리대피소"],
      [35.3369, 127.7306, 1915, "천왕봉 정상"],
      [35.3248, 127.7344, 1450],
      [35.3016, 127.7478, 610, "중산리 복귀"],
    ],
  },
  {
    id: "jirisan-nogodan",
    name: "지리산 노고단 (성삼재 코스)",
    subtitle: "누구나 1,500m 구름 위 능선을 걷는 지리산 입문 코스",
    type: "mountain",
    region: "전남",
    city: "구례군",
    trailhead: "성삼재 휴게소 주차장",
    lat: 35.2912,
    lng: 127.5326,
    distance_km: 9.4,
    elevation_gain_m: 430,
    max_elevation_m: 1507,
    duration_hours: 3.0,
    duration_label: "약 3시간",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["국립공원", "탐방예약제", "초보 추천"],
    best_seasons: ["여름", "가을"],
    parking_info: "성삼재 주차장 (해발 1,090m, 주말 조기 만차 주의)",
    transit_info: "구례구역 → 구례터미널 → 성삼재행 군내버스",
    reservation_required: true,
    reservation_note: "노고단 고개~정상 구간은 국립공원 예약시스템 사전 예약 필수",
    summary:
      "성삼재(1,090m)에서 완만한 임도를 따라 노고단대피소와 노고단 정상(1,507m)까지 오릅니다. 여름 원추리 군락과 운해가 장관입니다.",
    cover_theme: "alpine",
    waypoints: [
      [35.2912, 127.5326, 1090, "성삼재 주차장"],
      [35.2932, 127.5295, 1340, "노고단 대피소"],
      [35.2929, 127.5335, 1440, "노고단 고개"],
      [35.2933, 127.5318, 1507, "노고단 정상"],
      [35.2912, 127.5326, 1090, "성삼재 복귀"],
    ],
  },
  {
    id: "deogyusan-hyangjeokbong",
    name: "덕유산 향적봉 (백련사 코스)",
    subtitle: "무주구천동 계곡과 겨울 눈꽃 터널이 아름다운 고산",
    type: "mountain",
    region: "전북",
    city: "무주군",
    trailhead: "삼공탐방지원센터 (구천동)",
    lat: 35.8998,
    lng: 127.7775,
    distance_km: 11.8,
    elevation_gain_m: 860,
    max_elevation_m: 1614,
    duration_hours: 5.0,
    duration_label: "약 5시간",
    difficulty: "intermediate",
    difficulty_label: "중급",
    badges: ["100대 명산", "국립공원", "설산 명소"],
    best_seasons: ["여름", "가을", "겨울"],
    parking_info: "구천동 공영주차장 (무료)",
    transit_info: "무주공용버스터미널 → 구천동행 농어촌버스 (40분)",
    summary:
      "청정한 구천동 계곡 어사길과 백련사를 지나 향적봉(1,614m)에 오릅니다. 무주덕유산리조트 곤돌라를 연계하면 초보자도 쉽게 정상에 닿을 수 있습니다.",
    cover_theme: "minimal",
    waypoints: [
      [35.8998, 127.7775, 760, "삼공탐방지원센터"],
      [35.8758, 127.7634, 940, "백련사"],
      [35.8598, 127.7465, 1614, "향적봉 정상"],
      [35.8758, 127.7634, 940],
      [35.8998, 127.7775, 760, "구천동 복귀"],
    ],
  },
  {
    id: "mudeungsan-seoseokdae",
    name: "무등산 서석대 (증심사 ~ 중머리재)",
    subtitle: "유네스코 세계지질공원 주상절리대 웅장한 파노라마",
    type: "mountain",
    region: "광주",
    city: "동구",
    trailhead: "증심사 탐방지원센터",
    lat: 35.1342,
    lng: 126.9605,
    distance_km: 11.2,
    elevation_gain_m: 920,
    max_elevation_m: 1100,
    duration_hours: 5.0,
    duration_label: "약 5시간",
    difficulty: "intermediate",
    difficulty_label: "중급",
    badges: ["100대 명산", "국립공원", "유네스코 지질공원"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "증심사 공영주차장",
    transit_info: "광주송정역/터미널 → 시내버스 증심사 종점",
    summary:
      "증심사~당산나무~중머리재~장불재를 거쳐 거대한 돌병풍 서석대(1,100m)와 입석대에 오르는 호남권 대표 산행 코스입니다.",
    cover_theme: "sunrise",
    waypoints: [
      [35.1342, 126.9605, 190, "증심사 들머리"],
      [35.1282, 126.9794, 580, "중머리재"],
      [35.1258, 126.9922, 910, "장불재"],
      [35.1342, 126.9905, 1100, "서석대 정상"],
      [35.1282, 126.9794, 580],
      [35.1342, 126.9605, 190, "증심사 복귀"],
    ],
  },
  {
    id: "yeongnam-alps-ganwol",
    name: "영남알프스 간월재 ~ 신불산 억새능선",
    subtitle: "끝없이 펼쳐진 억새 평원과 1,000m 고산 능선",
    type: "mountain",
    region: "울산",
    city: "울주군",
    trailhead: "영남알프스 복합웰컴센터",
    lat: 35.554,
    lng: 129.069,
    distance_km: 12.6,
    elevation_gain_m: 950,
    max_elevation_m: 1159,
    duration_hours: 5.5,
    duration_label: "약 5시간 30분",
    difficulty: "intermediate",
    difficulty_label: "중급",
    badges: ["100대 명산", "억새 명소"],
    best_seasons: ["가을", "봄"],
    parking_info: "영남알프스 복합웰컴센터 대형 무료주차장",
    transit_info: "KTX 울산역 → 323번 버스 등억온천단지 하차 (20분)",
    summary:
      "홍류폭포를 지나 간월재(900m) 억새평원과 신불산 정상(1,159m)을 밟고 임도로 하산하는 영남권 최고 인기 산행·트레일 코스입니다.",
    cover_theme: "alpine",
    waypoints: [
      [35.554, 129.069, 240, "복합웰컴센터"],
      [35.5562, 129.0568, 430, "홍류폭포"],
      [35.5625, 129.044, 900, "간월재 억새평원"],
      [35.545, 129.0475, 1159, "신불산 정상"],
      [35.5625, 129.044, 900],
      [35.554, 129.069, 240, "원점 복귀"],
    ],
  },
  {
    id: "geumjeongsan-godangbong",
    name: "금정산 고당봉 (범어사 코스)",
    subtitle: "부산 최고봉(801m)과 천년고찰 범어사를 잇는 명산",
    type: "mountain",
    region: "부산",
    city: "금정구",
    trailhead: "범어사 매표소 입구",
    lat: 35.2836,
    lng: 129.0672,
    distance_km: 7.2,
    elevation_gain_m: 550,
    max_elevation_m: 801,
    duration_hours: 3.3,
    duration_label: "약 3시간 20분",
    difficulty: "intermediate",
    difficulty_label: "초중급",
    badges: ["100대 명산", "부산 최고봉"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "범어사 공영주차장",
    transit_info: "부산 1호선 범어사역 5·7번 출구 → 90번 순환버스 (15분)",
    summary:
      "범어사에서 북문(금정산성)을 거쳐 고당봉(801m) 정상에 오릅니다. 동래·해운대·낙동강 하구까지 시원하게 트인 조망이 매력적입니다.",
    cover_theme: "forest",
    waypoints: [
      [35.2836, 129.0672, 260, "범어사 들머리"],
      [35.2782, 129.0548, 570, "금정산성 북문"],
      [35.2856, 129.0504, 801, "고당봉 정상"],
      [35.2782, 129.0548, 570],
      [35.2836, 129.0672, 260, "범어사 복귀"],
    ],
  },
  {
    id: "hallasan-baengnokdam",
    name: "한라산 백록담 (성판악 → 관음사 종주)",
    subtitle: "대한민국 최고봉(1,947m) 화산 분화구 버킷리스트 종주",
    type: "mountain",
    region: "제주",
    city: "제주시",
    trailhead: "성판악 탐방안내소",
    lat: 33.3852,
    lng: 126.619,
    distance_km: 18.3,
    elevation_gain_m: 1210,
    max_elevation_m: 1947,
    duration_hours: 8.5,
    duration_label: "약 8시간 30분",
    difficulty: "advanced",
    difficulty_label: "상급",
    badges: ["100대 명산", "국립공원", "탐방예약제"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "성판악 주차장 극혼잡 → 제주국제대 환승주차장 + 281번 버스 추천",
    transit_info: "제주시외버스터미널 → 281번 성판악 하차 / 관음사 하산 후 475번",
    reservation_required: true,
    reservation_note: "한라산 탐방예약시스템(visithalla.jeju.go.kr) 사전 예약 필수",
    summary:
      "성판악(750m)에서 진달래밭대피소를 거쳐 백록담 정상(1,947m)을 밟고, 용진각·삼각봉 계곡 절경이 펼쳐지는 관음사 코스로 하산하는 대한민국 최고의 원데이 종주입니다.",
    cover_theme: "midnight",
    waypoints: [
      [33.3852, 126.619, 750, "성판악 들머리"],
      [33.3752, 126.5788, 1220, "사라오름 입구"],
      [33.3688, 126.5542, 1500, "진달래밭 대피소"],
      [33.3617, 126.5292, 1947, "백록담 정상"],
      [33.3748, 126.5356, 1500, "삼각봉 대피소"],
      [33.3945, 126.5442, 975, "탐라계곡"],
      [33.4215, 126.5495, 620, "관음사 야영장 하산"],
    ],
  },
  {
    id: "hallasan-witseoreum",
    name: "한라산 윗세오름 (영실 → 어리목 코스)",
    subtitle: "영실기암·선작지왓 고원 평원이 압도하는 예약 불필요 명코스",
    type: "mountain",
    region: "제주",
    city: "서귀포시",
    trailhead: "영실탐방로 주차장",
    lat: 33.3478,
    lng: 126.4962,
    distance_km: 8.4,
    elevation_gain_m: 580,
    max_elevation_m: 1700,
    duration_hours: 3.7,
    duration_label: "약 3시간 40분",
    difficulty: "intermediate",
    difficulty_label: "초중급",
    badges: ["국립공원", "예약 불필요", "최고 경관"],
    best_seasons: ["봄", "여름", "가을", "겨울"],
    parking_info: "영실 매표소~윗주차장 (승용차 진입 가능, 주말 조기 만차)",
    transit_info: "제주시외버스터미널 → 240번 버스 영실 매표소 하차",
    summary:
      "탐방 예약 없이 한라산 1,700m 고원 지대를 만끽할 수 있는 코스입니다. 병풍바위·영실기암과 한라산 남벽을 정면으로 바라보며 선작지왓 평원을 걷습니다.",
    cover_theme: "alpine",
    waypoints: [
      [33.3478, 126.4962, 1280, "영실 주차장"],
      [33.3542, 126.5048, 1550, "병풍바위 정상"],
      [33.3618, 126.518, 1700, "윗세오름 대피소"],
      [33.3752, 126.5065, 1380, "만세동산"],
      [33.3924, 126.4945, 970, "어리목 탐방안내소"],
    ],
  },
  {
    id: "jeju-saryeoni-forest",
    name: "제주 사려니숲길 ~ 붉은오름 트래킹",
    subtitle: "삼나무 숲과 화산송이 흙길을 걷는 제주 대표 힐링 숲 트래킹",
    type: "trekking",
    region: "제주",
    city: "제주시",
    trailhead: "사려니숲길 붉은오름 입구",
    lat: 33.4079,
    lng: 126.6425,
    distance_km: 11.5,
    elevation_gain_m: 240,
    max_elevation_m: 590,
    duration_hours: 3.5,
    duration_label: "약 3시간 30분",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["둘레길·숲길", "초보 추천"],
    best_seasons: ["봄", "여름", "가을", "겨울"],
    parking_info: "붉은오름 입구 공영주차장 (무료)",
    transit_info: "제주시외버스터미널 → 211·212·231번 버스 사려니숲길 하차",
    summary:
      "울창한 삼나무·편백나무 숲속 평탄한 화산송이 길을 따라 걷는 대표 숲 트래킹 코스입니다. 비 오는 날 안개 낀 분위기도 환상적입니다.",
    cover_theme: "forest",
    waypoints: [
      [33.4079, 126.6425, 480, "붉은오름 입구"],
      [33.4182, 126.6318, 520, "미로숲 쉼터"],
      [33.4288, 126.6252, 570, "월든삼거리"],
      [33.4182, 126.6318, 520],
      [33.4079, 126.6425, 480, "원점 복귀"],
    ],
  },
  {
    id: "jeju-olle-7",
    name: "제주 올레 7코스 (외돌개 ~ 월평 해안)",
    subtitle: "범섬·주상절리·현무암 해안 절벽을 따라 걷는 올레 최고 인기 코스",
    type: "trekking",
    region: "제주",
    city: "서귀포시",
    trailhead: "제주올레 여행자센터 (서귀포)",
    lat: 33.2448,
    lng: 126.5592,
    distance_km: 17.6,
    elevation_gain_m: 290,
    max_elevation_m: 95,
    duration_hours: 5.0,
    duration_label: "약 5시간",
    difficulty: "beginner",
    difficulty_label: "초중급",
    badges: ["제주 올레길", "해안 트래킹"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "외돌개 공영주차장 또는 제주올레 여행자센터 인근",
    transit_info: "서귀포 시내버스 외돌개·법환포구·월평마을 수시 연결",
    summary:
      "외돌개에서 시작해 돔베낭골, 법환포구, 강정천, 월평아왜낭목까지 남쪽 바다와 한라산을 동시에 보며 걷는 제주 올레길의 상징 코스입니다.",
    cover_theme: "alpine",
    waypoints: [
      [33.2448, 126.5592, 35, "올레 여행자센터"],
      [33.2392, 126.5458, 45, "외돌개"],
      [33.2368, 126.5125, 22, "법환포구"],
      [33.2315, 126.4792, 38, "강정천"],
      [33.2408, 126.4585, 65, "월평 아왜낭목 종점"],
    ],
  },
  {
    id: "busan-galmaetgil-haeundae",
    name: "부산 갈맷길 (동백섬 ~ 청사포 ~ 송정)",
    subtitle: "해운대 바다·달맞이 문탠로드·해안열차 풍경의 힐링 트래킹",
    type: "trekking",
    region: "부산",
    city: "해운대구",
    trailhead: "동백섬 누리마루 입구",
    lat: 35.1544,
    lng: 129.1528,
    distance_km: 9.2,
    elevation_gain_m: 160,
    max_elevation_m: 112,
    duration_hours: 3.0,
    duration_label: "약 3시간",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["갈맷길", "해안 트래킹", "초보 추천"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "동백공원 공영주차장 (해운대역 대중교통 추천)",
    transit_info: "부산 2호선 동백역 1번 출구 도보 10분",
    summary:
      "동백섬 해안 산책로에서 해운대 해변, 미포 블루라인파크, 달맞이고개 문탠로드, 청사포 다릿돌전망대를 거쳐 송정까지 잇는 바다 뷰 트래킹입니다.",
    cover_theme: "minimal",
    waypoints: [
      [35.1544, 129.1528, 18, "동백섬 누리마루"],
      [35.1587, 129.1604, 8, "해운대 해수욕장"],
      [35.1598, 129.1765, 82, "달맞이 문탠로드"],
      [35.1618, 129.1912, 24, "청사포 전망대"],
      [35.1785, 129.1994, 12, "송정 해수욕장"],
    ],
  },
  {
    id: "daegwallyeong-seonjaryeong",
    name: "대관령 선자령 능선 트래킹",
    subtitle: "풍력발전기와 광활한 초원, 국내 백패킹·트래킹 1번지",
    type: "trekking",
    region: "강원",
    city: "평창군",
    trailhead: "대관령 휴게소 (구 고속도로)",
    lat: 37.6884,
    lng: 128.7532,
    distance_km: 11.2,
    elevation_gain_m: 390,
    max_elevation_m: 1157,
    duration_hours: 3.5,
    duration_label: "약 3시간 30분",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["백패킹 성지", "초보 추천", "설산 명소"],
    best_seasons: ["여름", "가을", "겨울"],
    parking_info: "대관령 휴게소 대형 무료주차장 (해발 840m 출발)",
    transit_info: "KTX 진부역/강릉역 → 횡계터미널 → 택시 10분",
    summary:
      "해발 840m 대관령 휴게소에서 출발해 백두대간 부드러운 능선을 따라 거대한 풍력발전기가 늘어선 선자령(1,157m)까지 오르는 대한민국 대표 능선 트래킹입니다.",
    cover_theme: "minimal",
    waypoints: [
      [37.6884, 128.7532, 840, "대관령 휴게소"],
      [37.7015, 128.7518, 970, "국사성황당"],
      [37.7168, 128.7512, 1080, "풍력발전기 능선"],
      [37.7285, 128.7524, 1157, "선자령 정상"],
      [37.7082, 128.7458, 960, "계곡 순환길"],
      [37.6884, 128.7532, 840, "휴게소 원점"],
    ],
  },
  {
    id: "namhansanseong-loop",
    name: "남한산성 성곽 일주 트래킹 (제4코스)",
    subtitle: "유네스코 세계유산 성곽을 따라 걷는 수도권 명품 역사 숲길",
    type: "trekking",
    region: "경기",
    city: "광주시",
    trailhead: "남한산성 로터리 (산성종로)",
    lat: 37.4792,
    lng: 127.1818,
    distance_km: 8.8,
    elevation_gain_m: 380,
    max_elevation_m: 497,
    duration_hours: 3.0,
    duration_label: "약 3시간",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["유네스코 유산", "둘레길·숲길", "초보 추천"],
    best_seasons: ["봄", "가을", "겨울"],
    parking_info: "남한산성 중앙주차장 (주말 오전 혼잡, 8호선 산성역 버스 추천)",
    transit_info: "지하철 8호선 산성역 2번 출구 → 9번·9-1번 버스 (15분)",
    summary:
      "북문~서문~수어장대~남문~동장대터를 성곽 따라 한 바퀴 도는 코스입니다. 서문 전망대에서는 서울 잠실·남산까지 한눈에 보입니다.",
    cover_theme: "sunrise",
    waypoints: [
      [37.4792, 127.1818, 340, "산성 로터리"],
      [37.4848, 127.1812, 410, "북문 (전승문)"],
      [37.4814, 127.1712, 465, "서문 · 수어장대"],
      [37.4718, 127.1785, 420, "남문 (지화문)"],
      [37.4776, 127.1932, 497, "동장대터"],
      [37.4792, 127.1818, 340, "로터리 원점"],
    ],
  },
  {
    id: "bukhansan-dulle-cloud",
    name: "북한산 둘레길 (구름정원길 ~ 마실길)",
    subtitle: "하늘 다리 데크와 평창동 숲길을 잇는 도심 트래킹",
    type: "trekking",
    region: "서울",
    city: "은평구",
    trailhead: "불광역 · 구름정원길 입구",
    lat: 37.6194,
    lng: 126.9355,
    distance_km: 8.5,
    elevation_gain_m: 270,
    max_elevation_m: 245,
    duration_hours: 3.0,
    duration_label: "약 3시간",
    difficulty: "beginner",
    difficulty_label: "초급",
    badges: ["둘레길·숲길", "국립공원", "초보 추천"],
    best_seasons: ["봄", "여름", "가을"],
    parking_info: "진관사 공영주차장 또는 불광역 대중교통 이용",
    transit_info: "지하철 3·6호선 불광역 2번 출구 도보 12분",
    summary:
      "북한산 자락을 따라 60m 길이의 하늘다리 스카이워크와 진관사 숲길을 여유롭게 걷는 힐링 트래킹 구간입니다.",
    cover_theme: "forest",
    waypoints: [
      [37.6194, 126.9355, 110, "구름정원길 입구"],
      [37.6285, 126.9412, 210, "하늘다리 전망대"],
      [37.6388, 126.9445, 175, "진관사 입구"],
      [37.6492, 126.9482, 145, "마실길 종점"],
    ],
  },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, a)));
}

/** Generate smooth CourseData (with elevation profile & checkpoints) for any HikingTrail. */
export function buildHikingCourseData(trail: HikingTrail): CourseData {
  const pts: [number, number, number, number][] = [];
  const checkpoints: CourseData["checkpoints"] = [];
  const wps = trail.waypoints;
  const stepsPerSeg = 10;

  let rawDist = 0;
  const rawPoints: [number, number, number, number][] = [];

  for (let i = 0; i < wps.length - 1; i++) {
    const [lat1, lng1, ele1, label1] = wps[i];
    const [lat2, lng2, ele2] = wps[i + 1];

    if (label1) {
      checkpoints.push({ name: label1, km: Number(rawDist.toFixed(1)), lat: lat1, lng: lng1 });
    }

    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const wobble = Math.sin(t * Math.PI) * 0.0005 * (i % 2 === 0 ? 1 : -1);
      const lat = lat1 + (lat2 - lat1) * t + wobble;
      const lng = lng1 + (lng2 - lng1) * t - wobble * 0.7;
      const undul = Math.sin(t * Math.PI * 2) * Math.min(12, Math.abs(ele2 - ele1) * 0.08 + 2);
      const ele = Math.max(5, ele1 + (ele2 - ele1) * t + undul);

      if (rawPoints.length > 0) {
        const prev = rawPoints[rawPoints.length - 1];
        rawDist += haversineKm(prev[0], prev[1], lat, lng);
      }
      rawPoints.push([lat, lng, ele, rawDist]);
    }
  }

  const last = wps[wps.length - 1];
  if (rawPoints.length > 0) {
    const prev = rawPoints[rawPoints.length - 1];
    rawDist += haversineKm(prev[0], prev[1], last[0], last[1]);
  }
  rawPoints.push([last[0], last[1], last[2], rawDist]);
  if (last[3]) {
    checkpoints.push({ name: last[3], km: Number(rawDist.toFixed(1)), lat: last[0], lng: last[1] });
  }

  // Scale cumulative km so total_km matches official trail distance cleanly
  const scale = rawDist > 0.1 ? trail.distance_km / rawDist : 1;
  let minEle = Infinity;
  let maxEle = -Infinity;
  let loss = 0;

  for (let i = 0; i < rawPoints.length; i++) {
    const [lat, lng, ele, d] = rawPoints[i];
    const km = Number((d * scale).toFixed(2));
    pts.push([Number(lat.toFixed(5)), Number(lng.toFixed(5)), Math.round(ele), km]);
    if (ele < minEle) minEle = ele;
    if (ele > maxEle) maxEle = ele;
    if (i > 0 && rawPoints[i][2] < rawPoints[i - 1][2]) {
      loss += rawPoints[i - 1][2] - rawPoints[i][2];
    }
  }

  for (const cp of checkpoints) {
    cp.km = Number((cp.km * scale).toFixed(1));
  }

  return {
    course_id: trail.id,
    basis: "current_year",
    total_km: trail.distance_km,
    elevation_gain_m: trail.elevation_gain_m,
    elevation_loss_m: Math.round(loss),
    max_elevation_m: trail.max_elevation_m,
    min_elevation_m: Math.round(minEle === Infinity ? 0 : minEle),
    points: pts,
    checkpoints,
  };
}

/** Generate & download a standard GPX 1.1 file for the selected hiking trail. */
export function downloadHikingGpx(trail: HikingTrail, course: CourseData): void {
  const trkpts = course.points
    .map(
      ([lat, lng, ele]) =>
        `      <trkpt lat="${lat}" lon="${lng}"><ele>${ele}</ele></trkpt>`
    )
    .join("\n");
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="RunMap Korea Hiking Hub" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${trail.name}</name></metadata>
  <trk>
    <name>${trail.name}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;
  const blob = new Blob([gpx], { type: "application/gpx+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${trail.id}.gpx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
