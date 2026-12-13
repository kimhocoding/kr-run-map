import {
  fetchSupabaseAuthProviders,
  getValidSession,
  isSupabaseConfigured,
  sbRest,
  sendEmailMagicLink,
  signInWithEmailPassword,
  signUpInstantWithEmailPassword,
  startGoogleOAuth,
  supabaseSignOut,
} from "../lib/supabase";
import type {
  CommunityEvent,
  CreateCommunityEventInput,
  EventRsvp,
  RsvpStatus,
  UserProfile,
} from "../types/community";

const DEMO_EVENTS_KEY = "kr-run-map:community-events:v1";
const DEMO_USER_KEY = "kr-run-map:demo-user:v1";

export const REGION_DEFAULT_COORDS: Record<string, { lat: number; lng: number; city: string }> = {
  서울: { lat: 37.5665, lng: 126.978, city: "중구" },
  경기: { lat: 37.2636, lng: 127.0286, city: "수원시" },
  인천: { lat: 37.4563, lng: 126.7052, city: "연수구" },
  강원: { lat: 37.8813, lng: 127.7298, city: "춘천시" },
  충북: { lat: 36.6424, lng: 127.489, city: "청주시" },
  충남: { lat: 36.8151, lng: 127.1139, city: "천안시" },
  대전: { lat: 36.3504, lng: 127.3845, city: "유성구" },
  세종: { lat: 36.4801, lng: 127.289, city: "세종시" },
  전북: { lat: 35.8242, lng: 127.148, city: "전주시" },
  전남: { lat: 34.7604, lng: 127.6622, city: "여수시" },
  광주: { lat: 35.1595, lng: 126.8526, city: "동구" },
  경북: { lat: 35.8562, lng: 129.2247, city: "경주시" },
  경남: { lat: 35.2279, lng: 128.6811, city: "창원시" },
  대구: { lat: 35.8714, lng: 128.6014, city: "수성구" },
  울산: { lat: 35.5384, lng: 129.3114, city: "울주군" },
  부산: { lat: 35.1796, lng: 129.0756, city: "해운대구" },
  제주: { lat: 33.4996, lng: 126.5312, city: "제주시" },
};

