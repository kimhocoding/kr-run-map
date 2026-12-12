import React, { useMemo, useRef, useState } from "react";
import {
  Award,
  Calendar as CalendarIcon,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  LayoutList,
  Lock,
  Medal,
  Mountain,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  TrendingUp,
  User,
  Users,
  X,
} from "lucide-react";
import {
  ACTIVITY_META,
  type CommunityEvent,
  type UserProfile,
} from "../../types/community";
import {
  ENTRY_KIND_META,
  type LogPresetInput,
  type OutdoorLog,
} from "../../types/social";
import { HIKING_TRAILS } from "../../data/hikingTrails";
import { FootprintMap } from "./FootprintMap";

interface MyOutdoorMapHubProps {
  clockLabel?: string;
  profile: UserProfile | null;
  currentUser: UserProfile | null;
  allLogs: OutdoorLog[];
  allEvents: CommunityEvent[];
  onOpenCreateLog: (preset?: LogPresetInput) => void;
  onSelectLog: (log: OutdoorLog) => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onOpenEditProfile: () => void;
  onOpenLogin: () => void;
  onBackToMyMap?: () => void;
}

type KindTab = "all" | "race" | "mountain" | "trek_daily";
type ViewStyle = "feed" | "calendar";

const DAY_SHORT = ["일", "월", "화", "수", "목", "금", "토"];

const THEME_GRADIENT: Record<string, string> = {
  midnight: "from-[#1e293b] via-[#334155] to-[#0f172a]",
  forest: "from-[#14532d] via-[#1f4d3f] to-[#0f291e]",
  alpine: "from-[#1e3a5f] via-[#3b6e8c] to-[#172554]",
  sunrise: "from-[#9a3412] via-[#c2410c] to-[#431407]",
  obsidian: "from-[#18181b] via-[#27272a] to-[#09090b]",
  minimal: "from-[#475569] via-[#64748b] to-[#334155]",
};

