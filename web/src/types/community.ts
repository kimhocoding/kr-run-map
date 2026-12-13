export type ActivityType = "running" | "trail" | "hiking" | "trekking";

export type CommunityEventStatus = "open" | "cancelled" | "completed";
export type RsvpStatus = "confirmed" | "pending" | "waitlist" | "cancelled";

export interface UserProfile {
  id: string;
  email?: string | null;
  display_name: string;
  avatar_url?: string | null;
  bio?: string | null;
  preferred_pace?: string | null;
  home_region?: string | null;
  pr_summary?: string | null;
  instagram_handle?: string | null;
  strava_url?: string | null;
  is_demo?: boolean;
}

export interface EventRsvp {
  id: string;
  event_id: string;
  user_id: string;
  status: RsvpStatus;
  note: string;
  checked_in: boolean;
  created_at: string;
  user?: UserProfile;
}

export interface CommunityEvent {
  id: string;
  host_id: string;
  host?: UserProfile;
  title: string;
  activity_type: ActivityType;
  status: CommunityEventStatus;
  start_at: string; // ISO string
  end_at?: string | null;
  region: string; // 시·도 (서울, 경기, 강원, ...)
  city: string;
  venue: string;
  lat: number;
  lng: number;
  distance_km?: number | null;
  elevation_gain_m?: number | null;
  pace_or_level?: string | null;
  capacity: number;
  require_approval: boolean;
  fee_krw: number;
  description: string;
  open_chat_url?: string | null;
  cover_theme: string;
  cover_image_url?: string | null;
  created_at: string;
  rsvps: EventRsvp[];
}

export interface CreateCommunityEventInput {
  title: string;
  activity_type: ActivityType;
  start_at: string;
  end_at?: string | null;
  region: string;
  city: string;
  venue: string;
  lat: number;
  lng: number;
  distance_km?: number | null;
  elevation_gain_m?: number | null;
  pace_or_level?: string | null;
  capacity: number;
  require_approval: boolean;
  fee_krw: number;
  description: string;
  open_chat_url?: string | null;
  cover_theme: string;
  cover_image_url?: string | null;
}

export interface ActivityMeta {
  id: ActivityType;
  label: string;
  shortLabel: string;
  enLabel: string;
  pinColor: string;
  badgeBg: string;
  badgeText: string;
  defaultTheme: string;
  pacePlaceholder: string;
}

export const ACTIVITY_META: Record<ActivityType, ActivityMeta> = {
  running: {
    id: "running",
    label: "러닝",
    shortLabel: "러닝",
    enLabel: "ROAD RUN",
    pinColor: "#2d4239",
    badgeBg: "bg-[#efe8dc]",
    badgeText: "text-[#7c5225]",
    defaultTheme: "midnight",
    pacePlaceholder: "예: 5:30/km · 조깅 페이스",
  },
  trail: {
    id: "trail",
    label: "트레일러닝",
    shortLabel: "트레일",
    enLabel: "TRAIL RUN",
    pinColor: "#21382e",
    badgeBg: "bg-[#e6ece9]",
    badgeText: "text-[#21382e]",
    defaultTheme: "forest",
    pacePlaceholder: "예: 중급 · 업힐 파워하이킹",
  },
  hiking: {
    id: "hiking",
    label: "하이킹",
    shortLabel: "하이킹",
    enLabel: "HIKING",
    pinColor: "#7c5225",
    badgeBg: "bg-[#efe8dc]",
    badgeText: "text-[#7c5225]",
    defaultTheme: "sunrise",
    pacePlaceholder: "예: 초중급 · 천천히 정상 인증",
  },
  trekking: {
    id: "trekking",
    label: "트래킹",
    shortLabel: "트래킹",
    enLabel: "TREKKING",
    pinColor: "#364b52",
    badgeBg: "bg-[#e7eef0]",
    badgeText: "text-[#2b4047]",
    defaultTheme: "alpine",
    pacePlaceholder: "예: 둘레길 여유 페이스 · 왕복 3시간",
  },
};