function futureIso(daysFromNow: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:${pad(
    minute
  )}:00+09:00`;
}

function buildInitialDemoEvents(): CommunityEvent[] {
  const hosts: Record<string, UserProfile> = {
    h1: { id: "demo-host-1", display_name: "민수 러너", preferred_pace: "5:00/km" },
    h2: { id: "demo-host-2", display_name: "서연 트레일", preferred_pace: "산악 중급" },
    h3: { id: "demo-host-3", display_name: "준호 하이커", preferred_pace: "등산 초중급" },
    h4: { id: "demo-host-4", display_name: "지은 트래커", preferred_pace: "여유 트래킹" },
  };

  const mkRsvp = (
    id: string,
    event_id: string,
    uid: string,
    name: string,
    note: string,
    status: RsvpStatus = "confirmed"
  ): EventRsvp => ({
    id,
    event_id,
    user_id: uid,
    status,
    note,
    checked_in: false,
    created_at: futureIso(-2, 10),
    user: { id: uid, display_name: name },
  });

  return [
    {
      id: "meetup-banpo-dawn-10k",
      host_id: hosts.h1.id,
      host: hosts.h1,
      title: "토요일 새벽 반포한강 10K 이지런 & 커피챗",
      activity_type: "running",
      status: "open",
      start_at: futureIso(2, 7, 0),
      end_at: futureIso(2, 9, 0),
      region: "서울",
      city: "서초구",
      venue: "반포한강공원 달빛광장 편의점 앞",
      lat: 37.5103,
      lng: 126.996,
      distance_km: 10,
      elevation_gain_m: 35,
      pace_or_level: "5:30 ~ 6:00/km · 대화 가능한 페이스",
      capacity: 14,
      require_approval: false,
      fee_krw: 0,
      description:
        "반포 달빛광장에서 출발해 동작대교~성수대교 방면 왕복 10km를 함께 달립니다. 러닝 후 근처 카페에서 가볍게 스트레칭과 커피 한 잔 하고 해산해요. 초보 러너 환영합니다!",
      open_chat_url: "https://open.kakao.com/o/example-banpo",
      cover_theme: "midnight",
      cover_image_url: null,
      created_at: futureIso(-3, 18),
      rsvps: [
        mkRsvp("r1", "meetup-banpo-dawn-10k", hosts.h1.id, "민수 러너", "호스트 · 물 챙겨오세요!"),
        mkRsvp("r2", "meetup-banpo-dawn-10k", "u-102", "하늘", "5:45 페이스 딱 좋아요"),
        mkRsvp("r3", "meetup-banpo-dawn-10k", "u-103", "도윤", "첫 한강 모임 기대됩니다"),
        mkRsvp("r4", "meetup-banpo-dawn-10k", "u-104", "수빈", "커피챗까지 함께할게요"),
        mkRsvp("r5", "meetup-banpo-dawn-10k", "u-105", "태현", "반포 7시 집합 확인했습니다"),
      ],
    },
    {
      id: "meetup-bukhansan-trail-14k",
      host_id: hosts.h2.id,
      host: hosts.h2,
      title: "북한산성 ~ 백운대 ~ 대남문 14K 트레일러닝 세션",
      activity_type: "trail",
      status: "open",
      start_at: futureIso(3, 7, 30),
      end_at: futureIso(3, 11, 30),
      region: "서울",
      city: "은평구",
      venue: "북한산성 탐방지원센터 앞 광장",
      lat: 37.6563,
      lng: 126.9498,
      distance_km: 14.2,
      elevation_gain_m: 980,
      pace_or_level: "중급 · 업힐 파워하이킹 + 다운힐 조깅",
      capacity: 10,
      require_approval: true,
      fee_krw: 0,
      description:
        "봄·여름 트레일 대회 대비 북한산 능선 LSD 훈련입니다. 트레일 러닝화, 베스트(식수 1L 이상), 윈드브레이커 필수 지참 부탁드립니다. 안전을 위해 호스트 승인제로 운영합니다.",
      open_chat_url: "https://open.kakao.com/o/example-bukhansan",
      cover_theme: "forest",
      cover_image_url: null,
      created_at: futureIso(-4, 12),
      rsvps: [
        mkRsvp("r6", "meetup-bukhansan-trail-14k", hosts.h2.id, "서연 트레일", "호스트 · 필수장비 확인"),
        mkRsvp("r7", "meetup-bukhansan-trail-14k", "u-201", "재원", "코리아50K 준비 중입니다"),
        mkRsvp("r8", "meetup-bukhansan-trail-14k", "u-202", "유진", "트레일화/베스트 준비 완료"),
        mkRsvp("r9", "meetup-bukhansan-trail-14k", "u-203", "승민", "최근 10K 45분대입니다", "pending"),
      ],
    },
    {
      id: "meetup-cheonggye-sunrise-hike",
      host_id: hosts.h3.id,
      host: hosts.h3,
      title: "청계산 원터골 → 매봉 일출 하이킹 (초보 환영)",
      activity_type: "hiking",
      status: "open",
      start_at: futureIso(4, 6, 30),
      end_at: futureIso(4, 9, 30),
      region: "서울",
      city: "서초구",
      venue: "청계산입구역 2번 출구 앞",
      lat: 37.4472,
      lng: 127.0558,
      distance_km: 6.5,
      elevation_gain_m: 490,
      pace_or_level: "초급 · 쉬엄쉬엄 2시간 30분 코스",
      capacity: 12,
      require_approval: false,
      fee_krw: 0,
      description:
        "상쾌한 아침 공기를 마시며 매봉 정상에서 따뜻한 보온병 차 한 잔 마시고 내려오는 하이킹 모임입니다. 등산화나 접지력 좋은 트레일화 권장, 스틱 있으면 편합니다.",
      open_chat_url: "https://open.kakao.com/o/example-cheonggye",
      cover_theme: "sunrise",
      cover_image_url: null,
      created_at: futureIso(-2, 20),
      rsvps: [
        mkRsvp("r10", "meetup-cheonggye-sunrise-hike", hosts.h3.id, "준호 하이커", "호스트"),
        mkRsvp("r11", "meetup-cheonggye-sunrise-hike", "u-301", "예린", "청계산 처음 가봐요!"),
        mkRsvp("r12", "meetup-cheonggye-sunrise-hike", "u-302", "현우", "따뜻한 차 챙겨갈게요"),
      ],
    },
    {
      id: "meetup-jeju-saryeoni-trek",
      host_id: hosts.h4.id,
      host: hosts.h4,
      title: "제주 사려니숲길 ~ 붉은오름 힐링 숲 트래킹",
      activity_type: "trekking",
      status: "open",
      start_at: futureIso(6, 9, 30),
      end_at: futureIso(6, 13, 0),
      region: "제주",
      city: "제주시",
      venue: "사려니숲길 붉은오름 입구 주차장",
      lat: 33.4079,
      lng: 126.6425,
      distance_km: 11.5,
      elevation_gain_m: 260,
      pace_or_level: "전 레벨 · 삼나무 숲길 여유 트래킹",
      capacity: 16,
      require_approval: false,
      fee_krw: 0,
      description:
        "삼나무 숲길과 화산송이 길을 천천히 걸으며 사진도 찍고 교류하는 제주 로컬·여행자 오픈 트래킹입니다. 편한 워킹화 또는 트레일화로 참여 가능합니다.",
      open_chat_url: "https://open.kakao.com/o/example-jeju",
      cover_theme: "alpine",
      cover_image_url: null,
      created_at: futureIso(-1, 15),
      rsvps: [
        mkRsvp("r13", "meetup-jeju-saryeoni-trek", hosts.h4.id, "지은 트래커", "호스트"),
        mkRsvp("r14", "meetup-jeju-saryeoni-trek", "u-401", "성훈", "제주 여행 중 참여합니다!"),
      ],
    },
    {
      id: "meetup-namsan-hill-tempo",
      host_id: hosts.h1.id,
      host: hosts.h1,
      title: "수요일 저녁 남산 북측순환로 업힐 템포런 8K",
      activity_type: "running",
      status: "open",
      start_at: futureIso(5, 19, 30),
      end_at: futureIso(5, 21, 0),
      region: "서울",
      city: "중구",
      venue: "국립극장 해오름극장 앞 광장",
      lat: 37.5529,
      lng: 127.0005,
      distance_km: 8,
      elevation_gain_m: 190,
      pace_or_level: "4:40 ~ 5:15/km · 10K 45분 이내 권장",
      capacity: 12,
      require_approval: false,
      fee_krw: 0,
      description:
        "퇴근 후 남산 북측순환로 왕복 인터벌/템포 세션입니다. 2km 웜업 후 페이스별 2그룹으로 나눠 달립니다. 짐 보관은 국립극장 인근 락커 또는 차량 이용 가능합니다.",
      open_chat_url: "https://open.kakao.com/o/example-namsan",
      cover_theme: "obsidian",
      cover_image_url: null,
      created_at: futureIso(-1, 9),
      rsvps: [
        mkRsvp("r15", "meetup-namsan-hill-tempo", hosts.h1.id, "민수 러너", "호스트"),
        mkRsvp("r16", "meetup-namsan-hill-tempo", "u-501", "정민", "4:50 그룹 참여합니다"),
        mkRsvp("r17", "meetup-namsan-hill-tempo", "u-502", "소희", "5:10 그룹으로 달려요!"),
      ],
    },
    {
      id: "meetup-yeongnam-alps-ganwol",
      host_id: hosts.h2.id,
      host: hosts.h2,
      title: "영남알프스 간월재~신불산 억새능선 트레일 & 하이킹",
      activity_type: "trail",
      status: "open",
      start_at: futureIso(8, 8, 0),
      end_at: futureIso(8, 13, 30),
      region: "울산",
      city: "울주군",
      venue: "영남알프스 복합웰컴센터 광장",
      lat: 35.554,
      lng: 129.069,
      distance_km: 15,
      elevation_gain_m: 1050,
      pace_or_level: "중급 · 패스트 하이킹 & 능선 러닝",
      capacity: 10,
      require_approval: true,
      fee_krw: 0,
      description:
        "복합웰컴센터에서 홍류폭포·간월재·신불산 정상까지 이어지는 영남알프스 핵심 능선 코스입니다. 정상 능선은 바람이 강하니 보온 레이어를 꼭 챙겨주세요.",
      open_chat_url: "https://open.kakao.com/o/example-alps",
      cover_theme: "alpine",
      cover_image_url: null,
      created_at: futureIso(-2, 14),
      rsvps: [
        mkRsvp("r18", "meetup-yeongnam-alps-ganwol", hosts.h2.id, "서연 트레일", "호스트"),
        mkRsvp("r19", "meetup-yeongnam-alps-ganwol", "u-601", "동현", "부산에서 카풀 가능합니다"),
      ],
    },
    {
      id: "meetup-seorak-ulsanbawi-hike",
      host_id: hosts.h3.id,
      host: hosts.h3,
      title: "설악산 울산바위 새벽 등반 & 속초 회국수 뒤풀이",
      activity_type: "hiking",
      status: "open",
      start_at: futureIso(10, 7, 0),
      end_at: futureIso(10, 12, 0),
      region: "강원",
      city: "속초시",
      venue: "설악산 소공원 매표소 앞",
      lat: 38.1726,
      lng: 128.4859,
      distance_km: 7.6,
      elevation_gain_m: 650,
      pace_or_level: "초중급 · 계단 구간 천천히 이동",
      capacity: 10,
      require_approval: false,
      fee_krw: 0,
      description:
        "동해 바다와 설악 능선이 한눈에 펼쳐지는 울산바위 코스! 하산 후 원하시는 분들과 속초 시내에서 점심 식사 함께합니다 (식비 각자 정산).",
      open_chat_url: "https://open.kakao.com/o/example-seorak",
      cover_theme: "sunrise",
      cover_image_url: null,
      created_at: futureIso(-1, 21),
      rsvps: [
        mkRsvp("r20", "meetup-seorak-ulsanbawi-hike", hosts.h3.id, "준호 하이커", "호스트"),
      ],
    },
    {
      id: "meetup-busan-galmaetgil-trek",
      host_id: hosts.h4.id,
      host: hosts.h4,
      title: "부산 해운대 동백섬 ~ 청사포 해안 갈맷길 트래킹 9K",
      activity_type: "trekking",
      status: "open",
      start_at: futureIso(9, 10, 0),
      end_at: futureIso(9, 13, 0),
      region: "부산",
      city: "해운대구",
      venue: "동백섬 누리마루 입구 데크",
      lat: 35.1544,
      lng: 129.1528,
      distance_km: 9,
      elevation_gain_m: 140,
      pace_or_level: "초급 · 바다 뷰 힐링 트래킹",
      capacity: 15,
      require_approval: false,
      fee_krw: 0,
      description:
        "동백섬에서 해운대 해변, 미포, 달맞이 문탠로드, 청사포까지 이어지는 부산 대표 해안 트래킹 코스입니다. 누구나 부담 없이 함께 걸을 수 있습니다.",
      open_chat_url: "https://open.kakao.com/o/example-busan",
      cover_theme: "minimal",
      cover_image_url: null,
      created_at: futureIso(-1, 11),
      rsvps: [
        mkRsvp("r21", "meetup-busan-galmaetgil-trek", hosts.h4.id, "지은 트래커", "호스트"),
        mkRsvp("r22", "meetup-busan-galmaetgil-trek", "u-701", "지훈", "해운대 로컬입니다!"),
      ],
    },
  ];
}

function loadDemoEvents(): CommunityEvent[] {
  try {
    const raw = localStorage.getItem(DEMO_EVENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CommunityEvent[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  const seeded = buildInitialDemoEvents();
  saveDemoEvents(seeded);
  return seeded;
}

function saveDemoEvents(events: CommunityEvent[]): void {
  try {
    localStorage.setItem(DEMO_EVENTS_KEY, JSON.stringify(events));
  } catch {
    // ignore
  }
}

// ============================================================================
// AUTH OPERATIONS (Supabase Google/Email OR Demo Preview Login)
// ============================================================================

export async function getCurrentUserProfile(): Promise<UserProfile | null> {
  if (isSupabaseConfigured) {
    const session = await getValidSession();
    if (!session) return null;
    try {
      const rows = await sbRest<UserProfile[]>(
        `profiles?id=eq.${encodeURIComponent(session.user.id)}&select=*`
      );
      if (rows && rows[0]) {
        return { ...rows[0], email: session.user.email };
      }
    } catch {
      // fallback to session metadata
    }
    const meta = session.user.user_metadata || {};
    return {
      id: session.user.id,
      email: session.user.email,
      display_name:
        meta.full_name || meta.name || (session.user.email ? session.user.email.split("@")[0] : "러너"),
      avatar_url: meta.avatar_url || meta.picture || null,
    };
  }

  // Preview Sandbox mode
  try {
    const raw = localStorage.getItem(DEMO_USER_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function triggerGoogleLogin(): void {
  startGoogleOAuth();
}

export async function getAvailableAuthProviders(): Promise<{ google: boolean; email: boolean }> {
  return fetchSupabaseAuthProviders();
}

export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<UserProfile> {
  await signInWithEmailPassword(email, password);
  const profile = await getCurrentUserProfile();
  if (!profile) throw new Error("프로필을 불러오지 못했습니다.");
  return profile;
}

export async function registerWithEmailPassword(
  email: string,
  password: string,
  displayName: string
): Promise<UserProfile> {
  await signUpInstantWithEmailPassword(email, password, displayName);
  const profile = await getCurrentUserProfile();
  if (!profile) throw new Error("프로필을 불러오지 못했습니다.");
  return profile;
}

export async function requestEmailMagicLink(email: string): Promise<void> {
  await sendEmailMagicLink(email);
}

export function signInDemoUser(displayName: string, email?: string): UserProfile {
  const user: UserProfile = {
    id: `demo-user-${displayName.trim().toLowerCase().replace(/[^0-9a-z가-힣]/g, "") || "runner"}`,
    display_name: displayName.trim() || "호진 러너",
    email: email?.trim() || "runner@backtoraw.kr",
    is_demo: true,
  };
  try {
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
  return user;
}

export async function signOutUser(): Promise<void> {
  if (isSupabaseConfigured) {
    await supabaseSignOut();
  }
  try {
    localStorage.removeItem(DEMO_USER_KEY);
  } catch {
    // ignore
  }
}

// ============================================================================
// COMMUNITY EVENTS & RSVP CRUD
// ============================================================================

export async function listCommunityEvents(): Promise<CommunityEvent[]> {
  if (isSupabaseConfigured) {
    const rows = await sbRest<
      (Omit<CommunityEvent, "host" | "rsvps"> & {
        host?: UserProfile | null;
        event_rsvps?: (Omit<EventRsvp, "user"> & { user?: UserProfile | null })[];
      })[]
    >(
      "community_events?select=*,host:profiles!community_events_host_id_fkey(*),event_rsvps(*,user:profiles!event_rsvps_user_id_fkey(*))&order=start_at.asc"
    );
    return (rows || []).map((row) => ({
      ...row,
      host: row.host || undefined,
      rsvps: (row.event_rsvps || []).map((r) => ({
        ...r,
        user: r.user || undefined,
      })),
    }));
  }

  return loadDemoEvents().sort((a, b) => a.start_at.localeCompare(b.start_at));
}

export async function createCommunityEvent(
  input: CreateCommunityEventInput,
  user: UserProfile
): Promise<CommunityEvent> {
  if (isSupabaseConfigured) {
    // Ensure profile exists for the host
    await sbRest("profiles", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      requireAuth: true,
      body: {
        id: user.id,
        display_name: user.display_name,
        avatar_url: user.avatar_url || null,
      },
    }).catch(() => {});

    const inserted = await sbRest<CommunityEvent[]>("community_events?select=*", {
      method: "POST",
      prefer: "return=representation",
      requireAuth: true,
      body: {
        ...input,
        host_id: user.id,
        status: "open",
      },
    });
    const created = inserted[0];
    // Auto-RSVP host as confirmed
    await sbRest("event_rsvps", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      requireAuth: true,
      body: {
        event_id: created.id,
        user_id: user.id,
        status: "confirmed",
        note: "호스트",
        checked_in: true,
      },
    }).catch(() => {});

    const all = await listCommunityEvents();
    return all.find((e) => e.id === created.id) || { ...created, host: user, rsvps: [] };
  }

  const nowIso = new Date().toISOString();
  const id = `meetup-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const created: CommunityEvent = {
    id,
    host_id: user.id,
    host: user,
    ...input,
    status: "open",
    created_at: nowIso,
    rsvps: [
      {
        id: `rsvp-host-${Date.now()}`,
        event_id: id,
        user_id: user.id,
        status: "confirmed",
        note: "호스트",
        checked_in: true,
        created_at: nowIso,
        user,
      },
    ],
  };
  const next = [...loadDemoEvents(), created].sort((a, b) => a.start_at.localeCompare(b.start_at));
  saveDemoEvents(next);
  return created;
}

