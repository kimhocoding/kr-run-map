import {
  isSupabaseConfigured,
  sbRest,
  sbStorageUpload,
} from "../lib/supabase";
import type { UserProfile } from "../types/community";
import type {
  CreateOutdoorLogInput,
  FollowRelation,
  LogComment,
  OutdoorLog,
  RaceCatalogItem,
} from "../types/social";
import { blobToDataUrl, compressImageFile } from "../utils/imageCompress";

const DEMO_LOGS_KEY = "kr-run-map:outdoor-logs:v1";
const DEMO_FOLLOWS_KEY = "kr-run-map:user-follows:v1";
const DEMO_PROFILES_KEY = "kr-run-map:profiles:v1";

let raceCatalogCache: RaceCatalogItem[] | null = null;

/** Lazy-load combined current (668) + past (629) Korean race catalog for footprint tagging. */
export async function loadRaceCatalog(): Promise<RaceCatalogItem[]> {
  if (raceCatalogCache) return raceCatalogCache;
  const baseUrl = import.meta.env.BASE_URL || "/";
  try {
    const res = await fetch(`${baseUrl}data/race-catalog.json`);
    if (!res.ok) return [];
    const data = (await res.json()) as RaceCatalogItem[];
    raceCatalogCache = Array.isArray(data) ? data : [];
    return raceCatalogCache;
  } catch {
    return [];
  }
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function buildInitialDemoLogs(): OutdoorLog[] {
  const h1: UserProfile = {
    id: "demo-host-1",
    display_name: "민수 러너",
    bio: "한강 새벽 러닝 크루 운영 · 마라톤 풀코스 11회 완주",
    preferred_pace: "4:55/km",
    home_region: "서울",
    pr_summary: "10K 38:40 · 풀 2:58:12",
  };
  const h2: UserProfile = {
    id: "demo-host-2",
    display_name: "서연 트레일",
    bio: "주말마다 산 능선을 달리는 트레일러너 · 100대 명산 도전 중",
    preferred_pace: "산악 중급",
    home_region: "서울",
    pr_summary: "코리아50K 완주 · 명산 18곳",
  };
  const h3: UserProfile = {
    id: "demo-host-3",
    display_name: "준호 하이커",
    bio: "일출 산행과 전국 둘레길을 기록합니다.",
    preferred_pace: "등산 초중급",
    home_region: "강원",
    pr_summary: "100대 명산 24곳 완등",
  };

  return [
    {
      id: "demo-log-1",
      user_id: h1.id,
      user: h1,
      activity_date: daysAgoIso(2),
      activity_type: "running",
      entry_kind: "race",
      title: "JTBC 서울마라톤 풀코스 서브3 달성!",
      memo: "35km 이후 잠실대교 맞바람이 꽤 거셌지만, 함께 준비한 세션 멤버들 덕분에 끝까지 페이스 유지했습니다. 내년에도 같이 달려요!",
      distance_km: 42.2,
      elevation_gain_m: 145,
      duration_min: 178,
      pace_text: "4:13/km",
      finish_time_text: "2:58:12",
      photos: [],
      cover_theme: "midnight",
      visibility: "public",
      region: "서울",
      city: "송파구",
      place_name: "상암 월드컵공원 → 올림픽공원",
      lat: 37.5683,
      lng: 126.8973,
      linked_race_id: "jtbc-seoul-marathon",
      linked_race_series_id: "jtbc-seoul-marathon",
      linked_race_name: "JTBC 서울마라톤",
      linked_race_category: "road",
      created_at: new Date(Date.now() - 86400_000 * 2).toISOString(),
      likes_user_ids: ["demo-host-2", "demo-host-3"],
      comments: [
        {
          id: "demo-c-1",
          log_id: "demo-log-1",
          user_id: h2.id,
          user: h2,
          body: "서브3 진심으로 축하드려요! 다음주 반포 이지런 때 봬요 🔥",
          created_at: new Date(Date.now() - 86400_000 * 1.5).toISOString(),
        },
      ],
    },
    {
      id: "demo-log-2",
      user_id: h2.id,
      user: h2,
      activity_date: daysAgoIso(4),
      activity_type: "trail",
      entry_kind: "mountain",
      title: "북한산성 → 백운대 → 대남문 14K 능선 훈련",
      memo: "새벽 안개가 걷히면서 인수봉이 딱 열리는 순간이 정말 장관이었습니다. 다음 트레일 세션 코스로 미리 답사 완료!",
      distance_km: 14.2,
      elevation_gain_m: 980,
      duration_min: 175,
      pace_text: "트레일 중급",
      finish_time_text: "2:55:00",
      photos: [],
      cover_theme: "forest",
      visibility: "public",
      region: "서울",
      city: "은평구",
      place_name: "북한산 백운대",
      lat: 37.6587,
      lng: 126.9778,
      linked_trail_id: "bukhansan-baegundae",
      created_at: new Date(Date.now() - 86400_000 * 4).toISOString(),
      likes_user_ids: ["demo-host-1"],
      comments: [],
    },
    {
      id: "demo-log-3",
      user_id: h3.id,
      user: h3,
      activity_date: daysAgoIso(7),
      activity_type: "hiking",
      entry_kind: "mountain",
      title: "설악산 오색 → 대청봉 일출 산행",
      memo: "새벽 3시 오색 출발, 정상에서 동해 일출 보며 마신 따뜻한 믹스커피가 최고였습니다.",
      distance_km: 10.0,
      elevation_gain_m: 1320,
      duration_min: 390,
      pace_text: "등산 중상급",
      finish_time_text: "6시간 30분",
      photos: [],
      cover_theme: "sunrise",
      visibility: "public",
      region: "강원",
      city: "양양군",
      place_name: "설악산 대청봉",
      lat: 38.1194,
      lng: 128.4656,
      linked_trail_id: "seoraksan-daecheongbong",
      created_at: new Date(Date.now() - 86400_000 * 7).toISOString(),
      likes_user_ids: ["demo-host-1", "demo-host-2"],
      comments: [],
    },
  ];
}

function loadDemoLogs(): OutdoorLog[] {
  try {
    const raw = localStorage.getItem(DEMO_LOGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as OutdoorLog[];
    }
  } catch {
    // ignore
  }
  const seeded = buildInitialDemoLogs();
  try {
    localStorage.setItem(DEMO_LOGS_KEY, JSON.stringify(seeded));
  } catch {
    // ignore
  }
  return seeded;
}

function saveDemoLogs(list: OutdoorLog[]): void {
  try {
    localStorage.setItem(DEMO_LOGS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function loadDemoFollows(): FollowRelation[] {
  try {
    const raw = localStorage.getItem(DEMO_FOLLOWS_KEY);
    return raw ? (JSON.parse(raw) as FollowRelation[]) : [];
  } catch {
    return [];
  }
}

function saveDemoFollows(list: FollowRelation[]): void {
  try {
    localStorage.setItem(DEMO_FOLLOWS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

/** Upload compressed WebP image to Supabase Storage (or DataURL fallback in demo mode). */
export async function uploadOutdoorPhoto(
  file: File,
  userId: string,
  folder: "logs" | "avatars" | "sessions" = "logs"
): Promise<string> {
  const maxDim = folder === "avatars" ? 420 : 1280;
  const compressed = await compressImageFile(file, { maxDim, quality: 0.82 });
  URL.revokeObjectURL(compressed.previewUrl);

  if (!isSupabaseConfigured) {
    return blobToDataUrl(compressed.blob);
  }

  const rand = Math.random().toString(36).slice(2, 8);
  const path = `${userId}/${folder}/${Date.now()}-${rand}.${compressed.ext}`;
  return sbStorageUpload("outdoor-photos", path, compressed.blob, compressed.contentType);
}

/** List visible outdoor logs (all public + current user's private logs) with likes & comments. */
export async function listOutdoorLogs(): Promise<OutdoorLog[]> {
  if (!isSupabaseConfigured) {
    return loadDemoLogs().sort((a, b) => {
      const d = b.activity_date.localeCompare(a.activity_date);
      return d !== 0 ? d : b.created_at.localeCompare(a.created_at);
    });
  }

  const rows = await sbRest<
    Array<
      Omit<OutdoorLog, "likes_user_ids" | "comments"> & {
        user?: UserProfile;
        log_likes?: Array<{ user_id: string }>;
        log_comments?: Array<Omit<LogComment, "user"> & { user?: UserProfile }>;
      }
    >
  >(
    "outdoor_logs?select=*,user:profiles!outdoor_logs_user_id_fkey(id,display_name,avatar_url,bio,preferred_pace,home_region,pr_summary,instagram_handle,strava_url),log_likes(user_id),log_comments(id,log_id,user_id,body,created_at,user:profiles!log_comments_user_id_fkey(id,display_name,avatar_url))&order=activity_date.desc,created_at.desc&limit=250"
  );

  return (rows || []).map((row) => ({
    ...row,
    distance_km: row.distance_km != null ? Number(row.distance_km) : null,
    elevation_gain_m: row.elevation_gain_m != null ? Number(row.elevation_gain_m) : null,
    duration_min: row.duration_min != null ? Number(row.duration_min) : null,
    photos: Array.isArray(row.photos) ? row.photos : [],
    likes_user_ids: (row.log_likes || []).map((l) => l.user_id),
    comments: (row.log_comments || []).sort((a, b) =>
      a.created_at.localeCompare(b.created_at)
    ),
  }));
}

export async function createOutdoorLog(
  input: CreateOutdoorLogInput,
  user: UserProfile
): Promise<OutdoorLog> {
  if (!isSupabaseConfigured) {
    const created: OutdoorLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: user.id,
      user,
      ...input,
      created_at: new Date().toISOString(),
      likes_user_ids: [],
      comments: [],
    };
    const next = [created, ...loadDemoLogs()];
    saveDemoLogs(next);
    return created;
  }

  const inserted = await sbRest<Array<Omit<OutdoorLog, "likes_user_ids" | "comments">>>(
    "outdoor_logs",
    {
      method: "POST",
      requireAuth: true,
      prefer: "return=representation",
      body: {
        user_id: user.id,
        activity_date: input.activity_date,
        activity_type: input.activity_type,
        entry_kind: input.entry_kind,
        title: input.title.trim(),
        memo: input.memo.trim(),
        distance_km: input.distance_km ?? null,
        elevation_gain_m: input.elevation_gain_m ?? null,
        duration_min: input.duration_min ?? null,
        pace_text: input.pace_text?.trim() || null,
        finish_time_text: input.finish_time_text?.trim() || null,
        photos: input.photos.slice(0, 4),
        cover_theme: input.cover_theme,
        visibility: input.visibility,
        region: input.region.trim(),
        city: input.city.trim(),
        place_name: input.place_name.trim(),
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        linked_trail_id: input.linked_trail_id || null,
        linked_race_id: input.linked_race_id || null,
        linked_race_series_id: input.linked_race_series_id || null,
        linked_race_name: input.linked_race_name?.trim() || null,
        linked_race_category: input.linked_race_category || null,
        linked_event_id: input.linked_event_id || null,
      },
    }
  );

  const row = inserted[0];
  return {
    ...row,
    user,
    distance_km: row.distance_km != null ? Number(row.distance_km) : null,
    photos: Array.isArray(row.photos) ? row.photos : [],
    likes_user_ids: [],
    comments: [],
  };
}

export async function deleteOutdoorLog(logId: string, user: UserProfile): Promise<void> {
  if (!isSupabaseConfigured) {
    const next = loadDemoLogs().filter((l) => !(l.id === logId && l.user_id === user.id));
    saveDemoLogs(next);
    return;
  }

  await sbRest(`outdoor_logs?id=eq.${encodeURIComponent(logId)}`, {
    method: "DELETE",
    requireAuth: true,
  });
}

export async function updateOutdoorLogVisibility(
  logId: string,
  visibility: "public" | "private",
  user: UserProfile
): Promise<void> {
  if (!isSupabaseConfigured) {
    const next = loadDemoLogs().map((l) =>
      l.id === logId && l.user_id === user.id ? { ...l, visibility } : l
    );
    saveDemoLogs(next);
    return;
  }

  await sbRest(`outdoor_logs?id=eq.${encodeURIComponent(logId)}`, {
    method: "PATCH",
    requireAuth: true,
    body: { visibility, updated_at: new Date().toISOString() },
  });
}

export async function toggleLogLike(
  logId: string,
  user: UserProfile,
  currentlyLiked: boolean
): Promise<void> {
  if (!isSupabaseConfigured) {
    const next = loadDemoLogs().map((l) => {
      if (l.id !== logId) return l;
      const set = new Set(l.likes_user_ids);
      if (currentlyLiked) set.delete(user.id);
      else set.add(user.id);
      return { ...l, likes_user_ids: Array.from(set) };
    });
    saveDemoLogs(next);
    return;
  }

  if (currentlyLiked) {
    await sbRest(
      `log_likes?log_id=eq.${encodeURIComponent(logId)}&user_id=eq.${encodeURIComponent(user.id)}`,
      { method: "DELETE", requireAuth: true }
    );
  } else {
    await sbRest("log_likes", {
      method: "POST",
      requireAuth: true,
      prefer: "resolution=merge-duplicates",
      body: { log_id: logId, user_id: user.id },
    });
  }
}

export async function addLogComment(
  logId: string,
  user: UserProfile,
  body: string
): Promise<LogComment> {
  const clean = body.trim();
  if (!clean) throw new Error("댓글 내용을 입력해 주세요.");

  if (!isSupabaseConfigured) {
    const comment: LogComment = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      log_id: logId,
      user_id: user.id,
      user,
      body: clean,
      created_at: new Date().toISOString(),
    };
    const next = loadDemoLogs().map((l) =>
      l.id === logId ? { ...l, comments: [...l.comments, comment] } : l
    );
    saveDemoLogs(next);
    return comment;
  }

  const inserted = await sbRest<Array<Omit<LogComment, "user">>>("log_comments", {
    method: "POST",
    requireAuth: true,
    prefer: "return=representation",
    body: { log_id: logId, user_id: user.id, body: clean },
  });
  return { ...inserted[0], user };
}

export async function deleteLogComment(commentId: string): Promise<void> {
  if (!isSupabaseConfigured) {
    const next = loadDemoLogs().map((l) => ({
      ...l,
      comments: l.comments.filter((c) => c.id !== commentId),
    }));
    saveDemoLogs(next);
    return;
  }

  await sbRest(`log_comments?id=eq.${encodeURIComponent(commentId)}`, {
    method: "DELETE",
    requireAuth: true,
  });
}

export async function listAllFollows(): Promise<FollowRelation[]> {
  if (!isSupabaseConfigured) return loadDemoFollows();
  const rows = await sbRest<FollowRelation[]>(
    "user_follows?select=follower_id,following_id,created_at&limit=2000"
  );
  return rows || [];
}

export async function toggleUserFollow(
  followerId: string,
  followingId: string,
  currentlyFollowing: boolean
): Promise<void> {
  if (followerId === followingId) return;

  if (!isSupabaseConfigured) {
    const list = loadDemoFollows();
    const next = currentlyFollowing
      ? list.filter((f) => !(f.follower_id === followerId && f.following_id === followingId))
      : [...list, { follower_id: followerId, following_id: followingId, created_at: new Date().toISOString() }];
    saveDemoFollows(next);
    return;
  }

  if (currentlyFollowing) {
    await sbRest(
      `user_follows?follower_id=eq.${encodeURIComponent(followerId)}&following_id=eq.${encodeURIComponent(
        followingId
      )}`,
      { method: "DELETE", requireAuth: true }
    );
  } else {
    await sbRest("user_follows", {
      method: "POST",
      requireAuth: true,
      prefer: "resolution=merge-duplicates",
      body: { follower_id: followerId, following_id: followingId },
    });
  }
}

export async function listPublicProfiles(): Promise<UserProfile[]> {
  if (!isSupabaseConfigured) {
    try {
      const raw = localStorage.getItem(DEMO_PROFILES_KEY);
      if (raw) return JSON.parse(raw) as UserProfile[];
    } catch {
      // ignore
    }
    const fromLogs = loadDemoLogs()
      .map((l) => l.user)
      .filter((u): u is UserProfile => Boolean(u));
    const map = new Map<string, UserProfile>();
    for (const u of fromLogs) map.set(u.id, u);
    return Array.from(map.values());
  }

  const rows = await sbRest<UserProfile[]>(
    "profiles?select=id,display_name,avatar_url,bio,preferred_pace,home_region,pr_summary,instagram_handle,strava_url&limit=500"
  );
  return rows || [];
}

export async function updateMyProfile(
  userId: string,
  patch: {
    display_name: string;
    avatar_url?: string | null;
    bio?: string | null;
    preferred_pace?: string | null;
    home_region?: string | null;
    pr_summary?: string | null;
    instagram_handle?: string | null;
    strava_url?: string | null;
  }
): Promise<UserProfile> {
  const clean: UserProfile = {
    id: userId,
    display_name: patch.display_name.trim() || "러너",
    avatar_url: patch.avatar_url || null,
    bio: patch.bio?.trim() || null,
    preferred_pace: patch.preferred_pace?.trim() || null,
    home_region: patch.home_region?.trim() || null,
    pr_summary: patch.pr_summary?.trim() || null,
    instagram_handle: patch.instagram_handle?.trim().replace(/^@+/, "") || null,
    strava_url: patch.strava_url?.trim() || null,
  };

  if (!isSupabaseConfigured) {
    try {
      const raw = localStorage.getItem("kr-run-map:demo-user:v1");
      const prev = raw ? (JSON.parse(raw) as UserProfile) : { id: userId };
      const merged = { ...prev, ...clean };
      localStorage.setItem("kr-run-map:demo-user:v1", JSON.stringify(merged));
    } catch {
      // ignore
    }
    return clean;
  }

  const updated = await sbRest<UserProfile[]>(
    `profiles?id=eq.${encodeURIComponent(userId)}`,
    {
      method: "PATCH",
      requireAuth: true,
      prefer: "return=representation",
      body: {
        display_name: clean.display_name,
        avatar_url: clean.avatar_url,
        bio: clean.bio,
        preferred_pace: clean.preferred_pace,
        home_region: clean.home_region,
        pr_summary: clean.pr_summary,
        instagram_handle: clean.instagram_handle,
        strava_url: clean.strava_url,
      },
    }
  );
  return updated?.[0] || clean;
}
