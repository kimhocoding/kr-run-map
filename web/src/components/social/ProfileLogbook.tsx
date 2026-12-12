import React, { useMemo, useState } from "react";
import {
  Award,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Instagram,
  List,
  Lock,
  Map as MapIcon,
  MapPin,
  Medal,
  MessageCircle,
  Mountain,
  Pencil,
  Plus,
  Share2,
  TrendingUp,
  User,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  ACTIVITY_META,
  type CommunityEvent,
  type UserProfile,
} from "../../types/community";
import {
  ENTRY_KIND_META,
  type FollowRelation,
  type LogPresetInput,
  type OutdoorLog,
} from "../../types/social";
import { HIKING_TRAILS } from "../../data/hikingTrails";
import { EventPoster } from "../community/EventPoster";
import { FootprintMap } from "./FootprintMap";

interface ProfileLogbookProps {
  profile: UserProfile;
  currentUser: UserProfile | null;
  allLogs: OutdoorLog[];
  allEvents: CommunityEvent[];
  follows: FollowRelation[];
  onOpenCreateLog: (preset?: LogPresetInput) => void;
  onSelectLog: (log: OutdoorLog) => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onToggleLike: (log: OutdoorLog) => Promise<void>;
  onToggleFollow: (targetUserId: string) => Promise<void>;
  onOpenEditProfile: () => void;
  onOpenShareCard: (log: OutdoorLog) => void;
  onBackToFeed: () => void;
}

type ProfileTab = "calendar" | "timeline" | "footprint" | "sessions";
type FootprintFilter = "all" | "race" | "mountain" | "daily";

const DAY_HEADERS = ["일", "월", "화", "수", "목", "금", "토"];