export async function cancelCommunityEvent(eventId: string, user: UserProfile): Promise<void> {
  if (isSupabaseConfigured) {
    await sbRest(
      `community_events?id=eq.${encodeURIComponent(eventId)}&host_id=eq.${encodeURIComponent(user.id)}`,
      {
        method: "PATCH",
        requireAuth: true,
        body: { status: "cancelled" },
      }
    );
    return;
  }
  const events = loadDemoEvents().map((e) =>
    e.id === eventId && e.host_id === user.id ? { ...e, status: "cancelled" as const } : e
  );
  saveDemoEvents(events);
}

export async function rsvpToEvent(
  event: CommunityEvent,
  user: UserProfile,
  note: string
): Promise<RsvpStatus> {
  const confirmedCount = event.rsvps.filter((r) => r.status === "confirmed").length;
  const isFull = confirmedCount >= event.capacity;
  const nextStatus: RsvpStatus = event.require_approval
    ? "pending"
    : isFull
    ? "waitlist"
    : "confirmed";

  if (isSupabaseConfigured) {
    await sbRest("profiles", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      requireAuth: true,
      body: {
        id: user.id,
        display_name: user.display_name,
        avatar_url: user.avatar_url || null,
      },
    }).catch(() => {});

    await sbRest("event_rsvps?on_conflict=event_id,user_id", {
      method: "POST",
      prefer: "resolution=merge-duplicates",
      requireAuth: true,
      body: {
        event_id: event.id,
        user_id: user.id,
        status: nextStatus,
        note: note.trim(),
        checked_in: false,
      },
    });
    return nextStatus;
  }

  const events = loadDemoEvents().map((e) => {
    if (e.id !== event.id) return e;
    const withoutMe = e.rsvps.filter((r) => r.user_id !== user.id);
    const mine: EventRsvp = {
      id: `rsvp-${Date.now().toString(36)}`,
      event_id: e.id,
      user_id: user.id,
      status: nextStatus,
      note: note.trim(),
      checked_in: false,
      created_at: new Date().toISOString(),
      user,
    };
    return { ...e, rsvps: [...withoutMe, mine] };
  });
  saveDemoEvents(events);
  return nextStatus;
}