function formatShortKoreanDate(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[1])}월 ${Number(parts[2])}일`;
}

function formatMonthHeading(ym: string): string {
  const [y, m] = ym.split("-");
  if (!y || !m) return ym;
  return `${y}년 ${Number(m)}월`;
}

export const MyOutdoorMapHub: React.FC<MyOutdoorMapHubProps> = ({
  profile,
  currentUser,
  allLogs,
  allEvents,
  onOpenCreateLog,
  onSelectLog,
  onSelectEvent,
  onOpenEditProfile,
  onOpenLogin,
  onBackToMyMap,
}) => {
  const [kindTab, setKindTab] = useState<KindTab>("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [viewStyle, setViewStyle] = useState<ViewStyle>("feed");
  const [hoveredLogId, setHoveredLogId] = useState<string | null>(null);
  const [focusedLogId, setFocusedLogId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const isMe = Boolean(currentUser && profile && currentUser.id === profile.id);
  const isViewingOther = Boolean(profile && (!currentUser || currentUser.id !== profile.id));

  // Scope logs to target profile (own logs incl. private, or host's public logs)
  const ownerLogs = useMemo(() => {
    if (!profile) return [];
    return allLogs
      .filter((l) => l.user_id === profile.id && (isMe || l.visibility === "public"))
      .sort((a, b) => {
        const d = b.activity_date.localeCompare(a.activity_date);
        return d !== 0 ? d : b.created_at.localeCompare(a.created_at);
      });
  }, [allLogs, profile, isMe]);

  const hostedEvents = useMemo(() => {
    if (!profile) return [];
    return allEvents.filter((e) => e.host_id === profile.id && e.status !== "cancelled");
  }, [allEvents, profile]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const l of ownerLogs) {
      const y = l.activity_date.slice(0, 4);
      if (y) set.add(y);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [ownerLogs]);

  // Base filter before kindTab -> accurate counts
  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ownerLogs.filter((l) => {
      if (yearFilter !== "all" && !l.activity_date.startsWith(yearFilter)) return false;
      if (q) {
        const hay = `${l.title} ${l.memo} ${l.region} ${l.city} ${l.place_name} ${
          l.linked_race_name || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ownerLogs, yearFilter, query]);

  const filteredLogs = useMemo(() => {
    return baseFiltered.filter((l) => {
      if (kindTab === "race") return l.entry_kind === "race";
      if (kindTab === "mountain") {
        if (l.entry_kind === "mountain") return true;
        if (l.linked_trail_id) {
          const tr = HIKING_TRAILS.find((t) => t.id === l.linked_trail_id);
          return tr ? tr.type !== "trekking" : true;
        }
        return false;
      }
      if (kindTab === "trek_daily") {
        if (l.entry_kind === "daily" || l.entry_kind === "session") return true;
        if (l.activity_type === "trekking") return true;
        if (l.linked_trail_id) {
          const tr = HIKING_TRAILS.find((t) => t.id === l.linked_trail_id);
          return tr?.type === "trekking";
        }
        return false;
      }
      return true;
    });
  }, [baseFiltered, kindTab]);

  // Inline lifetime summary stats (Option 2 compact header strip)
  const summaryStats = useMemo(() => {
    let totalKm = 0;
    let raceCount = 0;
    const kfsSet = new Set<string>();
    for (const l of ownerLogs) {
      if (l.distance_km) totalKm += Number(l.distance_km);
      if (l.entry_kind === "race") raceCount++;
      if (l.linked_trail_id) {
        const tr = HIKING_TRAILS.find((t) => t.id === l.linked_trail_id);
        if (tr?.kfs_number) kfsSet.add(tr.id);
      }
    }
    return {
      totalLogs: ownerLogs.length,
      totalKm: Math.round(totalKm * 10) / 10,
      raceCount,
      kfsCount: kfsSet.size,
    };
  }, [ownerLogs]);

  // Group filtered logs by YYYY-MM (Option 2 clean month headers)
  const monthGroups = useMemo(() => {
    const groups: Array<{ ym: string; label: string; items: OutdoorLog[] }> = [];
    const byYm = new Map<string, (typeof groups)[number]>();
    for (const l of filteredLogs) {
      const ym = l.activity_date.slice(0, 7);
      let g = byYm.get(ym);
      if (!g) {
        g = { ym, label: formatMonthHeading(ym), items: [] };
        byYm.set(ym, g);
        groups.push(g);
      }
      g.items.push(l);
    }
    return groups;
  }, [filteredLogs]);

  // Calendar helpers
  const logsByDate = useMemo(() => {
    const map = new Map<string, OutdoorLog[]>();
    for (const l of filteredLogs) {
      const k = l.activity_date.slice(0, 10);
      const arr = map.get(k) || [];
      arr.push(l);
      map.set(k, arr);
    }
    return map;
  }, [filteredLogs]);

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

  const selectedDayLogs = selectedDateKey ? logsByDate.get(selectedDateKey) || [] : [];

  const activeCardId = hoveredLogId || focusedLogId || filteredLogs[0]?.id || null;

  const hasActiveFilters = kindTab !== "all" || yearFilter !== "all" || query.trim() !== "";

  const resetFilters = () => {
    setKindTab("all");
    setYearFilter("all");
    setQuery("");
  };

  const handleShareProfile = async () => {
    if (!profile) return;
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

  const handleMapSelectLog = (log: OutdoorLog) => {
    setFocusedLogId(log.id);
    const el = cardRefs.current.get(log.id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    onSelectLog(log);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
    setSelectedDateKey(null);
  };

  return (
    <div className="flex w-full flex-col lg:h-[calc(100dvh-57px)] lg:flex-row lg:overflow-hidden">
      {/* =====================================================================
          RIGHT ON DESKTOP / TOP ON MOBILE: FULL-HEIGHT POLARSTEPS PHOTO MAP
      ===================================================================== */}
      <section className="relative order-1 h-[42dvh] min-h-[280px] w-full shrink-0 border-b border-black/[0.07] lg:order-2 lg:h-full lg:w-[55%] lg:border-b-0">
        <FootprintMap
          logs={filteredLogs}
          focusedLogId={focusedLogId || filteredLogs[0]?.id || null}
          hoveredLogId={hoveredLogId}
          onSelectLog={handleMapSelectLog}
          onHoverLog={setHoveredLogId}
          className="h-full w-full"
        />
      </section>

      {/* =====================================================================
          LEFT ON DESKTOP / BOTTOM ON MOBILE: SCROLLABLE PHOTO JOURNAL FEED
      ===================================================================== */}
      <section className="order-2 flex w-full flex-1 flex-col bg-[#f7f8f9] lg:order-1 lg:h-full lg:w-[45%] lg:overflow-y-auto lg:border-r lg:border-black/[0.07]">
        <div className="mx-auto w-full max-w-[620px] px-5 py-6 sm:px-7 sm:py-7">
          {/* 1. Compact Profile Header Strip (Option 2 Signature) */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-white shadow-xs"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#131517] text-white shadow-xs">
                  {profile ? <User className="h-5 w-5" /> : <Compass className="h-5 w-5" />}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-[18px] font-bold tracking-[-0.025em] text-[#131517]">
                    {profile ? profile.display_name : "나의 아웃도어 지도"}
                  </h1>
                  {isViewingOther && hostedEvents.length > 0 && (
                    <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-bold text-indigo-700">
                      호스트 · {hostedEvents.length}회
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-[12.5px] font-medium text-[#6b707a] tabular-nums">
                  {profile
                    ? `기록 ${summaryStats.totalLogs} · 완주 대회 ${summaryStats.raceCount} · 명산 ${summaryStats.kfsCount} · ${summaryStats.totalKm.toLocaleString()}km`
                    : "지도 위에 나의 러닝·등산·트래킹 추억 사진을 모아보세요"}
                </p>
              </div>
            </div>

            {/* Subtle Profile Action Icons */}
            <div className="flex shrink-0 items-center gap-1.5">
              {isViewingOther && currentUser && onBackToMyMap && (
                <button
                  type="button"
                  onClick={onBackToMyMap}
                  className="rounded-full bg-[#eceef1] px-3 py-1.5 text-xs font-bold text-[#131517] transition hover:bg-[#e2e5ea]"
                >
                  내 지도로
                </button>
              )}
              {isMe && (
                <button
                  type="button"
                  onClick={onOpenEditProfile}
                  title="프로필 수정"
                  aria-label="프로필 수정"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] bg-white text-[#5f6570] transition hover:border-black/20 hover:text-[#131517]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              {profile && (
                <button
                  type="button"
                  onClick={handleShareProfile}
                  title="내 지도 링크 복사"
                  aria-label="내 지도 링크 복사"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.08] bg-white text-[#5f6570] transition hover:border-black/20 hover:text-[#131517]"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 text-[#0d7a48]" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* 2. Clean Filter Pill Row + Subtle View / Search Controls (Option 2 Signature) */}
          <div className="mt-5 flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all" as const, label: "전체" },
                { id: "race" as const, label: "완주 대회" },
                { id: "mountain" as const, label: "100대 명산" },
                { id: "trek_daily" as const, label: "트래킹 · 일상" },
              ] as const
            ).map((pill) => {
              const active = kindTab === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setKindTab(pill.id)}
                  className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                    active
                      ? "bg-[#131517] text-white shadow-xs"
                      : "border border-black/[0.08] bg-white text-[#3c4149] hover:border-black/20 hover:text-[#131517]"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}

            {/* Year Selector Pill */}
            <div className="relative">
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                aria-label="연도 선택"
                className={`appearance-none rounded-full border py-1.5 pr-7 pl-3 text-[12.5px] font-semibold transition focus:outline-none cursor-pointer tabular-nums ${
                  yearFilter !== "all"
                    ? "border-[#131517] bg-[#131517] text-white"
                    : "border-black/[0.08] bg-white text-[#3c4149] hover:border-black/20"
                }`}
              >
                <option value="all" className="bg-white text-[#131517]">
                  전체 연도
                </option>
                {availableYears.map((y) => (
                  <option key={y} value={y} className="bg-white text-[#131517]">
                    {y}년
                  </option>
                ))}
              </select>
              <ChevronDown
                className={`pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 ${
                  yearFilter !== "all" ? "text-white/80" : "text-[#8a9099]"
                }`}
              />
            </div>

            {/* Far-Right Subtle Utility Icons (Search + Feed/Calendar Switch) */}
            <div className="ml-auto flex items-center gap-1">
              {ownerLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchOpen((v) => !v)}
                  title="기록 검색"
                  aria-label="기록 검색"
                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${
                    searchOpen || query
                      ? "border-[#131517] bg-[#131517] text-white"
                      : "border-black/[0.08] bg-white text-[#5f6570] hover:border-black/20 hover:text-[#131517]"
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
              )}

              <div className="inline-flex items-center rounded-full border border-black/[0.08] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setViewStyle("feed")}
                  title="포토 일지 보기"
                  aria-label="포토 일지 보기"
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
                    viewStyle === "feed"
                      ? "bg-[#131517] text-white"
                      : "text-[#6b707a] hover:text-[#131517]"
                  }`}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewStyle("calendar")}
                  title="달력 보기"
                  aria-label="달력 보기"
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
                    viewStyle === "calendar"
                      ? "bg-[#131517] text-white"
                      : "text-[#6b707a] hover:text-[#131517]"
                  }`}
                >
                  <CalendarIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Expandable Inline Search Bar */}
          {searchOpen && (
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="대회명, 산 이름, 장소, 메모 검색..."
                autoFocus
                className="w-full rounded-[11px] border border-black/[0.1] bg-white py-2 pr-9 pl-9 text-xs font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#8a9099] hover:text-[#131517]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* 3. Main Content: Empty State / Photo Journal Feed / Calendar */}
          <div className="mt-6">
            {!profile ? (
              /* Logged-out Empty State */
              <div className="rounded-[18px] border border-black/[0.07] bg-white p-8 text-center shadow-[0_2px_12px_rgba(19,21,23,0.03)]">
                <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f2f4f7] text-[#131517]">
                  <Camera className="h-5.5 w-5.5" />
                </div>
                <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[#131517]">
                  지도 위에 나의 아웃도어 추억을 기록해 보세요
                </h2>
                <p className="mx-auto mt-1.5 max-w-[340px] text-[13px] leading-relaxed text-[#6b707a]">
                  완주한 마라톤 대회, 100대 명산 정상 사진, 주말 러닝과 트래킹을 날짜와 위치별로
                  저장하면 오른쪽 지도에 나만의 포토 족적이 완성됩니다.
                </p>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#131517] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-black active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>로그인하고 첫 추억 남기기</span>
                </button>
              </div>
            ) : ownerLogs.length === 0 ? (
              /* Logged-in First-Time Empty State */
              <div className="rounded-[18px] border border-black/[0.07] bg-white p-7 text-center shadow-[0_2px_12px_rgba(19,21,23,0.03)]">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f2f4f7] text-[#131517]">
                  <Camera className="h-5.5 w-5.5" />
                </div>
                <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#131517]">
                  {isMe ? "첫 아웃도어 추억 사진을 남겨보세요" : "아직 공개된 기록이 없습니다"}
                </h2>
                <p className="mx-auto mt-1.5 max-w-[330px] text-[12.5px] leading-relaxed text-[#6b707a]">
                  {isMe
                    ? "사진과 날짜, 장소를 남기면 오른쪽 한국 지도 위에 원형 사진 핀이 바로 꽂힙니다."
                    : "공개 아웃도어 기록이 등록되면 이곳과 지도에 표시됩니다."}
                </p>
                {isMe && (
                  <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => onOpenCreateLog({ entry_kind: "race", activity_type: "running" })}
                      className="flex flex-col items-center gap-1.5 rounded-[12px] border border-black/[0.08] bg-[#fafbfc] px-3 py-3 text-xs font-bold text-[#131517] transition hover:border-blue-300 hover:bg-blue-50/60"
                    >
                      <Medal className="h-4 w-4 text-blue-600" />
                      <span>완주 대회 기록</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCreateLog({ entry_kind: "mountain", activity_type: "hiking" })}
                      className="flex flex-col items-center gap-1.5 rounded-[12px] border border-black/[0.08] bg-[#fafbfc] px-3 py-3 text-xs font-bold text-[#131517] transition hover:border-amber-300 hover:bg-amber-50/60"
                    >
                      <Mountain className="h-4 w-4 text-amber-700" />
                      <span>명산 · 트래킹</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCreateLog({ entry_kind: "daily", activity_type: "running" })}
                      className="flex flex-col items-center gap-1.5 rounded-[12px] border border-black/[0.08] bg-[#fafbfc] px-3 py-3 text-xs font-bold text-[#131517] transition hover:border-black/25 hover:bg-white"
                    >
                      <Plus className="h-4 w-4 text-[#131517]" />
                      <span>러닝 · 일상</span>
                    </button>
                  </div>
                )}
              </div>
            ) : filteredLogs.length === 0 ? (
              /* Filter Empty State */
              <div className="rounded-[16px] border border-black/[0.07] bg-white px-6 py-12 text-center">
                <p className="text-sm font-bold text-[#131517]">조건에 맞는 기록이 없습니다.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#131517] px-4 py-1.5 text-xs font-bold text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>필터 초기화</span>
                  </button>
                )}
              </div>
            ) : viewStyle === "feed" ? (
              /* ============================================================
                 OPTION 2 PHOTO-FIRST MONTH-GROUPED JOURNAL FEED
              ============================================================ */
              <div className="space-y-7 pb-10">
                {monthGroups.map((group) => (
                  <div key={group.ym} className="space-y-4">
                    {/* Clean Month Divider (Option 2 Exact Look) */}
                    <div className="flex items-center justify-between border-b border-black/[0.07] pb-2">
                      <h2 className="text-[13.5px] font-bold tracking-[-0.015em] text-[#3c4149] tabular-nums">
                        {group.label}
                      </h2>
                      <span className="text-[11.5px] font-semibold text-[#8a9099] tabular-nums">
                        {group.items.length}개의 추억
                      </span>
                    </div>

                    {/* Large Photo-First Journal Cards */}
                    <div className="space-y-4">
                      {group.items.map((log) => {
                        const isActive = activeCardId === log.id;
                        const photoUrl = log.photos[0] || null;
                        const kindMeta = ENTRY_KIND_META[log.entry_kind];
                        const actMeta = ACTIVITY_META[log.activity_type];
                        const placeLabel = [log.region, log.city || log.place_name]
                          .filter(Boolean)
                          .join(" ");
                        const gradient =
                          THEME_GRADIENT[log.cover_theme] || THEME_GRADIENT.midnight;

                        return (
                          <div
                            key={log.id}
                            ref={(node) => {
                              if (node) cardRefs.current.set(log.id, node);
                              else cardRefs.current.delete(log.id);
                            }}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setFocusedLogId(log.id);
                              onSelectLog(log);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setFocusedLogId(log.id);
                                onSelectLog(log);
                              }
                            }}
                            onMouseEnter={() => setHoveredLogId(log.id)}
                            onMouseLeave={() => setHoveredLogId(null)}
                            className={`group overflow-hidden rounded-[16px] bg-white text-left transition cursor-pointer ${
                              isActive
                                ? "ring-[1.5px] ring-[#131517] shadow-[0_8px_24px_rgba(19,21,23,0.09)]"
                                : "ring-1 ring-black/[0.07] shadow-[0_1px_4px_rgba(19,21,23,0.03)] hover:ring-black/[0.2] hover:shadow-[0_6px_18px_rgba(19,21,23,0.06)]"
                            }`}
                          >
                            {/* Top Uncropped Photo Cover (Natural Aspect + Soft Ambient Backdrop) */}
                            {photoUrl ? (
                              <div className="relative flex max-h-[420px] min-h-[210px] w-full items-center justify-center overflow-hidden bg-[#eceef1]">
                                <img
                                  src={photoUrl}
                                  alt=""
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-2xl saturate-125"
                                />
                                <img
                                  src={photoUrl}
                                  alt={log.title}
                                  loading="lazy"
                                  className="relative z-[1] max-h-[420px] w-full object-contain transition duration-300 group-hover:scale-[1.015]"
                                />
                                {log.photos.length > 1 && (
                                  <span className="absolute right-2.5 bottom-2.5 z-[2] rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs tabular-nums">
                                    사진 {log.photos.length}장
                                  </span>
                                )}
                                {log.visibility === "private" && (
                                  <span className="absolute top-2.5 right-2.5 z-[2] inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-0.5 text-[10.5px] font-bold text-white backdrop-blur-xs">
                                    <Lock className="h-3 w-3" />
                                    나만 보기
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div
                                className={`relative flex aspect-[16/6.8] w-full flex-col justify-between bg-gradient-to-br ${gradient} p-4 text-white`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="rounded-full bg-white/16 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-xs">
                                    {kindMeta.label} · {actMeta.shortLabel}
                                  </span>
                                  {log.visibility === "private" && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[10.5px] font-bold">
                                      <Lock className="h-3 w-3" />
                                      나만 보기
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-end justify-between">
                                  <div className="text-[12px] font-semibold text-white/80">
                                    {log.place_name || placeLabel}
                                  </div>
                                  {log.distance_km && (
                                    <div className="text-[22px] font-extrabold tracking-tight tabular-nums">
                                      {log.distance_km} km
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Bottom Clean White Editorial Body */}
                            <div className="px-4 py-3.5 sm:px-5 sm:py-4">
                              {/* Date + Location */}
                              <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-[#7d828c] tabular-nums">
                                <span>{formatShortKoreanDate(log.activity_date)}</span>
                                {placeLabel && (
                                  <>
                                    <span>·</span>
                                    <span className="truncate">{placeLabel}</span>
                                  </>
                                )}
                                <span
                                  className={`ml-auto rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-bold ${kindMeta.badgeBg} ${kindMeta.badgeText}`}
                                >
                                  {kindMeta.label}
                                </span>
                              </div>

                              {/* Title */}
                              <h3 className="mt-1 text-[16.5px] font-bold leading-snug tracking-[-0.02em] text-[#131517]">
                                {log.title}
                              </h3>

                              {/* Crisp Metric Pills */}
                              {(log.distance_km || log.finish_time_text || log.pace_text || log.elevation_gain_m) && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                                  {log.distance_km != null && (
                                    <span className="rounded-[6px] bg-[#f2f4f7] px-2.5 py-0.5 text-[11.5px] font-bold text-[#131517]">
                                      {log.distance_km} km
                                    </span>
                                  )}
                                  {log.finish_time_text && (
                                    <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#f2f4f7] px-2.5 py-0.5 text-[11.5px] font-bold text-[#131517]">
                                      <Award className="h-3 w-3 text-[#4f46e5]" />
                                      {log.finish_time_text}
                                    </span>
                                  )}
                                  {!log.finish_time_text && log.pace_text && (
                                    <span className="rounded-[6px] bg-[#f2f4f7] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#5f6570]">
                                      {log.pace_text}
                                    </span>
                                  )}
                                  {log.elevation_gain_m != null && log.elevation_gain_m > 0 && (
                                    <span className="inline-flex items-center gap-0.5 rounded-[6px] bg-[#e4f5ec]/80 px-2.5 py-0.5 text-[11.5px] font-bold text-[#0d7a48]">
                                      <TrendingUp className="h-3 w-3" />
                                      D+{log.elevation_gain_m}m
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Clean 2-Line Memo */}
                              {log.memo && (
                                <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-[#5f6570]">
                                  {log.memo}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Hosted Sessions Trust Card (When viewing a session host's map) */}
                {isViewingOther && hostedEvents.length > 0 && (
                  <div className="rounded-[16px] border border-black/[0.07] bg-white p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#131517]">
                      <Users className="h-3.5 w-3.5 text-indigo-600" />
                      <span>
                        {profile?.display_name}님이 개설한 세션 ({hostedEvents.length})
                      </span>
                    </div>
                    {hostedEvents.slice(0, 3).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="flex w-full items-center justify-between rounded-[10px] bg-[#f7f8f9] px-3 py-2 text-left text-xs transition hover:bg-[#eceef1]"
                      >
                        <span className="truncate font-semibold text-[#131517]">{ev.title}</span>
                        <span className="ml-2 shrink-0 font-bold text-indigo-600">보기 →</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* ============================================================
                 OPTIONAL COMPACT CALENDAR VIEW
              ============================================================ */
              <div className="space-y-4 pb-10">
                <div className="rounded-[16px] border border-black/[0.07] bg-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      aria-label="이전 달"
                      className="rounded-[8px] p-1.5 text-[#5f6570] hover:bg-[#f2f4f7]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <div className="text-[14.5px] font-bold text-[#131517] tabular-nums">
                      {calYear}년 {calMonth + 1}월
                    </div>
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      aria-label="다음 달"
                      className="rounded-[8px] p-1.5 text-[#5f6570] hover:bg-[#f2f4f7]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#8a9099]">
                    {DAY_SHORT.map((d) => (
                      <div key={d} className="py-1">
                        {d}
                      </div>
                    ))}
                  </div>

                  <div className="mt-1 grid grid-cols-7 gap-1">
                    {calendarCells.map((cell, idx) => {
                      if (!cell.dateKey || !cell.day) {
                        return <div key={`empty-${idx}`} className="h-12" />;
                      }
                      const dayLogs = logsByDate.get(cell.dateKey) || [];
                      const isSel = selectedDateKey === cell.dateKey;
                      const thumb = dayLogs.find((l) => l.photos[0])?.photos[0];
                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          onClick={() => setSelectedDateKey(isSel ? null : cell.dateKey)}
                          className={`relative flex h-12 flex-col items-center justify-center overflow-hidden rounded-[10px] border text-xs transition ${
                            isSel
                              ? "border-[#131517] bg-[#131517] text-white"
                              : dayLogs.length > 0
                              ? "border-black/[0.1] bg-[#f7f8f9] font-bold text-[#131517] hover:border-black/25"
                              : "border-transparent text-[#8a9099] hover:bg-[#f7f8f9]"
                          }`}
                        >
                          {thumb && !isSel && (
                            <img
                              src={thumb}
                              alt=""
                              className="absolute inset-0 h-full w-full object-cover opacity-30"
                            />
                          )}
                          <span className="relative z-10 tabular-nums">{cell.day}</span>
                          {dayLogs.length > 0 && (
                            <span
                              className={`relative z-10 mt-0.5 h-1.5 w-1.5 rounded-full ${
                                isSel ? "bg-white" : "bg-[#4f46e5]"
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedDateKey && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-bold text-[#3c4149] tabular-nums">
                        {selectedDateKey} ({selectedDayLogs.length}개)
                      </span>
                      {isMe && (
                        <button
                          type="button"
                          onClick={() => onOpenCreateLog({ activity_date: selectedDateKey })}
                          className="inline-flex items-center gap-1 rounded-full bg-[#131517] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <Plus className="h-3 w-3" />
                          <span>이 날에 기록</span>
                        </button>
                      )}
                    </div>
                    {selectedDayLogs.length === 0 ? (
                      <div className="rounded-[12px] border border-black/[0.06] bg-white px-4 py-6 text-center text-xs text-[#8a9099]">
                        이 날짜에 등록된 기록이 없습니다.
                      </div>
                    ) : (
                      selectedDayLogs.map((log) => (
                        <button
                          key={log.id}
                          type="button"
                          onClick={() => {
                            setFocusedLogId(log.id);
                            onSelectLog(log);
                          }}
                          className="flex w-full items-center gap-3 rounded-[14px] border border-black/[0.07] bg-white p-3 text-left transition hover:border-black/20"
                        >
                          {log.photos[0] ? (
                            <img
                              src={log.photos[0]}
                              alt={log.title}
                              className="h-14 w-20 shrink-0 rounded-[10px] object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-[10px] bg-[#f2f4f7] text-[#6b707a]">
                              <Camera className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[14px] font-bold text-[#131517]">
                              {log.title}
                            </div>
                            <div className="mt-0.5 truncate text-[12px] text-[#7d828c]">
                              {log.region} {log.place_name}
                              {log.distance_km ? ` · ${log.distance_km}km` : ""}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
