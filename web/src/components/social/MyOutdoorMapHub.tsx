import React, { useMemo, useState } from "react";
import {
  Award,
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  List,
  Lock,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Medal,
  Mountain,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  TrendingUp,
  User,
  Users,
  X,
} from "lucide-react";
import {
  ACTIVITY_META,
  type ActivityType,
  type CommunityEvent,
  type UserProfile,
} from "../../types/community";
import {
  ENTRY_KIND_META,
  type LogPresetInput,
  type OutdoorLog,
} from "../../types/social";
import { HIKING_TRAILS } from "../../data/hikingTrails";
import { EventPoster } from "../community/EventPoster";
import { FootprintMap } from "./FootprintMap";

interface MyOutdoorMapHubProps {
  clockLabel: string;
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

type KindTab = "all" | "race" | "mountain" | "daily";
type ViewStyle = "timeline" | "calendar";

const WEEKDAYS = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
const DAY_SHORT = ["일", "월", "화", "수", "목", "금", "토"];

function formatDateHeading(isoDate: string): { primary: string; secondary: string } {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00+09:00`);
  if (Number.isNaN(d.getTime())) return { primary: isoDate, secondary: "" };
  const weekday = WEEKDAYS[d.getDay()];
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const yearPrefix = d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}년 ` : "";
  return { primary: `${yearPrefix}${m}월 ${day}일`, secondary: weekday };
}

export const MyOutdoorMapHub: React.FC<MyOutdoorMapHubProps> = ({
  clockLabel,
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
  const [activityFilter, setActivityFilter] = useState<"all" | ActivityType>("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [viewStyle, setViewStyle] = useState<ViewStyle>("timeline");
  const [fullMapOpen, setFullMapOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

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

  // Base filter before kindTab -> accurate tab counts (same pattern as LumaTimeline)
  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ownerLogs.filter((l) => {
      if (activityFilter !== "all" && l.activity_type !== activityFilter) return false;
      if (yearFilter !== "all" && !l.activity_date.startsWith(yearFilter)) return false;
      if (q) {
        const hay = `${l.title} ${l.memo} ${l.region} ${l.city} ${l.place_name} ${
          l.linked_race_name || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ownerLogs, activityFilter, yearFilter, query]);

  const tabCounts = useMemo(() => {
    let race = 0;
    let mountain = 0;
    let daily = 0;
    for (const l of baseFiltered) {
      if (l.entry_kind === "race") race++;
      else if (l.entry_kind === "mountain" || l.linked_trail_id) mountain++;
      else daily++;
    }
    return {
      all: baseFiltered.length,
      race,
      mountain,
      daily,
    };
  }, [baseFiltered]);

  const filteredLogs = useMemo(() => {
    return baseFiltered.filter((l) => {
      if (kindTab === "race") return l.entry_kind === "race";
      if (kindTab === "mountain") return l.entry_kind === "mountain" || Boolean(l.linked_trail_id);
      if (kindTab === "daily") return l.entry_kind === "daily" || l.entry_kind === "session";
      return true;
    });
  }, [baseFiltered, kindTab]);

  // Overall lifetime stats for sidebar 4-metric strip
  const summaryStats = useMemo(() => {
    let totalKm = 0;
    let totalGain = 0;
    let raceCount = 0;
    const kfsSet = new Set<string>();
    for (const l of ownerLogs) {
      if (l.distance_km) totalKm += Number(l.distance_km);
      if (l.elevation_gain_m) totalGain += Number(l.elevation_gain_m);
      if (l.entry_kind === "race") raceCount++;
      if (l.linked_trail_id) {
        const tr = HIKING_TRAILS.find((t) => t.id === l.linked_trail_id);
        if (tr?.kfs_number) kfsSet.add(tr.id);
      }
    }
    return {
      totalLogs: ownerLogs.length,
      totalKm: Math.round(totalKm * 10) / 10,
      totalGain: Math.round(totalGain),
      raceCount,
      kfsCount: kfsSet.size,
      kfsIds: Array.from(kfsSet),
    };
  }, [ownerLogs]);

  // Timeline groups by date (same pattern as LumaTimeline)
  const dateGroups = useMemo(() => {
    const groups: Array<{
      key: string;
      primary: string;
      secondary: string;
      items: OutdoorLog[];
    }> = [];
    const byKey = new Map<string, (typeof groups)[number]>();
    for (const l of filteredLogs) {
      const key = l.activity_date.slice(0, 10);
      let g = byKey.get(key);
      if (!g) {
        g = { key, ...formatDateHeading(key), items: [] };
        byKey.set(key, g);
        groups.push(g);
      }
      g.items.push(l);
    }
    return groups;
  }, [filteredLogs]);

  // Calendar view helpers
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

  const hasActiveFilters =
    kindTab !== "all" ||
    activityFilter !== "all" ||
    yearFilter !== "all" ||
    query.trim() !== "";

  const resetFilters = () => {
    setKindTab("all");
    setActivityFilter("all");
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

  const shiftMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
    setSelectedDateKey(null);
  };

  return (
    <div className="w-full">
      {/* =====================================================================
          1. HERO (Directly absorbs Road Races Luma Steel-Blue Hero UI)
      ===================================================================== */}
      <section className="luma-hero-bg relative overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 460"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="myMapFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6c87a6" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#4f6c8c" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="myMapMid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4c6b82" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#2e4a5e" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id="myMapNear" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#27474e" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#162d36" stopOpacity="0.98" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.2">
            <path d="M720 460 Q 910 220, 1100 250 T 1460 120" />
            <path d="M770 460 Q 950 255, 1140 280 T 1460 165" />
            <path d="M820 460 Q 990 290, 1180 310 T 1460 210" />
          </g>
          <path
            d="M520 460 L690 270 L795 310 L935 168 L1045 232 L1175 112 L1315 215 L1440 155 L1440 460 Z"
            fill="url(#myMapFar)"
          />
          <path
            d="M620 460 L785 298 L890 335 L1035 198 L1155 268 L1285 170 L1440 245 L1440 460 Z"
            fill="url(#myMapMid)"
          />
          <path
            d="M740 460 L895 340 L1020 368 L1165 256 L1290 318 L1440 242 L1440 460 Z"
            fill="url(#myMapNear)"
          />
          <path
            d="M895 458 C 940 398, 995 372, 1052 332 C 1108 294, 1138 272, 1175 248 C 1222 218, 1270 194, 1320 178"
            fill="none"
            stroke="#dbeafe"
            strokeWidth="2.4"
            strokeDasharray="6 6"
            strokeLinecap="round"
            opacity="0.72"
          />
          <circle cx="1175" cy="248" r="5" fill="#ffffff" />
          <circle cx="1175" cy="248" r="12" fill="#ffffff" fillOpacity="0.22" />
        </svg>
        <div className="luma-hero-mask pointer-events-none absolute inset-0" />

        <div className="relative z-10 mx-auto max-w-[1040px] px-5 pt-10 pb-14 sm:pt-12 sm:pb-16">
          <div className="max-w-[560px]">
            <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-xs ring-1 ring-white/25">
              <Compass className="h-5 w-5" />
            </div>

            <p className="text-[18px] font-medium tracking-[-0.02em] text-white/78">
              {isViewingOther
                ? "아웃도어 발자취 · 완주 대회 · 100대 명산"
                : "날짜별로 저장하는 러닝 · 완주 대회 · 100대 명산"}
            </p>
            <h1 className="mt-0.5 text-[36px] font-bold leading-[1.12] tracking-[-0.03em] text-white sm:text-[44px]">
              {isViewingOther
                ? `${profile?.display_name || "러너"}의 아웃도어 지도`
                : "나의 아웃도어 지도"}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-white/85 tabular-nums">
              <Clock className="h-4 w-4 text-white/75" />
              <span>{clockLabel}</span>
              <span className="text-white/40">·</span>
              <span>
                기록 {summaryStats.totalLogs}개 · 완주 대회 {summaryStats.raceCount}회 · 100대 명산{" "}
                {summaryStats.kfsCount}/100 · 누적 {summaryStats.totalKm.toLocaleString()}km
              </span>
            </div>

            {/* Road-Race-Style Inline Search + Primary Action */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {profile ? (
                <>
                  <div className="relative flex-1 min-w-[200px] max-w-[290px]">
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="대회명, 산 이름, 장소 검색"
                      className="w-full rounded-[10px] bg-white/22 px-3.5 py-2.5 text-[13.5px] font-medium text-white placeholder:text-white/70 backdrop-blur-xs ring-1 ring-white/15 transition focus:bg-white/28 focus:ring-white/40 focus:outline-none"
                    />
                  </div>
                  {isMe ? (
                    <button
                      type="button"
                      onClick={() => onOpenCreateLog()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-[#131517] shadow-sm transition hover:bg-neutral-100 active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                      <span>기록 남기기</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setFullMapOpen(true)}
                      className="rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-[#131517] shadow-sm transition hover:bg-neutral-100 active:scale-95"
                    >
                      족적 지도 크게 보기
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-[#131517] shadow-sm transition hover:bg-neutral-100 active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                  <span>로그인하고 첫 기록 남기기</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. 2-COLUMN EDITORIAL BODY (Directly Absorbs Road Races Layout)
      ===================================================================== */}
      <main className="mx-auto max-w-[1040px] px-5 py-9 sm:py-11">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
          {/* LEFT MAIN COLUMN: Timeline / Calendar (Road Races LumaTimeline Style) */}
          <div className="min-w-0 flex-1">
            {/* Section Heading + View Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex items-baseline gap-2">
                <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#131517]">
                  아웃도어 기록
                </h2>
                <span className="text-xs font-semibold tabular-nums text-[#8a9099]">
                  {filteredLogs.length}개
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Timeline | Calendar Switcher */}
                <div className="inline-flex items-center rounded-[9px] bg-[#eceef1] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewStyle("timeline")}
                    className={`inline-flex h-7 items-center gap-1 rounded-[7px] px-2.5 text-xs font-bold transition ${
                      viewStyle === "timeline"
                        ? "bg-white text-[#131517] shadow-xs"
                        : "text-[#5f6570] hover:text-[#131517]"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    <span>타임라인</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewStyle("calendar")}
                    className={`inline-flex h-7 items-center gap-1 rounded-[7px] px-2.5 text-xs font-bold transition ${
                      viewStyle === "calendar"
                        ? "bg-white text-[#131517] shadow-xs"
                        : "text-[#5f6570] hover:text-[#131517]"
                    }`}
                  >
                    <CalendarIcon className="h-3.5 w-3.5" />
                    <span>달력</span>
                  </button>
                </div>

                {isMe && (
                  <button
                    type="button"
                    onClick={() => onOpenCreateLog()}
                    className="inline-flex h-8 items-center gap-1 rounded-[9px] bg-[#131517] px-3 text-xs font-bold text-white transition hover:bg-black"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>기록 추가</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setFullMapOpen(true)}
                  title="족적 지도 크게 보기"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#eceef1] text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
                >
                  <MapIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Primary Underline Tabs (Matches Road Races Tabs) */}
            <div className="mb-3 flex items-center gap-1 overflow-x-auto border-b border-black/[0.07] no-scrollbar">
              {(
                [
                  { id: "all" as const, label: "전체", count: tabCounts.all, Icon: null },
                  { id: "race" as const, label: "완주 대회", count: tabCounts.race, Icon: Medal },
                  {
                    id: "mountain" as const,
                    label: "100대 명산",
                    count: tabCounts.mountain,
                    Icon: Mountain,
                  },
                  {
                    id: "daily" as const,
                    label: "러닝 · 일상",
                    count: tabCounts.daily,
                    Icon: null,
                  },
                ] as const
              ).map((tab) => {
                const active = kindTab === tab.id;
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setKindTab(tab.id)}
                    className={`relative inline-flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] font-bold transition ${
                      active ? "text-[#131517]" : "text-[#7d828c] hover:text-[#131517]"
                    }`}
                  >
                    {Icon && (
                      <Icon
                        className={`h-3.5 w-3.5 ${
                          tab.id === "race"
                            ? active
                              ? "text-[#1d63dc]"
                              : "text-[#8a9099]"
                            : active
                            ? "text-amber-600"
                            : "text-[#8a9099]"
                        }`}
                      />
                    )}
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                        active ? "bg-[#131517] text-white" : "bg-[#eceef1] text-[#6b707a]"
                      }`}
                    >
                      {tab.count}
                    </span>
                    {active && (
                      <span className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[#131517]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Single-Row Clean Filter Controls (Matches Road Races Filter Row) */}
            <div className="mb-4 flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center rounded-[10px] border border-black/[0.07] bg-white p-0.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                {(
                  [
                    { id: "all" as const, label: "전체 종목" },
                    { id: "running" as const, label: "러닝" },
                    { id: "trail" as const, label: "트레일" },
                    { id: "hiking" as const, label: "하이킹" },
                    { id: "trekking" as const, label: "트래킹" },
                  ] as const
                ).map((item) => {
                  const active = activityFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActivityFilter(item.id)}
                      className={`rounded-[8px] px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "bg-[#131517] text-white"
                          : "text-[#5f6570] hover:text-[#131517]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {availableYears.length > 0 && (
                <div className="relative">
                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    aria-label="연도 선택"
                    className={`appearance-none rounded-[10px] border py-1.5 pr-6.5 pl-2.5 text-xs font-semibold transition focus:outline-none cursor-pointer ${
                      yearFilter !== "all"
                        ? "border-[#131517] bg-[#131517] text-white"
                        : "border-black/[0.07] bg-white text-[#3c4149] hover:border-black/15"
                    }`}
                  >
                    <option value="all" className="bg-white text-[#131517]">
                      연도 전체
                    </option>
                    {availableYears.map((y) => (
                      <option key={y} value={y} className="bg-white text-[#131517]">
                        {y}년
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className={`pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 ${
                      yearFilter !== "all" ? "text-white/80" : "text-[#8a9099]"
                    }`}
                  />
                </div>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ml-auto inline-flex items-center gap-1 rounded-[9px] px-2 py-1 text-xs font-semibold text-[#d93025] hover:bg-[#fdecec]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>초기화</span>
                </button>
              )}
            </div>

            {/* Not Logged In Empty State */}
            {!profile ? (
              <div className="rounded-[16px] border border-black/[0.07] bg-white px-6 py-16 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#f2f4f7] text-[#131517]">
                  <Compass className="h-6 w-6" />
                </div>
                <p className="text-[16px] font-bold text-[#131517]">
                  나만의 아웃도어 지도를 시작해 보세요
                </p>
                <p className="mx-auto mt-1.5 max-w-[360px] text-xs leading-relaxed text-[#7d828c]">
                  로그인하면 날짜별 러닝·등산 추억, 과거 완주한 마라톤·트레일 대회, 산림청 100대
                  명산 기록을 사진과 지도로 한곳에 저장할 수 있습니다.
                </p>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#131517] px-5 py-2.5 text-xs font-bold text-white hover:bg-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>로그인하고 시작하기</span>
                </button>
              </div>
            ) : viewStyle === "calendar" ? (
              /* MONTHLY PHOTO CALENDAR VIEW */
              <div className="space-y-4">
                <div className="rounded-[16px] border border-black/[0.07] bg-white p-4 sm:p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-[17px] font-bold text-[#131517] tabular-nums">
                      {calYear}년 {calMonth + 1}월
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => shiftMonth(-1)}
                        className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#f2f4f7] text-[#3c4149] hover:bg-[#e2e5ea]"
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
                        className="rounded-[8px] bg-[#f2f4f7] px-2.5 py-1.5 text-xs font-bold text-[#3c4149] hover:bg-[#e2e5ea]"
                      >
                        오늘
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#f2f4f7] text-[#3c4149] hover:bg-[#e2e5ea]"
                        aria-label="다음 달"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-bold text-[#8a9099]">
                    {DAY_SHORT.map((d, i) => (
                      <div
                        key={d}
                        className={i === 0 ? "text-rose-500" : i === 6 ? "text-[#1d63dc]" : ""}
                      >
                        {d}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {calendarCells.map((cell, idx) => {
                      if (!cell.dateKey || !cell.day) {
                        return <div key={`empty-${idx}`} className="aspect-square" />;
                      }
                      const dayLogs = logsByDate.get(cell.dateKey) || [];
                      const first = dayLogs[0];
                      const hasPhoto = Boolean(first?.photos?.[0]);
                      const isSelected = selectedDateKey === cell.dateKey;
                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          onClick={() => setSelectedDateKey(cell.dateKey)}
                          className={`group relative flex aspect-square flex-col items-start justify-between overflow-hidden rounded-[10px] border p-1.5 text-left transition ${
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
                                src={first.photos[0]}
                                alt=""
                                className="absolute inset-0 h-full w-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/55" />
                            </>
                          ) : first ? (
                            <div
                              className="absolute inset-0 opacity-15"
                              style={{
                                backgroundColor: ENTRY_KIND_META[first.entry_kind].pinColor,
                              }}
                            />
                          ) : null}

                          <span
                            className={`relative z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                              hasPhoto ? "bg-black/45 text-white" : "text-[#3c4149]"
                            }`}
                          >
                            {cell.day}
                          </span>

                          {dayLogs.length > 0 && (
                            <span
                              className={`relative z-10 max-w-full truncate rounded px-1 py-0.2 text-[9px] font-extrabold tabular-nums ${
                                hasPhoto ? "bg-black/55 text-white" : "bg-white/90 text-[#131517]"
                              }`}
                            >
                              {first.entry_kind === "race"
                                ? "🏅"
                                : first.distance_km
                                ? `${first.distance_km}K`
                                : ACTIVITY_META[first.activity_type].shortLabel}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Date Records */}
                {selectedDateKey && (
                  <div className="rounded-[14px] border border-black/[0.07] bg-white p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#131517] tabular-nums">
                        {selectedDateKey.replaceAll("-", ".")}의 기록 ({selectedDayLogs.length})
                      </span>
                      {isMe && (
                        <button
                          type="button"
                          onClick={() => onOpenCreateLog({ activity_date: selectedDateKey })}
                          className="inline-flex items-center gap-1 rounded-full bg-[#131517] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <Plus className="h-3 w-3" />
                          <span>이 날짜에 추가</span>
                        </button>
                      )}
                    </div>
                    {selectedDayLogs.length === 0 ? (
                      <p className="py-3 text-center text-xs text-[#8a9099]">
                        이 날짜에 저장된 기록이 없습니다.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {selectedDayLogs.map((log) => (
                          <button
                            key={log.id}
                            type="button"
                            onClick={() => onSelectLog(log)}
                            className="flex w-full items-center gap-3 rounded-[11px] border border-black/[0.06] bg-[#fafbfc] p-2.5 text-left hover:border-black/20 hover:bg-white"
                          >
                            <EventPoster
                              activityType={log.activity_type}
                              coverTheme={log.cover_theme}
                              coverImageUrl={log.photos[0] || null}
                              footerLabel={log.activity_date.slice(5)}
                              distanceKm={log.distance_km}
                              region={log.region}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13.5px] font-bold text-[#131517]">
                                {log.title}
                              </div>
                              <div className="mt-0.5 truncate text-xs text-[#6b707a] tabular-nums">
                                {log.distance_km ? `${log.distance_km}km` : log.place_name}
                                {log.finish_time_text ? ` · ${log.finish_time_text}` : ""}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : dateGroups.length === 0 ? (
              /* EMPTY TIMELINE STATE */
              <div className="rounded-[14px] border border-black/[0.07] bg-white px-6 py-16 text-center">
                <p className="text-sm font-bold text-[#131517]">
                  {hasActiveFilters
                    ? "조건에 맞는 아웃도어 기록이 없습니다."
                    : isViewingOther
                    ? "아직 공개된 아웃도어 기록이 없습니다."
                    : "아직 저장된 아웃도어 기록이 없습니다."}
                </p>
                <p className="mt-1 text-xs text-[#7d828c]">
                  {hasActiveFilters
                    ? "필터를 초기화하거나 다른 탭을 선택해 보세요."
                    : "오늘의 러닝, 과거 완주한 마라톤·트레일 대회, 100대 명산 기록을 남겨보세요."}
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-4 rounded-[10px] bg-[#24272c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#131517]"
                  >
                    필터 초기화
                  </button>
                ) : (
                  isMe && (
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCreateLog({ entry_kind: "race" })}
                        className="inline-flex items-center gap-1 rounded-[10px] bg-[#e8f1fd] px-3.5 py-2 text-xs font-bold text-[#1d63dc] hover:bg-[#d7e6fc]"
                      >
                        <Medal className="h-3.5 w-3.5" />
                        <span>과거 대회 기록하기</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenCreateLog()}
                        className="inline-flex items-center gap-1 rounded-[10px] bg-[#131517] px-3.5 py-2 text-xs font-bold text-white hover:bg-black"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>첫 기록 남기기</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            ) : (
              /* LUMA VERTICAL DASHED TIMELINE (Identical Feel to Road Races LumaTimeline) */
              <div className="relative pl-5">
                <div className="pointer-events-none absolute top-2 bottom-4 left-[4.5px] border-l border-dashed border-[#d4d8df]" />
                <div className="space-y-6">
                  {dateGroups.map((group) => (
                    <div key={group.key} className="relative">
                      <div className="mb-2.5 flex items-center gap-2">
                        <span className="absolute top-[6px] -left-[20px] h-[10px] w-[10px] rounded-full border-2 border-[#f7f8f9] bg-[#131517]" />
                        <span className="text-[14px] font-bold tabular-nums text-[#131517]">
                          {group.primary}
                        </span>
                        <span className="text-[13.5px] font-medium text-[#8a9099]">
                          {group.secondary}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {group.items.map((log) => {
                          const kindMeta = ENTRY_KIND_META[log.entry_kind];
                          const actMeta = ACTIVITY_META[log.activity_type];
                          return (
                            <div
                              key={log.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => onSelectLog(log)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  onSelectLog(log);
                                }
                              }}
                              className="group relative flex items-start justify-between gap-4 rounded-[14px] border border-black/[0.07] bg-white p-4 text-left shadow-[0_1px_2px_rgba(19,21,23,0.03)] transition hover:border-black/[0.18] hover:shadow-[0_4px_14px_rgba(19,21,23,0.06)] cursor-pointer"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold">
                                  <span
                                    className={`rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-bold ${kindMeta.badgeBg} ${kindMeta.badgeText}`}
                                  >
                                    {kindMeta.label}
                                  </span>
                                  <span className="text-[#8a9099]">{actMeta.label}</span>
                                  {log.visibility === "private" && (
                                    <span className="inline-flex items-center gap-0.5 text-[#8a9099]">
                                      <Lock className="h-3 w-3" /> 나만 보기
                                    </span>
                                  )}
                                </div>

                                <h3 className="text-[16px] font-bold leading-snug tracking-[-0.015em] text-[#131517] group-hover:text-black sm:text-[17px]">
                                  {log.title}
                                </h3>

                                {log.linked_race_name && (
                                  <div className="flex items-center gap-1 text-[12.5px] font-semibold text-[#1d63dc]">
                                    <Medal className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">{log.linked_race_name}</span>
                                  </div>
                                )}

                                {(log.region || log.place_name) && (
                                  <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6b707a]">
                                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9aa0a8]" />
                                    <span className="truncate">
                                      {[log.region, log.city, log.place_name]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    </span>
                                  </div>
                                )}

                                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 tabular-nums">
                                  {log.distance_km != null && (
                                    <span className="rounded-[6px] bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-bold text-[#3c4149]">
                                      {log.distance_km} km
                                    </span>
                                  )}
                                  {log.finish_time_text && (
                                    <span className="rounded-[6px] bg-[#e8f1fd] px-2 py-0.5 text-[11px] font-bold text-[#1d63dc]">
                                      {log.finish_time_text}
                                    </span>
                                  )}
                                  {log.elevation_gain_m != null && log.elevation_gain_m > 0 && (
                                    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#0d7a48]">
                                      <TrendingUp className="h-3 w-3" />
                                      D+{log.elevation_gain_m.toLocaleString()}m
                                    </span>
                                  )}
                                  {log.pace_text && (
                                    <span className="rounded-[6px] bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-semibold text-[#5f6570]">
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
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT STICKY SIDEBAR (Directly Absorbs Road Races Right Sidebar!) */}
          <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-6 lg:w-[320px]">
            <div>
              {/* Avatar / Profile Icon + Title + Bio (Matches Road Races Sidebar Header) */}
              <div className="mb-3 flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[#7e9ab8] text-white shadow-xs">
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={profile.display_name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                </div>

                {profile && (
                  <div className="flex items-center gap-1.5">
                    {isMe && (
                      <button
                        type="button"
                        onClick={onOpenEditProfile}
                        className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-2.5 py-1 text-[11px] font-bold text-[#3c4149] hover:bg-[#e2e5ea]"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>편집</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleShareProfile}
                      className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-2.5 py-1 text-[11px] font-bold text-[#3c4149] hover:bg-[#e2e5ea]"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="h-3 w-3 text-[#0d7a48]" />
                          <span>복사됨</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="h-3 w-3" />
                          <span>공유</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[#131517]">
                  {profile ? profile.display_name : "나의 아웃도어 지도"}
                </h3>
                {hostedEvents.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e4f5ec] px-2 py-0.5 text-[10px] font-bold text-[#0d7a48]">
                    <Award className="h-2.5 w-2.5" />
                    호스트 {hostedEvents.length}회
                  </span>
                )}
              </div>

              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6b707a]">
                {profile?.bio ||
                  "러닝·트레일·하이킹 추억과 과거 완주한 마라톤·트레일 대회를 날짜와 지도로 차곡차곡 기록하세요."}
              </p>

              {(profile?.preferred_pace || profile?.pr_summary) && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  {profile.preferred_pace && (
                    <span className="rounded bg-[#eceef1] px-2 py-0.5 text-[#3c4149]">
                      {profile.preferred_pace}
                    </span>
                  )}
                  {profile.pr_summary && (
                    <span className="rounded bg-[#e8f1fd] px-2 py-0.5 text-[#1d63dc]">
                      {profile.pr_summary}
                    </span>
                  )}
                </div>
              )}

              {/* Clickable 4-Metric Strip (Matches Road Races 4-Metric Strip!) */}
              <div className="mt-4 grid grid-cols-4 gap-1 rounded-[12px] border border-black/[0.06] bg-white p-1.5 text-center tabular-nums">
                {(
                  [
                    {
                      id: "all" as const,
                      label: "전체 기록",
                      count: summaryStats.totalLogs,
                      color: "text-[#131517]",
                    },
                    {
                      id: "race" as const,
                      label: "완주 대회",
                      count: summaryStats.raceCount,
                      color: "text-[#1d63dc]",
                    },
                    {
                      id: "mountain" as const,
                      label: "100대 명산",
                      count: summaryStats.kfsCount,
                      color: "text-amber-700",
                    },
                    {
                      id: "daily" as const,
                      label: "누적 km",
                      count: Math.round(summaryStats.totalKm),
                      color: "text-[#0d7a48]",
                    },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => setKindTab(m.id)}
                    className={`rounded-[9px] px-1 py-1.5 transition ${
                      kindTab === m.id
                        ? "bg-[#f2f4f7] ring-1 ring-black/[0.12]"
                        : "hover:bg-[#f7f8f9]"
                    }`}
                  >
                    <div className={`text-[15px] font-bold ${m.color}`}>{m.count}</div>
                    <div className="text-[10px] font-semibold text-[#7d828c]">{m.label}</div>
                  </button>
                ))}
              </div>

              {/* Full-Width Dark CTA Button (Matches Road Races Sidebar CTA!) */}
              {isMe ? (
                <button
                  type="button"
                  onClick={() => onOpenCreateLog()}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#24272c] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-[#131517]"
                >
                  <Plus className="h-4 w-4" />
                  <span>새 아웃도어 기록 남기기</span>
                </button>
              ) : isViewingOther && onBackToMyMap ? (
                <button
                  type="button"
                  onClick={onBackToMyMap}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#24272c] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-[#131517]"
                >
                  <Compass className="h-4 w-4" />
                  <span>나의 아웃도어 지도로 돌아가기</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#24272c] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-[#131517]"
                >
                  <Plus className="h-4 w-4" />
                  <span>로그인하고 시작하기</span>
                </button>
              )}
            </div>

            {/* Live Interactive Footprint Map Card (Exact Road Races Map Position!) */}
            <div className="relative overflow-hidden rounded-[14px] border border-black/[0.08] bg-white shadow-[0_1px_4px_rgba(19,21,23,0.04)]">
              <FootprintMap
                logs={filteredLogs}
                onSelectLog={onSelectLog}
                className="h-[300px] w-full rounded-none border-0"
              />
              <button
                type="button"
                onClick={() => setFullMapOpen(true)}
                className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-[8px] border border-black/10 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#131517] shadow-sm backdrop-blur-xs hover:bg-white"
              >
                <Maximize2 className="h-3 w-3" />
                <span>크게 보기</span>
              </button>
            </div>

            {/* Compact 100대 명산 Stamp Progress & Hosted Sessions (Trust Indicator) */}
            {profile && (
              <div className="rounded-[14px] border border-black/[0.07] bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#131517]">
                  <span className="inline-flex items-center gap-1">
                    <Mountain className="h-3.5 w-3.5 text-amber-600" />
                    100대 명산 완등
                  </span>
                  <span className="tabular-nums text-amber-700">{summaryStats.kfsCount} / 100</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eceef1]">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all"
                    style={{ width: `${Math.min(100, summaryStats.kfsCount)}%` }}
                  />
                </div>
                {hostedEvents.length > 0 && (
                  <div className="border-t border-black/[0.05] pt-2.5 space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-[#5f6570]">
                      <Users className="h-3 w-3" />
                      <span>운영한 세션 ({hostedEvents.length})</span>
                    </div>
                    {hostedEvents.slice(0, 2).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onSelectEvent(ev)}
                        className="flex w-full items-center justify-between rounded-[8px] bg-[#f7f8f9] px-2.5 py-1.5 text-left text-[11.5px] transition hover:bg-[#eceef1]"
                      >
                        <span className="truncate font-semibold text-[#131517]">{ev.title}</span>
                        <span className="ml-2 shrink-0 font-bold text-[#0d7a48]">보기 →</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* FULLSCREEN FOOTPRINT MAP MODAL */}
      {fullMapOpen && (
        <div className="fixed inset-0 z-[780] flex flex-col bg-[#f7f8f9]">
          <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-black/[0.08] bg-white px-4">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#1d63dc]" />
              <span className="text-sm font-bold text-[#131517]">
                {isViewingOther
                  ? `${profile?.display_name}의 아웃도어 지도`
                  : "나의 아웃도어 지도"}{" "}
                ({filteredLogs.length}개 기록)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFullMapOpen(false)}
              className="inline-flex items-center gap-1 rounded-[8px] bg-[#eceef1] px-3 py-1.5 text-xs font-bold text-[#131517] hover:bg-[#e2e5ea]"
            >
              <X className="h-3.5 w-3.5" />
              <span>닫기</span>
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <FootprintMap
              logs={filteredLogs}
              onSelectLog={(l) => {
                setFullMapOpen(false);
                onSelectLog(l);
              }}
              className="h-full w-full rounded-none border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
};