export async function cancelUserRsvp(eventId: string, user: UserProfile): Promise<void> {
  if (isSupabaseConfigured) {
    await sbRest(
      `event_rsvps?event_id=eq.${encodeURIComponent(eventId)}&user_id=eq.${encodeURIComponent(
        user.id
      )}`,
      {
        method: "DELETE",
        requireAuth: true,
      }
    );
    return;
  }

  const events = loadDemoEvents().map((e) =>
    e.id === eventId ? { ...e, rsvps: e.rsvps.filter((r) => r.user_id !== user.id) } : e
  );
  saveDemoEvents(events);
}

export async function hostUpdateRsvp(
  eventId: string,
  rsvpId: string,
  patch: Partial<Pick<EventRsvp, "status" | "checked_in">>
): Promise<void> {
  if (isSupabaseConfigured) {
    await sbRest(`event_rsvps?id=eq.${encodeURIComponent(rsvpId)}`, {
      method: "PATCH",
      requireAuth: true,
      body: patch,
    });
    return;
  }

  const events = loadDemoEvents().map((e) => {
    if (e.id !== eventId) return e;
    return {
      ...e,
      rsvps: e.rsvps.map((r) => (r.id === rsvpId ? { ...r, ...patch } : r)),
    };
  });
  saveDemoEvents(events);
}

export function downloadMeetupIcs(event: CommunityEvent): void {
  const fmt = (iso: string) =>
    new Date(iso)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  const startStr = fmt(event.start_at);
  const endDate = event.end_at
    ? new Date(event.end_at)
    : new Date(new Date(event.start_at).getTime() + 2 * 3600 * 1000);
  const endStr = fmt(endDate.toISOString());

  const desc = [
    event.description,
    event.pace_or_level ? `페이스/난이도: ${event.pace_or_level}` : "",
    event.open_chat_url ? `오픈채팅/연락: ${event.open_chat_url}` : "",
    "출처: Back to Raw 커뮤니티 세션",
  ]
    .filter(Boolean)
    .join("\\n");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//kr-run-map//Community Meetup//KO",
    "BEGIN:VEVENT",
    `UID:${event.id}@kr-run-map`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:${event.title}`,
    `LOCATION:${event.region} ${event.city} ${event.venue}`,
    `DESCRIPTION:${desc}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${event.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
