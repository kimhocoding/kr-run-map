import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  Clock,
  Heart,
  Instagram,
  Medal,
  MessageCircle,
  Plus,
  Search,
  TrendingUp,
  User,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  ACTIVITY_META,
  type ActivityType,
  type CommunityEvent,
  type UserProfile,
} from "../../types/community";
import {
  ENTRY_KIND_META,
  type FollowRelation,
  type LogPresetInput,
  type OutdoorLog,
} from "../../types/social";
import { EventPoster } from "../community/EventPoster";

interface OutdoorFeedHubProps {
  clockLabel: string;
  logs: OutdoorLog[];
  events: CommunityEvent[];
  profiles: UserProfile[];
  follows: FollowRelation[];
  currentUser: UserProfile | null;
  onSelectLog: (log: OutdoorLog) => void;
  onSelectUser: (userId: string) => void;
  onOpenCreateLog: (preset?: LogPresetInput) => void;
  onOpenMyLogbook: () => void;
  onToggleLike: (log: OutdoorLog) => Promise<void>;
  onToggleFollow: (targetUserId: string) => Promise<void>;
  onOpenShareCard: (log: OutdoorLog) => void;
}

type FeedTab = "all" | "following" | "race" | "mountain" | "session";

export const OutdoorFeedHub: React.FC<OutdoorFeedHubProps> = ({
  clockLabel,
  logs,
  events,
  profiles,
  follows,
  currentUser,
  onSelectLog,
  onSelectUser,
  onOpenCreateLog,
  onOpenMyLogbook,
  onToggleLike,
  onToggleFollow,
  onOpenShareCard,
}) => {
  const [feedTab, setFeedTab] = useState<FeedTab>("all");
  const [activityFilter, setActivityFilter] = useState<"all" | ActivityType>("all");
  const [query, setQuery] = useState("");

  const followingSet = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      follows.filter((f) => f.follower_id === currentUser.id).map((f) => f.following_id)
    );
  }, [follows, currentUser]);

  const publicLogs = useMemo(
    () => logs.filter((l) => l.visibility === "public" || (currentUser && l.user_id === currentUser.id)),
    [logs, currentUser]
  );

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publicLogs.filter((l) => {
      if (feedTab === "following") {
        if (!currentUser) return false;
        if (!followingSet.has(l.user_id) && l.user_id !== currentUser.id) return false;
      } else if (feedTab === "race") {
        if (l.entry_kind !== "race") return false;
      } else if (feedTab === "mountain") {
        if (l.entry_kind !== "mountain" && !l.linked_trail_id) return false;
      } else if (feedTab === "session") {
        if (l.entry_kind !== "session") return false;
      }

      if (activityFilter !== "all" && l.activity_type !== activityFilter) return false;

      if (q) {
        const hay = `${l.title} ${l.memo} ${l.region} ${l.place_name} ${l.linked_race_name || ""} ${
          l.user?.display_name || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [publicLogs, feedTab, activityFilter, query, currentUser, followingSet]);

  // Featured active runners & hosts
  const activeRunners = useMemo(() => {
    const byId = new Map<
      string,
      { profile: UserProfile; logCount: number; hostedCount: number; raceCount: number }
    >();
    const ensure = (u?: UserProfile | null) => {
      if (!u) return null;
      let rec = byId.get(u.id);
      if (!rec) {
        rec = { profile: u, logCount: 0, hostedCount: 0, raceCount: 0 };
        byId.set(u.id, rec);
      }
      return rec;
    };
    for (const p of profiles) ensure(p);
    for (const l of publicLogs) {
      const rec = ensure(l.user);
      if (rec) {
        rec.logCount++;
        if (l.entry_kind === "race") rec.raceCount++;
      }
    }
    for (const ev of events) {
      if (ev.status === "cancelled") continue;
      const rec = ensure(ev.host);
      if (rec) rec.hostedCount++;
    }
    return Array.from(byId.values())
      .filter((r) => r.logCount > 0 || r.hostedCount > 0)
      .sort((a, b) => b.hostedCount * 2 + b.logCount - (a.hostedCount * 2 + a.logCount))
      .slice(0, 6);
  }, [profiles, publicLogs, events]);

  const myStats = useMemo(() => {
    if (!currentUser) return null;
    const mine = logs.filter((l) => l.user_id === currentUser.id);
    const thisMonth = new Date().toISOString().slice(0, 7);
    return {
      total: mine.length,
      monthCount: mine.filter((l) => l.activity_date.startsWith(thisMonth)).length,
      raceCount: mine.filter((l) => l.entry_kind === "race").length,
      mountainCount: new Set(mine.map((l) => l.linked_trail_id).filter(Boolean)).size,
    };
  }, [logs, currentUser]);

  return (
    <div className="w-full">
      {/* Luma Atmospheric Steel-Blue Hero (Matches Road / Trail / Hiking / Sessions) */}
      <section className="luma-hero-bg relative overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 460"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="socialFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6c87a6" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#4f6c8c" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="socialNear" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#27474e" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#162d36" stopOpacity="0.98" />
            </linearGradient>
          </defs>
          <path
            d="M540 460 L710 270 L835 310 L985 168 L1120 242 L1265 130 L1440 215 L1440 460 Z"
            fill="url(#socialFar)"
          />
          <path
            d="M720 460 L905 330 L1050 365 L1200 245 L1340 310 L1440 250 L1440 460 Z"
            fill="url(#socialNear)"
          />
        </svg>
        <div className="luma-hero-mask pointer-events-none absolute inset-0" />

        <div className="relative z-10 mx-auto max-w-[1040px] px-5 pt-10 pb-14 sm:pt-12 sm:pb-16">
          <div className="max-w-[560px]">
            <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-xs ring-1 ring-white/25">
              <BookOpen className="h-5 w-5" />
            </div>
            <p className="text-[18px] font-medium tracking-[-0.02em] text-white/78">
              날짜별로 쌓이는 나의 아웃도어 추억
            </p>
            <h1 className="mt-0.5 text-[36px] font-bold leading-[1.12] tracking-[-0.03em] text-white sm:text-[44px]">
              아웃도어 로그북
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-white/85 tabular-nums">
              <Clock className="h-4 w-4 text-white/75" />
              <span>{clockLabel}</span>
              <span className="text-white/40">·</span>
              <span>
                전체 기록 {publicLogs.length}개 · 사진 캘린더 · 과거 대회 &amp; 100대 명산 족적 지도
              </span>
            </div>
            <p className="mt-3.5 text-[14.5px] leading-[1.6] text-white/90">
              매일의 러닝, 과거 완주한 마라톤·트레일 대회, 100대 명산 산행을 날짜별로 저장하고
              다른 러너·호스트의 아웃도어 라이프를 둘러보세요.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenCreateLog()}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-[#131517] shadow-sm transition hover:bg-neutral-100 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>오늘의 기록 남기기</span>
              </button>
              <button
                type="button"
                onClick={onOpenMyLogbook}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-4 py-2.5 text-[13px] font-bold text-white ring-1 ring-white/25 backdrop-blur-xs transition hover:bg-white/28"
              >
                <Calendar className="h-4 w-4" />
                <span>내 캘린더 · 족적 지도</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2-Column Editorial Feed Body */}
      <main className="mx-auto max-w-[1040px] px-5 py-9 sm:py-11">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
          {/* Left Column: Outdoor Social Feed */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex items-baseline gap-2">
                <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#131517]">
                  아웃도어 피드
                </h2>
                <span className="text-xs font-semibold tabular-nums text-[#8a9099]">
                  {filteredLogs.length}개
                </span>
              </div>

              <button
                type="button"
                onClick={() => onOpenCreateLog({ entry_kind: "race" })}
                className="inline-flex h-8 items-center gap-1 rounded-[9px] bg-[#eceef1] px-3 text-xs font-bold text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
              >
                <Medal className="h-3.5 w-3.5 text-[#1d63dc]" />
                <span>과거 대회 기록 추가</span>
              </button>
            </div>

            {/* Feed Tabs */}
            <div className="mb-3 flex items-center gap-1 overflow-x-auto border-b border-black/[0.07] no-scrollbar">
              {(
                [
                  { id: "all" as const, label: "전체 피드" },
                  { id: "following" as const, label: "팔로잉" },
                  { id: "race" as const, label: "대회 완주" },
                  { id: "mountain" as const, label: "100대 명산" },
                  { id: "session" as const, label: "세션 후기" },
                ] as const
              ).map((t) => {
                const active = feedTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFeedTab(t.id)}
                    className={`relative shrink-0 px-3 py-2.5 text-[13px] font-bold transition ${
                      active ? "text-[#131517]" : "text-[#7d828c] hover:text-[#131517]"
                    }`}
                  >
                    {t.label}
                    {active && (
                      <span className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[#131517]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Filter Row */}
            <div className="mb-5 flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center rounded-[10px] border border-black/[0.07] bg-white p-0.5">
                {(
                  [
                    { id: "all" as const, label: "전체" },
                    { id: "running" as const, label: "러닝" },
                    { id: "trail" as const, label: "트레일" },
                    { id: "hiking" as const, label: "하이킹" },
                    { id: "trekking" as const, label: "트래킹" },
                  ] as const
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setActivityFilter(a.id)}
                    className={`rounded-[8px] px-2.5 py-1 text-xs font-semibold transition ${
                      activityFilter === a.id
                        ? "bg-[#131517] text-white"
                        : "text-[#5f6570] hover:text-[#131517]"
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>

              <div className="relative flex-1 min-w-[160px]">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="제목, 대회명, 산 이름, 러너 검색..."
                  className="w-full rounded-[10px] border border-black/[0.07] bg-white py-1.5 pr-3 pl-8 text-xs font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517]/30 focus:outline-none"
                />
              </div>
            </div>

            {/* Feed Cards */}
            {filteredLogs.length === 0 ? (
              <div className="rounded-[14px] border border-black/[0.07] bg-white px-6 py-16 text-center">
                <p className="text-sm font-bold text-[#131517]">
                  {feedTab === "following"
                    ? "팔로우 중인 러너의 기록이 아직 없습니다."
                    : "조건에 맞는 아웃도어 기록이 없습니다."}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenCreateLog()}
                  className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#131517] px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>첫 기록 남기기</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredLogs.map((log) => {
                  const liked = Boolean(currentUser && log.likes_user_ids.includes(currentUser.id));
                  const kindMeta = ENTRY_KIND_META[log.entry_kind];
                  const actMeta = ACTIVITY_META[log.activity_type];

                  return (
                    <article
                      key={log.id}
                      onClick={() => onSelectLog(log)}
                      className="group rounded-[16px] border border-black/[0.07] bg-white p-4 shadow-[0_1px_3px_rgba(19,21,23,0.03)] transition hover:border-black/18 hover:shadow-[0_6px_20px_rgba(19,21,23,0.06)] cursor-pointer"
                    >
                      {/* Author Header */}
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectUser(log.user_id);
                          }}
                          className="flex min-w-0 items-center gap-2 text-left"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eceef1] text-xs font-bold text-[#3c4149]">
                            {log.user?.avatar_url ? (
                              <img
                                src={log.user.avatar_url}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <User className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-bold text-[#131517] hover:underline">
                              {log.user?.display_name || "러너"}
                            </div>
                            <div className="text-[11px] text-[#8a9099] tabular-nums">
                              {log.activity_date.replaceAll("-", ".")} ·{" "}
                              {[log.region, log.place_name].filter(Boolean).join(" · ")}
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <span
                            className={`rounded-[6px] px-2 py-0.5 text-[10.5px] font-bold ${kindMeta.badgeBg} ${kindMeta.badgeText}`}
                          >
                            {kindMeta.shortLabel}
                          </span>
                          <span
                            className={`rounded-[6px] px-2 py-0.5 text-[10.5px] font-bold ${actMeta.badgeBg} ${actMeta.badgeText}`}
                          >
                            {actMeta.shortLabel}
                          </span>
                        </div>
                      </div>

                      {/* Content Body */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <h3 className="text-[16px] font-bold leading-snug tracking-[-0.015em] text-[#131517] sm:text-[17px]">
                            {log.title}
                          </h3>

                          {log.linked_race_name && (
                            <div className="inline-flex items-center gap-1 text-[12px] font-bold text-[#1d63dc]">
                              <Medal className="h-3.5 w-3.5" />
                              <span>{log.linked_race_name}</span>
                            </div>
                          )}

                          {log.memo && (
                            <p className="line-clamp-2 text-[13px] leading-relaxed text-[#5f6570]">
                              {log.memo}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11.5px] font-bold tabular-nums">
                            {log.distance_km && (
                              <span className="rounded-[6px] bg-[#f3f4f6] px-2 py-0.5 text-[#3c4149]">
                                {log.distance_km} km
                              </span>
                            )}
                            {log.finish_time_text && (
                              <span className="rounded-[6px] bg-[#e8f1fd] px-2 py-0.5 text-[#1d63dc]">
                                {log.finish_time_text}
                              </span>
                            )}
                            {log.elevation_gain_m && log.elevation_gain_m > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded-[6px] bg-[#e4f5ec]/75 px-2 py-0.5 text-[#0d7a48]">
                                <TrendingUp className="h-3 w-3" />
                                D+{log.elevation_gain_m}m
                              </span>
                            )}
                            {log.pace_text && (
                              <span className="rounded-[6px] bg-[#f3f4f6] px-2 py-0.5 text-[#5f6570]">
                                {log.pace_text}
                              </span>
                            )}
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

                      {/* Photo strip if multiple photos */}
                      {log.photos.length > 1 && (
                        <div className="mt-3 grid grid-cols-3 gap-1.5">
                          {log.photos.slice(1, 4).map((p, idx) => (
                            <div
                              key={`${p}-${idx}`}
                              className="h-20 overflow-hidden rounded-[9px] bg-[#eceef1]"
                            >
                              <img src={p} alt="" className="h-full w-full object-cover" />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Footer Reactions */}
                      <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-xs font-semibold text-[#6b707a]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleLike(log);
                            }}
                            className={`inline-flex items-center gap-1 transition ${
                              liked ? "text-rose-500" : "hover:text-rose-500"
                            }`}
                          >
                            <Heart className={`h-3.5 w-3.5 ${liked ? "fill-rose-500" : ""}`} />
                            <span className="tabular-nums">{log.likes_user_ids.length}</span>
                          </button>
                          <span className="inline-flex items-center gap-1">
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span className="tabular-nums">{log.comments.length}</span>
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenShareCard(log);
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-bold text-[#3c4149] hover:bg-[#e2e5ea] hover:text-[#131517]"
                        >
                          <Instagram className="h-3 w-3" />
                          <span>공유 카드</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Sticky Sidebar: My Logbook Summary + Active Hosts/Runners */}
          <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-20 lg:w-[320px]">
            {/* My Logbook Quick Card */}
            <div className="rounded-[16px] border border-black/[0.07] bg-white p-4.5 shadow-[0_1px_4px_rgba(19,21,23,0.03)]">
              <div className="mb-2.5 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#131517] text-white">
                  {currentUser?.avatar_url ? (
                    <img
                      src={currentUser.avatar_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Calendar className="h-4.5 w-4.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-bold text-[#131517]">
                    {currentUser ? `${currentUser.display_name}님의 로그북` : "내 아웃도어 로그북"}
                  </div>
                  <div className="text-[11.5px] text-[#7d828c]">
                    날짜별 캘린더 · 과거 대회 &amp; 명산 족적
                  </div>
                </div>
              </div>

              {myStats && (
                <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-[11px] bg-[#f7f8f9] p-2 text-center tabular-nums">
                  <div>
                    <div className="text-[15px] font-extrabold text-[#131517]">{myStats.total}</div>
                    <div className="text-[10px] font-semibold text-[#7d828c]">전체 기록</div>
                  </div>
                  <div>
                    <div className="text-[15px] font-extrabold text-[#1d63dc]">
                      {myStats.raceCount}
                    </div>
                    <div className="text-[10px] font-semibold text-[#7d828c]">완주 대회</div>
                  </div>
                  <div>
                    <div className="text-[15px] font-extrabold text-amber-700">
                      {myStats.mountainCount}
                    </div>
                    <div className="text-[10px] font-semibold text-[#7d828c]">100대 명산</div>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onOpenMyLogbook}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#131517] py-2.5 text-xs font-bold text-white transition hover:bg-black"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>내 캘린더 · 족적 지도 열기</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCreateLog()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-black/[0.1] bg-white py-2 text-xs font-bold text-[#131517] transition hover:bg-[#f2f4f7]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>새 기록 남기기</span>
                </button>
              </div>
            </div>

            {/* Active Hosts & Runners Directory */}
            {activeRunners.length > 0 && (
              <div className="rounded-[16px] border border-black/[0.07] bg-white p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#131517]">
                  <Users className="h-3.5 w-3.5 text-[#7d828c]" />
                  <span>활발한 호스트 · 러너</span>
                </div>
                <div className="space-y-2.5">
                  {activeRunners.map(({ profile: p, logCount, hostedCount, raceCount }) => {
                    const isMe = currentUser?.id === p.id;
                    const following = followingSet.has(p.id);
                    return (
                      <div key={p.id} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectUser(p.id)}
                          className="flex min-w-0 items-center gap-2 text-left"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eceef1] text-[11px] font-bold text-[#3c4149]">
                            {p.avatar_url ? (
                              <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
                            ) : (
                              (p.display_name || "러").slice(0, 1)
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#131517] hover:underline">
                              {p.display_name}
                            </div>
                            <div className="truncate text-[10.5px] text-[#7d828c] tabular-nums">
                              기록 {logCount} · 대회 {raceCount}
                              {hostedCount > 0 ? ` · 호스트 ${hostedCount}` : ""}
                            </div>
                          </div>
                        </button>

                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => onToggleFollow(p.id)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                              following
                                ? "bg-[#eceef1] text-[#3c4149]"
                                : "bg-[#131517] text-white hover:bg-black"
                            }`}
                          >
                            {following ? (
                              <>
                                <UserCheck className="h-3 w-3" />
                                <span>팔로잉</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="h-3 w-3" />
                                <span>팔로우</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
};