export const ProfileLogbook: React.FC<ProfileLogbookProps> = ({
  profile,
  currentUser,
  allLogs,
  allEvents,
  follows,
  onOpenCreateLog,
  onSelectLog,
  onSelectEvent,
  onToggleLike,
  onToggleFollow,
  onOpenEditProfile,
  onOpenShareCard,
  onBackToFeed,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>("calendar");
  const [footprintFilter, setFootprintFilter] = useState<FootprintFilter>("all");
  const [copiedLink, setCopiedLink] = useState(false);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0..11
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const isMe = Boolean(currentUser && currentUser.id === profile.id);
  const isFollowing = Boolean(
    currentUser &&
      follows.some((f) => f.follower_id === currentUser.id && f.following_id === profile.id)
  );

  const followerCount = useMemo(
    () => follows.filter((f) => f.following_id === profile.id).length,
    [follows, profile.id]
  );
  const followingCount = useMemo(
    () => follows.filter((f) => f.follower_id === profile.id).length,
    [follows, profile.id]
  );

  const userLogs = useMemo(
    () =>
      allLogs
        .filter((l) => l.user_id === profile.id && (isMe || l.visibility === "public"))
        .sort((a, b) => {
          const d = b.activity_date.localeCompare(a.activity_date);
          return d !== 0 ? d : b.created_at.localeCompare(a.created_at);
        }),
    [allLogs, profile.id, isMe]
  );

  const hostedEvents = useMemo(
    () => allEvents.filter((e) => e.host_id === profile.id && e.status !== "cancelled"),
    [allEvents, profile.id]
  );

  const joinedEvents = useMemo(
    () =>
      allEvents.filter(
        (e) =>
          e.host_id !== profile.id &&
          e.status !== "cancelled" &&
          e.rsvps.some((r) => r.user_id === profile.id && r.status === "confirmed")
      ),
    [allEvents, profile.id]
  );

  // Aggregate lifetime outdoor & host trust stats
  const stats = useMemo(() => {
    let totalKm = 0;
    let totalGain = 0;
    const raceLogs: OutdoorLog[] = [];
    const kfsTrailIds = new Set<string>();

    for (const l of userLogs) {
      if (l.distance_km) totalKm += Number(l.distance_km);
      if (l.elevation_gain_m) totalGain += Number(l.elevation_gain_m);
      if (l.entry_kind === "race") raceLogs.push(l);
      if (l.linked_trail_id) {
        const trail = HIKING_TRAILS.find((t) => t.id === l.linked_trail_id);
        if (trail?.kfs_number) kfsTrailIds.add(trail.id);
      }
    }

    const totalParticipantsHosted = hostedEvents.reduce(
      (sum, ev) => sum + ev.rsvps.filter((r) => r.status === "confirmed").length,
      0
    );

    return {
      totalLogs: userLogs.length,
      totalKm: Math.round(totalKm * 10) / 10,
      totalGain: Math.round(totalGain),
      raceCount: raceLogs.length,
      raceLogs,
      kfsCount: kfsTrailIds.size,
      kfsTrailIds,
      hostedCount: hostedEvents.length,
      totalParticipantsHosted,
    };
  }, [userLogs, hostedEvents]);

  // Logs grouped by YYYY-MM-DD for Calendar
  const logsByDate = useMemo(() => {
    const map = new Map<string, OutdoorLog[]>();
    for (const l of userLogs) {
      const k = l.activity_date.slice(0, 10);
      const arr = map.get(k) || [];
      arr.push(l);
      map.set(k, arr);
    }
    return map;
  }, [userLogs]);

  // Calendar grid cells for (calYear, calMonth)
  const calendarCells = useMemo(() => {
    const first = new Date(calYear, calMonth, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; day: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ dateKey: null, day: null });
    const pad = (n: number) => String(n).padStart(2, "0");
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateKey: `${calYear}-${pad(calMonth + 1)}-${pad(d)}`,
        day: d,
      });
    }
    return cells;
  }, [calYear, calMonth]);

  const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}`;
  const monthLogs = useMemo(
    () => userLogs.filter((l) => l.activity_date.startsWith(monthPrefix)),
    [userLogs, monthPrefix]
  );

  const selectedDayLogs = selectedDateKey ? logsByDate.get(selectedDateKey) || [] : [];

  const filteredFootprintLogs = useMemo(() => {
    return userLogs.filter((l) => {
      if (footprintFilter === "race") return l.entry_kind === "race";
      if (footprintFilter === "mountain") return l.entry_kind === "mountain" || Boolean(l.linked_trail_id);
      if (footprintFilter === "daily") return l.entry_kind === "daily" || l.entry_kind === "session";
      return true;
    });
  }, [userLogs, footprintFilter]);

  const handleCopyProfileUrl = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("race");
    url.searchParams.delete("meetup");
    url.searchParams.delete("trail");
    url.searchParams.set("user", profile.id);
    try {
      await navigator.clipboard.writeText(url.toString());
    } catch {
      // ignore
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
    setSelectedDateKey(null);
  };

  return (
    <div className="mx-auto max-w-[1040px] px-5 py-8 sm:py-10 space-y-6">
      {/* Top Breadcrumb Action */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-3 py-1.5 text-xs font-bold text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>아웃도어 피드로</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyProfileUrl}
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#3c4149] ring-1 ring-black/[0.08] transition hover:bg-[#f2f4f7]"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0d7a48]" />
                <span>프로필 링크 복사됨</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>프로필 공유</span>
              </>
            )}
          </button>
          {isMe && (
            <button
              type="button"
              onClick={() => onOpenCreateLog()}
              className="inline-flex items-center gap-1 rounded-full bg-[#131517] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-black"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>기록 남기기</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. PROFILE HERO CARD (Runner & Host Trust Showcase) */}
      <section className="rounded-[20px] border border-black/[0.07] bg-white p-6 shadow-[0_2px_12px_rgba(19,21,23,0.04)]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eceef1] text-[#5f6570] ring-2 ring-black/[0.07] sm:h-20 sm:w-20">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-8 w-8" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[22px] font-extrabold tracking-[-0.025em] text-[#131517] sm:text-[25px]">
                  {profile.display_name}
                </h1>
                {stats.hostedCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#e4f5ec] px-2.5 py-0.5 text-[11px] font-bold text-[#0d7a48]">
                    <Award className="h-3 w-3" />
                    인증 호스트 · {stats.hostedCount}회 운영
                  </span>
                )}
              </div>

              {profile.bio && (
                <p className="mt-1.5 max-w-[540px] text-[13.5px] leading-relaxed text-[#4b525c]">
                  {profile.bio}
                </p>
              )}

              {/* Profile Meta Pills */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-[#5f6570]">
                {profile.home_region && (
                  <span className="inline-flex items-center gap-1 rounded-[7px] bg-[#f2f4f7] px-2 py-0.5">
                    <MapPin className="h-3 w-3 text-[#8a9099]" />
                    {profile.home_region}
                  </span>
                )}
                {profile.preferred_pace && (
                  <span className="rounded-[7px] bg-[#f2f4f7] px-2 py-0.5">
                    페이스 · {profile.preferred_pace}
                  </span>
                )}
                {profile.pr_summary && (
                  <span className="rounded-[7px] bg-[#e8f1fd] px-2 py-0.5 text-[#1d63dc]">
                    PR · {profile.pr_summary}
                  </span>
                )}
                {profile.instagram_handle && (
                  <a
                    href={`https://instagram.com/${profile.instagram_handle}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-[7px] bg-[#f2f4f7] px-2 py-0.5 hover:bg-[#e2e5ea] hover:text-[#131517]"
                  >
                    <Instagram className="h-3 w-3" />@{profile.instagram_handle}
                  </a>
                )}
                {profile.strava_url && (
                  <a
                    href={profile.strava_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-[7px] bg-[#f2f4f7] px-2 py-0.5 hover:bg-[#e2e5ea] hover:text-[#131517]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Strava
                  </a>
                )}
              </div>

              <div className="mt-2.5 flex items-center gap-3 text-xs font-semibold text-[#6b707a] tabular-nums">
                <span>
                  팔로워 <strong className="text-[#131517]">{followerCount}</strong>
                </span>
                <span>
                  팔로잉 <strong className="text-[#131517]">{followingCount}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isMe ? (
              <button
                type="button"
                onClick={onOpenEditProfile}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.12] bg-white px-4 py-2 text-xs font-bold text-[#131517] transition hover:bg-[#f2f4f7]"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>프로필 편집</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onToggleFollow(profile.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                  isFollowing
                    ? "bg-[#eceef1] text-[#3c4149] hover:bg-[#e2e5ea]"
                    : "bg-[#131517] text-white hover:bg-black"
                }`}
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>팔로잉</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>팔로우</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* 6-Metric Outdoor & Host Trust Strip */}
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-black/[0.06] pt-5 sm:grid-cols-6 tabular-nums">
          <div className="rounded-[12px] bg-[#f7f8f9] px-3 py-2.5">
            <div className="text-[10.5px] font-semibold text-[#7d828c]">아웃도어 기록</div>
            <div className="mt-0.5 text-[18px] font-extrabold text-[#131517]">{stats.totalLogs}</div>
          </div>
          <div className="rounded-[12px] bg-[#f7f8f9] px-3 py-2.5">
            <div className="text-[10.5px] font-semibold text-[#7d828c]">누적 거리</div>
            <div className="mt-0.5 text-[18px] font-extrabold text-[#131517]">
              {stats.totalKm.toLocaleString()}
              <span className="ml-0.5 text-[11px] font-semibold text-[#7d828c]">km</span>
            </div>
          </div>
          <div className="rounded-[12px] bg-[#f7f8f9] px-3 py-2.5">
            <div className="text-[10.5px] font-semibold text-[#7d828c]">누적 상승</div>
            <div className="mt-0.5 text-[18px] font-extrabold text-[#0d7a48]">
              {stats.totalGain.toLocaleString()}
              <span className="ml-0.5 text-[11px] font-semibold text-[#7d828c]">m</span>
            </div>
          </div>
          <div className="rounded-[12px] bg-[#e8f1fd]/60 px-3 py-2.5">
            <div className="text-[10.5px] font-semibold text-[#1d63dc]">완주 대회</div>
            <div className="mt-0.5 text-[18px] font-extrabold text-[#1d63dc]">
              {stats.raceCount}
              <span className="ml-0.5 text-[11px] font-semibold">회</span>
            </div>
          </div>
          <div className="rounded-[12px] bg-amber-50/80 px-3 py-2.5">
            <div className="text-[10.5px] font-semibold text-amber-800">100대 명산</div>
            <div className="mt-0.5 text-[18px] font-extrabold text-amber-800">
              {stats.kfsCount}
              <span className="ml-0.5 text-[11px] font-semibold">/100</span>
            </div>
          </div>
          <div className="rounded-[12px] bg-[#e4f5ec]/70 px-3 py-2.5">
            <div className="text-[10.5px] font-semibold text-[#0d7a48]">세션 운영</div>
            <div className="mt-0.5 text-[18px] font-extrabold text-[#0d7a48]">
              {stats.hostedCount}
              <span className="ml-0.5 text-[11px] font-semibold">회</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PROFILE VIEW TABS */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-black/[0.08] no-scrollbar">
        {(
          [
            { id: "calendar" as const, label: "날짜 캘린더", Icon: CalendarIcon },
            { id: "timeline" as const, label: "타임라인", Icon: List },
            { id: "footprint" as const, label: "족적 지도 & 스탬프", Icon: MapIcon },
            { id: "sessions" as const, label: `운영 · 참가 세션 (${hostedEvents.length + joinedEvents.length})`, Icon: Users },
          ] as const
        ).map((t) => {
          const active = activeTab === t.id;
          const Icon = t.Icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`relative inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 text-[13.5px] font-bold transition ${
                active ? "text-[#131517]" : "text-[#7d828c] hover:text-[#131517]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
              {active && (
                <span className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[#131517]" />
              )}
            </button>
          );
        })}
      </div>

      {/* ===================================================================
          TAB 1: DATE-BASED PHOTO CALENDAR (월별 사진 달력)
      =================================================================== */}
      {activeTab === "calendar" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          {/* Calendar Grid */}
          <div className="rounded-[18px] border border-black/[0.07] bg-white p-4 sm:p-5 shadow-[0_1px_4px_rgba(19,21,23,0.03)]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-[18px] font-extrabold tracking-[-0.02em] text-[#131517] tabular-nums">
                  {calYear}년 {calMonth + 1}월
                </h2>
                <span className="rounded-full bg-[#eceef1] px-2 py-0.5 text-[11px] font-bold text-[#5f6570] tabular-nums">
                  이달 {monthLogs.length}개 기록
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#f2f4f7] text-[#3c4149] hover:bg-[#e2e5ea]"
                  aria-label="이전 달"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCalYear(now.getFullYear());
                    setCalMonth(now.getMonth());
                    setSelectedDateKey(null);
                  }}
                  className="rounded-[9px] bg-[#f2f4f7] px-2.5 py-1.5 text-xs font-bold text-[#3c4149] hover:bg-[#e2e5ea]"
                >
                  오늘
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#f2f4f7] text-[#3c4149] hover:bg-[#e2e5ea]"
                  aria-label="다음 달"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-bold text-[#8a9099]">
              {DAY_HEADERS.map((d, i) => (
                <div key={d} className={i === 0 ? "text-rose-500" : i === 6 ? "text-[#1d63dc]" : ""}>
                  {d}
                </div>
              ))}
            </div>

            {/* Day Cells */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.dateKey || !cell.day) {
                  return <div key={`empty-${idx}`} className="aspect-square" />;
                }
                const dayLogs = logsByDate.get(cell.dateKey) || [];
                const firstLog = dayLogs[0];
                const hasPhoto = Boolean(firstLog?.photos?.[0]);
                const isSelected = selectedDateKey === cell.dateKey;
                const isToday =
                  cell.dateKey ===
                  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
                    now.getDate()
                  ).padStart(2, "0")}`;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    className={`group relative flex aspect-square flex-col items-start justify-between overflow-hidden rounded-[11px] border p-1.5 text-left transition ${
                      isSelected
                        ? "border-[#131517] ring-2 ring-[#131517]/20"
                        : dayLogs.length > 0
                        ? "border-black/[0.1] hover:border-black/30"
                        : "border-black/[0.04] bg-[#fafbfc] hover:bg-[#f2f4f7]"
                    }`}
                  >
                    {hasPhoto ? (
                      <>
                        <img
                          src={firstLog.photos[0]}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/55" />
                      </>
                    ) : firstLog ? (
                      <div
                        className="absolute inset-0 opacity-14"
                        style={{
                          backgroundColor: ENTRY_KIND_META[firstLog.entry_kind].pinColor,
                        }}
                      />
                    ) : null}

                    <span
                      className={`relative z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                        hasPhoto
                          ? "bg-black/45 text-white"
                          : isToday
                          ? "bg-[#131517] text-white"
                          : "text-[#3c4149]"
                      }`}
                    >
                      {cell.day}
                    </span>

                    {dayLogs.length > 0 && (
                      <div className="relative z-10 flex w-full items-center justify-between gap-0.5">
                        <span
                          className={`truncate rounded px-1 py-0.2 text-[9px] font-extrabold tabular-nums ${
                            hasPhoto
                              ? "bg-black/55 text-white"
                              : "bg-white/90 text-[#131517]"
                          }`}
                        >
                          {firstLog.entry_kind === "race"
                            ? "🏅"
                            : firstLog.distance_km
                            ? `${firstLog.distance_km}K`
                            : ACTIVITY_META[firstLog.activity_type].shortLabel}
                        </span>
                        {dayLogs.length > 1 && (
                          <span className="rounded-full bg-[#131517] px-1 text-[8.5px] font-bold text-white">
                            +{dayLogs.length - 1}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Day Detail Panel */}
          <aside className="space-y-3">
            <div className="rounded-[16px] border border-black/[0.07] bg-white p-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/[0.05]">
                <div>
                  <h3 className="text-sm font-bold text-[#131517] tabular-nums">
                    {selectedDateKey
                      ? `${selectedDateKey.replaceAll("-", ".")}의 기록`
                      : `${calMonth + 1}월 기록 모아보기`}
                  </h3>
                  <p className="text-[11px] text-[#7d828c]">
                    달력의 날짜를 눌러 그날의 아웃도어 추억을 확인하세요.
                  </p>
                </div>
                {isMe && selectedDateKey && (
                  <button
                    type="button"
                    onClick={() => onOpenCreateLog({ activity_date: selectedDateKey })}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#131517] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-black"
                  >
                    <Plus className="h-3 w-3" />
                    추가
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-2.5 max-h-[420px] overflow-y-auto">
                {(selectedDateKey ? selectedDayLogs : monthLogs).length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-xs font-semibold text-[#7d828c]">
                      {selectedDateKey
                        ? "이 날짜에는 아직 저장된 기록이 없습니다."
                        : "이번 달에는 아직 기록이 없습니다."}
                    </p>
                    {isMe && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCreateLog(
                            selectedDateKey ? { activity_date: selectedDateKey } : undefined
                          )
                        }
                        className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#131517] px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>이 날의 추억 기록하기</span>
                      </button>
                    )}
                  </div>
                ) : (
                  (selectedDateKey ? selectedDayLogs : monthLogs).map((log) => (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => onSelectLog(log)}
                      className="group flex w-full items-start gap-3 rounded-[12px] border border-black/[0.06] bg-[#fafbfc] p-2.5 text-left transition hover:border-black/20 hover:bg-white"
                    >
                      <EventPoster
                        activityType={log.activity_type}
                        coverTheme={log.cover_theme}
                        coverImageUrl={log.photos[0] || null}
                        footerLabel={log.activity_date.slice(5).replace("-", ".")}
                        distanceKm={log.distance_km}
                        region={log.region}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 text-[10.5px] font-bold">
                          <span
                            className={`rounded px-1.5 py-0.2 ${ENTRY_KIND_META[log.entry_kind].badgeBg} ${ENTRY_KIND_META[log.entry_kind].badgeText}`}
                          >
                            {ENTRY_KIND_META[log.entry_kind].shortLabel}
                          </span>
                          <span className="text-[#8a9099] tabular-nums">{log.activity_date}</span>
                          {log.visibility === "private" && <Lock className="h-3 w-3 text-[#8a9099]" />}
                        </div>
                        <div className="mt-0.5 truncate text-[13.5px] font-bold text-[#131517]">
                          {log.title}
                        </div>
                        <div className="mt-0.5 truncate text-[11.5px] text-[#6b707a] tabular-nums">
                          {log.distance_km ? `${log.distance_km}km` : log.place_name}
                          {log.finish_time_text ? ` · ${log.finish_time_text}` : ""}
                          {log.elevation_gain_m ? ` · D+${log.elevation_gain_m}m` : ""}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ===================================================================
          TAB 2: VERTICAL LUMA TIMELINE (날짜별 세로 회고)
      =================================================================== */}
      {activeTab === "timeline" && (
        <div className="max-w-[740px]">
          {userLogs.length === 0 ? (
            <div className="rounded-[16px] border border-black/[0.07] bg-white px-6 py-16 text-center">
              <p className="text-sm font-bold text-[#131517]">아직 아웃도어 기록이 없습니다.</p>
              {isMe && (
                <button
                  type="button"
                  onClick={() => onOpenCreateLog()}
                  className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#131517] px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>첫 번째 추억 남기기</span>
                </button>
              )}
            </div>
          ) : (
            <div className="relative pl-5">
              <div className="pointer-events-none absolute top-2 bottom-4 left-[4.5px] border-l border-dashed border-[#d4d8df]" />
              <div className="space-y-5">
                {userLogs.map((log) => {
                  const liked = Boolean(currentUser && log.likes_user_ids.includes(currentUser.id));
                  return (
                    <div key={log.id} className="relative">
                      <span className="absolute top-2 -left-[20px] h-[10px] w-[10px] rounded-full border-2 border-[#f7f8f9] bg-[#131517]" />
                      <div className="mb-1.5 text-xs font-bold text-[#5f6570] tabular-nums">
                        {log.activity_date.replaceAll("-", ".")}
                      </div>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectLog(log)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectLog(log);
                          }
                        }}
                        className="group flex items-start justify-between gap-4 rounded-[14px] border border-black/[0.07] bg-white p-4 shadow-[0_1px_2px_rgba(19,21,23,0.03)] transition hover:border-black/20 hover:shadow-[0_6px_18px_rgba(19,21,23,0.06)] cursor-pointer"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                            <span
                              className={`rounded px-1.5 py-0.5 ${ENTRY_KIND_META[log.entry_kind].badgeBg} ${ENTRY_KIND_META[log.entry_kind].badgeText}`}
                            >
                              {ENTRY_KIND_META[log.entry_kind].label}
                            </span>
                            <span className="text-[#7d828c]">{ACTIVITY_META[log.activity_type].label}</span>
                            {log.visibility === "private" && (
                              <span className="inline-flex items-center gap-0.5 text-[#7d828c]">
                                <Lock className="h-3 w-3" /> 비공개
                              </span>
                            )}
                          </div>
                          <h3 className="text-[16px] font-bold text-[#131517]">{log.title}</h3>
                          {log.memo && (
                            <p className="line-clamp-2 text-xs leading-relaxed text-[#5f6570]">
                              {log.memo}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-semibold text-[#5f6570] tabular-nums">
                            {log.distance_km && (
                              <span className="rounded bg-[#f2f4f7] px-1.5 py-0.5">
                                {log.distance_km} km
                              </span>
                            )}
                            {log.finish_time_text && (
                              <span className="rounded bg-[#e8f1fd] px-1.5 py-0.5 text-[#1d63dc]">
                                {log.finish_time_text}
                              </span>
                            )}
                            {log.elevation_gain_m && log.elevation_gain_m > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#0d7a48]">
                                <TrendingUp className="h-3 w-3" />D+{log.elevation_gain_m}m
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleLike(log);
                              }}
                              className="inline-flex items-center gap-1 text-[#7d828c] hover:text-rose-500"
                            >
                              <Heart className={`h-3.5 w-3.5 ${liked ? "fill-rose-500 text-rose-500" : ""}`} />
                              {log.likes_user_ids.length}
                            </button>
                            <span className="inline-flex items-center gap-1 text-[#7d828c]">
                              <MessageCircle className="h-3.5 w-3.5" />
                              {log.comments.length}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenShareCard(log);
                              }}
                              className="inline-flex items-center gap-1 text-[#7d828c] hover:text-[#131517]"
                            >
                              <Instagram className="h-3.5 w-3.5" />
                              카드
                            </button>
                          </div>
                        </div>

                        <EventPoster
                          activityType={log.activity_type}
                          coverTheme={log.cover_theme}
                          coverImageUrl={log.photos[0] || null}
                          footerLabel={log.activity_date.slice(5).replace("-", ".")}
                          distanceKm={log.distance_km}
                          region={log.region}
                          size="md"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================
          TAB 3: FOOTPRINT MAP (과거 대회 + 100대 명산 + 일상) & STAMP BOARD
      =================================================================== */}
      {activeTab === "footprint" && (
        <div className="space-y-6">
          {/* Map Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-[12px] border border-black/[0.07] bg-white p-1">
              {(
                [
                  { id: "all" as const, label: `전체 족적 (${userLogs.length})` },
                  { id: "race" as const, label: `완주 대회 (${stats.raceCount})` },
                  { id: "mountain" as const, label: `100대 명산 (${stats.kfsCount})` },
                  {
                    id: "daily" as const,
                    label: `세션 · 일상 (${userLogs.filter((l) => l.entry_kind === "daily" || l.entry_kind === "session").length})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFootprintFilter(f.id)}
                  className={`rounded-[9px] px-3 py-1.5 text-xs font-bold transition ${
                    footprintFilter === f.id
                      ? "bg-[#131517] text-white"
                      : "text-[#5f6570] hover:text-[#131517]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {isMe && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenCreateLog({ entry_kind: "race", activity_type: "running" })}
                  className="inline-flex items-center gap-1 rounded-full bg-[#e8f1fd] px-3 py-1.5 text-xs font-bold text-[#1d63dc] hover:bg-[#d7e6fc]"
                >
                  <Medal className="h-3.5 w-3.5" />
                  <span>과거 대회 추가</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreateLog({ entry_kind: "mountain", activity_type: "hiking" })}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  <Mountain className="h-3.5 w-3.5" />
                  <span>명산 완등 추가</span>
                </button>
              </div>
            )}
          </div>

          <FootprintMap logs={filteredFootprintLogs} onSelectLog={onSelectLog} className="h-[410px] w-full" />

          {/* Two Stamp Boards Side by Side: Past/Current Races Medal Archive + 100대 명산 Board */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Race Finish Medal Archive */}
            <div className="rounded-[16px] border border-black/[0.07] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Medal className="h-4.5 w-4.5 text-[#1d63dc]" />
                  <h3 className="text-[15.5px] font-bold text-[#131517]">
                    완주 대회 메달 아카이브 ({stats.raceCount})
                  </h3>
                </div>
                {isMe && (
                  <button
                    type="button"
                    onClick={() => onOpenCreateLog({ entry_kind: "race" })}
                    className="text-xs font-bold text-[#1d63dc] hover:underline"
                  >
                    + 과거 대회 기록
                  </button>
                )}
              </div>

              {stats.raceLogs.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#8a9099]">
                  아직 등록된 마라톤·트레일 완주 대회가 없습니다. 과거 완주 기록을 추가해 족적 지도를 채워보세요!
                </p>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                  {stats.raceLogs.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onSelectLog(r)}
                      className="flex w-full items-center justify-between gap-3 rounded-[11px] border border-black/[0.06] bg-[#fafbfc] px-3.5 py-2.5 text-left transition hover:border-black/20 hover:bg-white"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums">
                          <span
                            className={`rounded px-1.5 py-0.2 ${
                              r.linked_race_category === "trail"
                                ? "bg-[#e4f5ec] text-[#0d7a48]"
                                : "bg-[#e8f1fd] text-[#1d63dc]"
                            }`}
                          >
                            {r.linked_race_category === "trail" ? "트레일" : "마라톤"}
                          </span>
                          <span className="text-[#7d828c]">{r.activity_date.replaceAll("-", ".")}</span>
                          <span className="text-[#8a9099]">{r.region}</span>
                        </div>
                        <div className="mt-0.5 truncate text-[13.5px] font-bold text-[#131517]">
                          {r.linked_race_name || r.title}
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        {r.finish_time_text && (
                          <div className="text-[13px] font-extrabold text-[#1d63dc]">
                            {r.finish_time_text}
                          </div>
                        )}
                        {r.distance_km && (
                          <div className="text-[11px] font-semibold text-[#6b707a]">
                            {r.distance_km}km
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 100대 명산 Stamp Board */}
            <div className="rounded-[16px] border border-black/[0.07] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mountain className="h-4.5 w-4.5 text-amber-600" />
                  <h3 className="text-[15.5px] font-bold text-[#131517]">
                    산림청 100대 명산 스탬프 ({stats.kfsCount}/100)
                  </h3>
                </div>
                <span className="text-xs font-extrabold tabular-nums text-amber-700">
                  {stats.kfsCount}%
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[#eceef1]">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{ width: `${Math.min(100, stats.kfsCount)}%` }}
                />
              </div>

              {stats.kfsCount === 0 ? (
                <p className="py-6 text-center text-xs text-[#8a9099]">
                  100대 명산 기록을 남기면 완등 스탬프가 자동으로 채워집니다.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 pt-1 max-h-[260px] overflow-y-auto">
                  {Array.from(stats.kfsTrailIds).map((tid) => {
                    const trail = HIKING_TRAILS.find((t) => t.id === tid);
                    if (!trail) return null;
                    const firstLog = userLogs.find((l) => l.linked_trail_id === tid);
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => firstLog && onSelectLog(firstLog)}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      >
                        <span>⛰️</span>
                        <span>{trail.mountain_name}</span>
                        <span className="text-[10px] opacity-70">{trail.max_elevation_m}m</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 4: HOSTED & JOINED SESSIONS (호스트 신뢰 검증)
      =================================================================== */}
      {activeTab === "sessions" && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-[16px] border border-black/[0.07] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[15.5px] font-bold text-[#131517]">
                호스트로 운영한 세션 ({hostedEvents.length})
              </h3>
              <span className="text-xs font-semibold text-[#0d7a48] tabular-nums">
                누적 {stats.totalParticipantsHosted}명 참여
              </span>
            </div>
            {hostedEvents.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8a9099]">
                아직 직접 개설한 세션이 없습니다.
              </p>
            ) : (
              <div className="space-y-2.5">
                {hostedEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className="flex w-full items-center gap-3 rounded-[12px] border border-black/[0.06] bg-[#fafbfc] p-2.5 text-left transition hover:border-black/20 hover:bg-white"
                  >
                    <EventPoster
                      activityType={ev.activity_type}
                      coverTheme={ev.cover_theme}
                      coverImageUrl={ev.cover_image_url}
                      startAt={ev.start_at}
                      distanceKm={ev.distance_km}
                      region={ev.region}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-bold text-[#131517]">
                        {ev.title}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#6b707a] tabular-nums">
                        {ev.start_at.slice(0, 10)} · {ev.region} ·{" "}
                        {ev.rsvps.filter((r) => r.status === "confirmed").length}/{ev.capacity}명
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[16px] border border-black/[0.07] bg-white p-5 space-y-3">
            <h3 className="text-[15.5px] font-bold text-[#131517]">
              참여한 세션 ({joinedEvents.length})
            </h3>
            {joinedEvents.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#8a9099]">
                아직 참여한 세션이 없습니다.
              </p>
            ) : (
              <div className="space-y-2.5">
                {joinedEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    className="flex w-full items-center gap-3 rounded-[12px] border border-black/[0.06] bg-[#fafbfc] p-2.5 text-left transition hover:border-black/20 hover:bg-white"
                  >
                    <EventPoster
                      activityType={ev.activity_type}
                      coverTheme={ev.cover_theme}
                      coverImageUrl={ev.cover_image_url}
                      startAt={ev.start_at}
                      distanceKm={ev.distance_km}
                      region={ev.region}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-bold text-[#131517]">
                        {ev.title}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#6b707a] tabular-nums">
                        {ev.start_at.slice(0, 10)} · {ev.region} · 호스트 {ev.host?.display_name}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