export interface CoverTheme {
  id: string;
  name: string;
  bg: string;
  accent: string;
  text: string;
  muted: string;
}

export const COVER_THEMES: CoverTheme[] = [
  {
    id: "alpine",
    name: "알파인 슬레이트",
    bg: "linear-gradient(150deg, #364b52 0%, #24353b 55%, #1c282d 100%)",
    accent: "#cfe3e8",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.78)",
  },
  {
    id: "forest",
    name: "딥 모스 포레스트",
    bg: "linear-gradient(150deg, #2b3b33 0%, #223029 52%, #17211c 100%)",
    accent: "#cfe0d6",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.78)",
  },
  {
    id: "midnight",
    name: "로우 스톤",
    bg: "linear-gradient(150deg, #4e4a41 0%, #37342e 55%, #272520 100%)",
    accent: "#e8dfd1",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.78)",
  },
  {
    id: "sunrise",
    name: "능선 어스",
    bg: "linear-gradient(150deg, #6e4a32 0%, #4e3322 52%, #2c1d13 100%)",
    accent: "#f0d9c2",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.8)",
  },
  {
    id: "minimal",
    name: "스톤 페이퍼",
    bg: "linear-gradient(150deg, #f2f0ea 0%, #e7e4dc 55%, #dad6cc 100%)",
    accent: "#2d4239",
    text: "#171816",
    muted: "rgba(23,24,22,0.68)",
  },
  {
    id: "obsidian",
    name: "옵시디언 스톤",
    bg: "linear-gradient(150deg, #282a27 0%, #1c1e1c 55%, #121312 100%)",
    accent: "#dedcd6",
    text: "#ffffff",
    muted: "rgba(255,255,255,0.72)",
  },
];

export interface QuickSpotPreset {
  label: string;
  region: string;
  city: string;
  venue: string;
  lat: number;
  lng: number;
}

export const QUICK_SPOT_PRESETS: QuickSpotPreset[] = [
  { label: "반포한강공원", region: "서울", city: "서초구", venue: "반포한강공원 달빛광장", lat: 37.5103, lng: 126.996 },
  { label: "남산 북측순환로", region: "서울", city: "중구", venue: "남산 국립극장 앞 (북측순환로 입구)", lat: 37.5529, lng: 127.0005 },
  { label: "여의도한강공원", region: "서울", city: "영등포구", venue: "여의도한강공원 물빛광장", lat: 37.5284, lng: 126.9328 },
  { label: "북한산성 입구", region: "서울", city: "은평구", venue: "북한산성 탐방지원센터", lat: 37.6563, lng: 126.9498 },
  { label: "관악산 서울대입구", region: "서울", city: "관악구", venue: "관악산 공원 입구 광장", lat: 37.4665, lng: 126.9476 },
  { label: "청계산 원터골", region: "서울", city: "서초구", venue: "청계산입구역 2번 출구 (원터골)", lat: 37.4472, lng: 127.0558 },
  { label: "광교호수공원", region: "경기", city: "수원시", venue: "광교호수공원 어반레비", lat: 37.2836, lng: 127.0655 },
  { label: "강릉 경포해변", region: "강원", city: "강릉시", venue: "경포호수 광장", lat: 37.7955, lng: 128.9082 },
  { label: "설악산 소공원", region: "강원", city: "속초시", venue: "설악산 소공원 매표소 앞", lat: 38.1726, lng: 128.4859 },
  { label: "부산 해운대·동백섬", region: "부산", city: "해운대구", venue: "동백섬 누리마루 입구", lat: 35.1544, lng: 129.1528 },
  { label: "영남알프스 복합웰컴센터", region: "울산", city: "울주군", venue: "영남알프스 복합웰컴센터", lat: 35.554, lng: 129.069 },
  { label: "한라산 영실탐방로", region: "제주", city: "서귀포시", venue: "한라산 영실탐방로 주차장", lat: 33.3478, lng: 126.4962 },
];
