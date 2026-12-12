import type { ActivityType, UserProfile } from "./community";

export type LogEntryKind = "daily" | "race" | "mountain" | "session";
export type LogVisibility = "public" | "private";

export interface LogComment {
  id: string;
  log_id: string;
  user_id: string;
  body: string;
  created_at: string;
  user?: UserProfile;
}

export interface OutdoorLog {
  id: string;
  user_id: string;
  user?: UserProfile;
  activity_date: string; // YYYY-MM-DD
  activity_type: ActivityType;
  entry_kind: LogEntryKind;
  title: string;
  memo: string;
  distance_km?: number | null;
  elevation_gain_m?: number | null;
  duration_min?: number | null;
  pace_text?: string | null;
  finish_time_text?: string | null;
  photos: string[];
  cover_theme: string;
  visibility: LogVisibility;
  region: string;
  city: string;
  place_name: string;
  lat?: number | null;
  lng?: number | null;
  linked_trail_id?: string | null;
  linked_race_id?: string | null;
  linked_race_series_id?: string | null;
  linked_race_name?: string | null;
  linked_race_category?: "road" | "trail" | null;
  linked_event_id?: string | null;
  created_at: string;
  updated_at?: string;
  likes_user_ids: string[];
  comments: LogComment[];
}

export interface CreateOutdoorLogInput {
  activity_date: string;
  activity_type: ActivityType;
  entry_kind: LogEntryKind;
  title: string;
  memo: string;
  distance_km?: number | null;
  elevation_gain_m?: number | null;
  duration_min?: number | null;
  pace_text?: string | null;
  finish_time_text?: string | null;
  photos: string[];
  cover_theme: string;
  visibility: LogVisibility;
  region: string;
  city: string;
  place_name: string;
  lat?: number | null;
  lng?: number | null;
  linked_trail_id?: string | null;
  linked_race_id?: string | null;
  linked_race_series_id?: string | null;
  linked_race_name?: string | null;
  linked_race_category?: "road" | "trail" | null;
  linked_event_id?: string | null;
}

export interface LogPresetInput {
  entry_kind?: LogEntryKind;
  activity_type?: ActivityType;
  activity_date?: string;
  title?: string;
  region?: string;
  city?: string;
  place_name?: string;
  lat?: number | null;
  lng?: number | null;
  distance_km?: number | null;
  elevation_gain_m?: number | null;
  linked_trail_id?: string | null;
  linked_race_id?: string | null;
  linked_race_series_id?: string | null;
  linked_race_name?: string | null;
  linked_race_category?: "road" | "trail" | null;
  linked_event_id?: string | null;
  cover_theme?: string;
}

export interface RaceCatalogItem {
  id: string;
  series_id: string;
  name: string;
  category: "road" | "trail";
  event_date: string;
  region: string;
  city: string;
  venue: string;
  lat: number;
  lng: number;
  distances: string[];
  top_km: number | null;
  top_gain: number | null;
  is_past: boolean;
}

export interface FollowRelation {
  follower_id: string;
  following_id: string;
  created_at: string;
}

export const ENTRY_KIND_META: Record<
  LogEntryKind,
  {
    id: LogEntryKind;
    label: string;
    shortLabel: string;
    badgeBg: string;
    badgeText: string;
    pinColor: string;
  }
> = {
  race: {
    id: "race",
    label: "대회 완주",
    shortLabel: "대회",
    badgeBg: "bg-[#e8f1fd]",
    badgeText: "text-[#1d63dc]",
    pinColor: "#1d63dc",
  },
  mountain: {
    id: "mountain",
    label: "100대 명산 · 산행",
    shortLabel: "명산",
    badgeBg: "bg-amber-50",
    badgeText: "text-amber-800",
    pinColor: "#d97706",
  },
  session: {
    id: "session",
    label: "세션 후기",
    shortLabel: "세션",
    badgeBg: "bg-indigo-50",
    badgeText: "text-indigo-700",
    pinColor: "#4f46e5",
  },
  daily: {
    id: "daily",
    label: "일상 아웃도어",
    shortLabel: "일상",
    badgeBg: "bg-[#e4f5ec]",
    badgeText: "text-[#0d7a48]",
    pinColor: "#0d7a48",
  },
};
