import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Clock,
  Compass,
  Heart,
  Landmark,
  Map as MapIcon,
  MapPin,
  Mountain,
  Plus,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  Trees,
  TrendingUp,
  Waves,
  X,
} from "lucide-react";
import type { CommunityEvent } from "../../types/community";
import type { LogPresetInput, OutdoorLog } from "../../types/social";
import {
  DIFFICULTY_META,
  HIKING_TRAILS,
  KFS_100_COUNT,
  TRAVERSE_COUNT,
  TREKKING_COUNT,
  buildHikingCourseData,
  type HikingDifficulty,
  type HikingTrail,
} from "../../data/hikingTrails";
import { REGION_GROUPS } from "../../utils/raceUtils";
import type { SessionTemplatePreset } from "../DashboardHome";
import { EventPoster } from "../community/EventPoster";
import { HikingMap } from "./HikingMap";
import { HikingDetail } from "./HikingDetail";

export type HikingHubMode = "hiking" | "trekking";

interface HikingHubProps {
  mode: HikingHubMode;
  clockLabel: string;
  hikingSessions: CommunityEvent[];
  outdoorLogs?: OutdoorLog[];
  onOpenCreateSession: (template?: SessionTemplatePreset) => void;
  onSelectSession: (ev: CommunityEvent) => void;
  onSelectLog?: (log: OutdoorLog) => void;
  onOpenCreateLog?: (preset: LogPresetInput) => void;
}

type HikingTab =
  | "all"
  | "mountain"
  | "traverse"
  | "forest"
  | "coastal"
  | "heritage"
  | "beginner"
  | "bookmarks";
type DurationBucket = "all" | "short" | "medium" | "long";
type HikingSort =
  | "featured"
  | "kfs_alpha"
  | "max_ele_desc"
  | "distance_asc"
  | "elevation_asc"
  | "elevation_desc";

function getTrekkingTheme(trail: HikingTrail): "forest" | "coastal" | "heritage" {
  const hay = `${trail.id} ${trail.name} ${trail.badges.join(" ")}`;
  if (
    /서울둘레길|한양도성|남한산성|화성성곽|강화 나들길|안산 자락길|북한산 둘레길|경주 남산|문경새재|안동 하회|평화누리길|물소리길|봄내길|이응다리|무돌길|앞산 자락길/.test(
      hay
    )
  ) {
    return "heritage";
  }
  if (
    /올레|해파랑|남파랑|서해랑|바다|해안|블루로드|호미반도|갈맷길|영도|비렁길|슬로길|사량도|우도|추자도|울릉도|무의도|고군산|대왕암|바래길|마실길|노을길|와온|섬길|섬 일주|해상|태안/.test(
      hay
    )
  ) {
    return "coastal";
  }
  return "forest";
}

const BOOKMARK_KEY = "kr-run-map:hiking-bookmarks:v1";

const PROVINCE_OPTIONS = [
  { value: "경기", label: "경기도" },
  { value: "강원", label: "강원도" },
  { value: "충북", label: "충청북도" },
  { value: "충남", label: "충청남도" },
  { value: "전북", label: "전북" },
  { value: "전남", label: "전라남도" },
  { value: "경북", label: "경상북도" },
  { value: "경남", label: "경상남도" },
  { value: "제주", label: "제주도" },
];

const METRO_OPTIONS = [
  { value: "서울", label: "서울" },
  { value: "인천", label: "인천" },
  { value: "대전", label: "대전" },
  { value: "세종", label: "세종" },
  { value: "대구", label: "대구" },
  { value: "부산", label: "부산" },
  { value: "울산", label: "울산" },
  { value: "광주", label: "광주" },
];

function loadBookmarks(): Set<string> {
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export const HikingHub: React.FC<HikingHubProps> = ({
  mode,
  clockLabel,
  hikingSessions,
  outdoorLogs = [],
  onOpenCreateSession,
  onSelectSession,
  onSelectLog,
  onOpenCreateLog,
}) => {
  const isTrekkingMode = mode === "trekking";
  const [activeTab, setActiveTab] = useState<HikingTab>("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | HikingDifficulty>("all");
  const [durationFilter, setDurationFilter] = useState<DurationBucket>("all");
  const [sortBy, setSortBy] = useState<HikingSort>("featured");
  const [query, setQuery] = useState("");

  const [selectedTrailId, setSelectedTrailId] = useState<string | null>(null);
  const [hoveredTrailId, setHoveredTrailId] = useState<string | null>(null);
  const [hoverCoursePoint, setHoverCoursePoint] = useState<{
    lat: number;
    lng: number;
    ele: number;
    km: number;
  } | null>(null);
  const [fullMapOpen, setFullMapOpen] = useState(false);

  const [bookmarks, setBookmarks] = useState<Set<string>>(() => loadBookmarks());

  // Deep-link ?trail=<id>
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("trail");
    if (param && HIKING_TRAILS.some((t) => t.id === param)) {
      setSelectedTrailId(param);
    }
  }, []);

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(BOOKMARK_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSelectTrail = (trail: HikingTrail) => {
    setSelectedTrailId(trail.id);
    setHoverCoursePoint(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("race");
    url.searchParams.delete("meetup");
    url.searchParams.set("trail", trail.id);
    window.history.replaceState({}, "", url.toString());
  };

  const handleCloseDetail = () => {
    setSelectedTrailId(null);
    setHoverCoursePoint(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("trail");
    window.history.replaceState({}, "", url.toString());
  };

  const sectionTrails = useMemo(
    () =>
      HIKING_TRAILS.filter((t) =>
        isTrekkingMode ? t.type === "trekking" : t.type === "mountain" || t.type === "traverse"
      ),
    [isTrekkingMode]
  );

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sectionTrails.filter((t) => {
      if (regionFilter !== "all") {
        if (regionFilter in REGION_GROUPS) {
          if (!REGION_GROUPS[regionFilter].regions.includes(t.region)) return false;
        } else if (t.region !== regionFilter) {
          return false;
        }
      }
      if (difficultyFilter !== "all" && t.difficulty !== difficultyFilter) return false;
      if (durationFilter === "short" && t.duration_hours > 3) return false;
      if (durationFilter === "medium" && (t.duration_hours <= 3 || t.duration_hours > 5)) {
        return false;
      }
      if (durationFilter === "long" && t.duration_hours <= 5) return false;
      if (q) {
        const hay = `${t.mountain_name} ${t.peak_name ?? ""} ${t.name} ${t.route_name} ${
          t.subtitle
        } ${t.region} ${t.city} ${t.trailhead} ${t.badges.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sectionTrails, regionFilter, difficultyFilter, durationFilter, query]);

  const tabCounts = useMemo(
    () => ({
      all: baseFiltered.length,
      mountain: baseFiltered.filter((t) => t.type === "mountain").length,
      traverse: baseFiltered.filter((t) => t.type === "traverse").length,
      forest: baseFiltered.filter((t) => t.type === "trekking" && getTrekkingTheme(t) === "forest").length,
      coastal: baseFiltered.filter((t) => t.type === "trekking" && getTrekkingTheme(t) === "coastal").length,
      heritage: baseFiltered.filter((t) => t.type === "trekking" && getTrekkingTheme(t) === "heritage").length,
      beginner: baseFiltered.filter((t) => t.difficulty === "beginner").length,
      bookmarks: baseFiltered.filter((t) => bookmarks.has(t.id)).length,
    }),
    [baseFiltered, bookmarks]
  );

  const filteredTrails = useMemo(() => {
    const list = baseFiltered.filter((t) => {
      if (activeTab === "mountain") return t.type === "mountain";
      if (activeTab === "traverse") return t.type === "traverse";
      if (activeTab === "forest") return getTrekkingTheme(t) === "forest";
      if (activeTab === "coastal") return getTrekkingTheme(t) === "coastal";
      if (activeTab === "heritage") return getTrekkingTheme(t) === "heritage";
      if (activeTab === "beginner") return t.difficulty === "beginner";
      if (activeTab === "bookmarks") return bookmarks.has(t.id);
      return true;
    });
    const sorted = [...list];
    if (sortBy === "kfs_alpha") {
      if (isTrekkingMode) {
        sorted.sort((a, b) => a.name.localeCompare(b.name, "ko"));
      } else {
        sorted.sort((a, b) => (a.kfs_number ?? 999) - (b.kfs_number ?? 999));
      }
    } else if (sortBy === "max_ele_desc") {
      sorted.sort((a, b) => b.max_elevation_m - a.max_elevation_m);
    } else if (sortBy === "distance_asc") {
      sorted.sort((a, b) => a.distance_km - b.distance_km);
    } else if (sortBy === "elevation_asc") {
      sorted.sort((a, b) => a.elevation_gain_m - b.elevation_gain_m);
    } else if (sortBy === "elevation_desc") {
      sorted.sort((a, b) => b.elevation_gain_m - a.elevation_gain_m);
    }
    return sorted;
  }, [baseFiltered, activeTab, bookmarks, sortBy, isTrekkingMode]);

  const selectedTrail = useMemo(
    () => HIKING_TRAILS.find((t) => t.id === selectedTrailId) ?? null,
    [selectedTrailId]
  );

  const activeCourse = useMemo(
    () => (selectedTrail ? buildHikingCourseData(selectedTrail) : null),
    [selectedTrail]
  );

  const relatedSessions = useMemo(() => {
    if (!selectedTrail) return [];
    return hikingSessions.filter(
      (ev) => ev.region === selectedTrail.region || ev.title.includes(selectedTrail.name.slice(0, 3))
    );
  }, [selectedTrail, hikingSessions]);

  const hasFilters =
    activeTab !== "all" ||
    regionFilter !== "all" ||
    difficultyFilter !== "all" ||
    durationFilter !== "all" ||
    query.trim() !== "";

  const resetFilters = () => {
    setActiveTab("all");
    setRegionFilter("all");
    setDifficultyFilter("all");
    setDurationFilter("all");
    setQuery("");
  };

  return (
    <div className="w-full">
      {/* =====================================================================
          1. ATMOSPHERIC MOUNTAIN HERO (Matches Road / Trail / Sessions Aesthetic)
      ===================================================================== */}
      <section className="luma-hero-bg btr-contour-bg-dark relative overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 460"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="hikeFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#465c51" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#2e4038" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="hikeMid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#32463d" stopOpacity="0.84" />
              <stop offset="100%" stopColor="#1e2d26" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id="hikeNear" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22322b" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#141e1a" stopOpacity="0.98" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.2">
            <path d="M700 460 Q 900 215, 1100 245 T 1460 115" />
            <path d="M760 460 Q 945 250, 1140 278 T 1460 160" />
          </g>
          <path
            d="M520 460 L690 270 L795 310 L935 168 L1045 232 L1175 112 L1315 215 L1440 155 L1440 460 Z"
            fill="url(#hikeFar)"
          />
          <path
            d="M620 460 L785 298 L890 335 L1035 198 L1155 268 L1285 170 L1440 245 L1440 460 Z"
            fill="url(#hikeMid)"
          />
          <path
            d="M740 460 L895 340 L1020 368 L1165 256 L1290 318 L1440 242 L1440 460 Z"
            fill="url(#hikeNear)"
          />
          <path
            d="M885 458 C 935 395, 995 370, 1052 330 C 1108 292, 1142 270, 1175 245 C 1222 216, 1272 192, 1320 176"
            fill="none"
            stroke="#fde68a"
            strokeWidth="2.4"
            strokeDasharray="6 6"
            strokeLinecap="round"
            opacity="0.78"
          />
          <circle cx="1175" cy="245" r="5" fill="#fde68a" />
          <circle cx="1175" cy="245" r="12" fill="#fde68a" fillOpacity="0.24" />
        </svg>
        <div className="luma-hero-mask pointer-events-none absolute inset-0" />

        <div className="relative z-10 mx-auto max-w-[1040px] px-5 pt-10 pb-14 sm:pt-12 sm:pb-16">
          <div className="max-w-[560px]">
            <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-xs ring-1 ring-white/25">
              {isTrekkingMode ? <Trees className="h-5 w-5" /> : <Compass className="h-5 w-5" />}
            </div>
            <p className="text-[18px] font-medium tracking-[-0.02em] text-white/78">
              {isTrekkingMode
                ? "전국 둘레길 · 국가숲길 · 해안길 · 섬 트래킹"
                : "전국 100대 명산 · 국내 대표 종주"}
            </p>
            <h1 className="mt-0.5 text-[36px] font-bold leading-[1.12] tracking-[-0.03em] text-white sm:text-[44px]">
              {isTrekkingMode ? "대한민국 트래킹 허브" : "대한민국 하이킹 허브"}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-white/85 tabular-nums">
              <Clock className="h-4 w-4 text-white/75" />
              <span>{clockLabel}</span>
              <span className="text-white/40">·</span>
              <span>
                {isTrekkingMode
                  ? `국가숲길 · 코리아둘레길 · 제주 올레 등 총 ${TREKKING_COUNT}곳 · 전 코스 앱 내 GPX 지도`
                  : `산림청 100대 명산 ${KFS_100_COUNT}곳 · 국내 대표 종주 ${TRAVERSE_COUNT}곳 · 전 코스 앱 내 GPX 지도`}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[210px] max-w-[300px]">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-white/70" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    isTrekkingMode
                      ? "둘레길·해안·숲길 검색 (올레·해파랑·자작나무)"
                      : "산·종주 검색 (북한산·지리산 화대·공룡능선)"
                  }
                  className="w-full rounded-[10px] bg-white/22 py-2.5 pr-3.5 pl-9 text-[13.5px] font-medium text-white placeholder:text-white/70 backdrop-blur-xs ring-1 ring-white/15 transition focus:bg-white/28 focus:ring-white/40 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setFullMapOpen(true)}
                className="rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-[#131517] shadow-sm transition hover:bg-neutral-100 active:scale-95"
              >
                지도에서 찾기
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. LUMA 2-COLUMN EDITORIAL BODY (Course Directory + Sticky Map)
      ===================================================================== */}
      <main className="mx-auto max-w-[1040px] px-5 py-9 sm:py-11">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
          {/* Left Main Column */}
          <div className="min-w-0 flex-1">
            {/* Header + Sort */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="flex items-baseline gap-2">
                <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#131517]">
                  {isTrekkingMode ? "트래킹 · 둘레길 코스" : "하이킹 · 종주 코스"}
                </h2>
                <span className="text-xs font-semibold tabular-nums text-[#8a9099]">
                  {filteredTrails.length}개
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as HikingSort)}
                    aria-label="정렬 기준"
                    className="h-8 appearance-none rounded-[9px] bg-[#eceef1] pr-6.5 pl-2.5 text-xs font-semibold text-[#3c4149] transition hover:bg-[#e2e5ea] focus:outline-none cursor-pointer"
                  >
                    <option value="featured">추천순</option>
                    <option value="kfs_alpha">
                      {isTrekkingMode ? "가나다순" : "가나다순 (100대 명산)"}
                    </option>
                    <option value="max_ele_desc">고도 높은순</option>
                    <option value="distance_asc">거리 짧은순</option>
                    <option value="elevation_asc">상승고도 낮은순</option>
                    <option value="elevation_desc">상승고도 높은순</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b707a]" />
                </div>

                <button
                  type="button"
                  onClick={() => setFullMapOpen(true)}
                  title="지도 크게 보기"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#eceef1] text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
                >
                  <MapIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Primary Category Tabs */}
            <div className="mb-3 flex items-center gap-1 overflow-x-auto border-b border-[#171816]/[0.09] no-scrollbar">
              {(isTrekkingMode
                ? [
                    { id: "all" as const, label: "전체", count: tabCounts.all, Icon: null },
                    { id: "forest" as const, label: "숲길 · 국가숲길", count: tabCounts.forest, Icon: Trees },
                    { id: "coastal" as const, label: "해안 · 섬길", count: tabCounts.coastal, Icon: Waves },
                    { id: "heritage" as const, label: "도심 · 역사둘레길", count: tabCounts.heritage, Icon: Landmark },
                    { id: "bookmarks" as const, label: "찜한 코스", count: tabCounts.bookmarks, Icon: Heart },
                  ]
                : [
                    { id: "all" as const, label: "전체", count: tabCounts.all, Icon: null },
                    { id: "mountain" as const, label: "100대 명산", count: tabCounts.mountain, Icon: Mountain },
                    { id: "traverse" as const, label: "종주 코스", count: tabCounts.traverse, Icon: Route },
                    { id: "beginner" as const, label: "초보 추천", count: tabCounts.beginner, Icon: Sparkles },
                    { id: "bookmarks" as const, label: "찜한 코스", count: tabCounts.bookmarks, Icon: Heart },
                  ]
              ).map((tab) => {
                const active = activeTab === tab.id;
                const Icon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] font-bold transition ${
                      active ? "text-[#171816]" : "text-[#686a65] hover:text-[#171816]"
                    }`}
                  >
                    {Icon && <Icon className="h-3.5 w-3.5" />}
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                        active ? "bg-[#2d4239] text-white" : "bg-[#eceae3] text-[#686a65]"
                      }`}
                    >
                      {tab.count}
                    </span>
                    {active && (
                      <span className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[#2d4239]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Single-Row Clean Filters (Region + Difficulty + Duration) */}
            <div className="mb-4 flex flex-wrap items-center gap-1.5">
              {/* Region */}
              <div className="relative">
                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  aria-label="지역 선택"
                  className={`max-w-[116px] appearance-none truncate rounded-[10px] border py-1.5 pr-6.5 pl-2.5 text-xs font-semibold transition focus:outline-none cursor-pointer ${
                    regionFilter !== "all"
                      ? "border-[#131517] bg-[#131517] text-white"
                      : "border-black/[0.07] bg-white text-[#3c4149] hover:border-black/15"
                  }`}
                >
                  <option value="all" className="bg-white text-[#131517]">
                    지역 전체
                  </option>
                  <optgroup label="도 단위" className="bg-white text-[#131517]">
                    {PROVINCE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value} className="bg-white text-[#131517]">
                        {o.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="특별시 · 광역시" className="bg-white text-[#131517]">
                    {METRO_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value} className="bg-white text-[#131517]">
                        {o.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="권역별" className="bg-white text-[#131517]">
                    <option value="group:capital" className="bg-white text-[#131517]">
                      수도권 전체
                    </option>
                    <option value="group:chungcheong" className="bg-white text-[#131517]">
                      충청권 전체
                    </option>
                    <option value="group:honam" className="bg-white text-[#131517]">
                      호남권 전체
                    </option>
                    <option value="group:yeongnam" className="bg-white text-[#131517]">
                      영남권 전체
                    </option>
                  </optgroup>
                </select>
                <ChevronDown
                  className={`pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 ${
                    regionFilter !== "all" ? "text-white/80" : "text-[#8a9099]"
                  }`}
                />
              </div>

              {/* Difficulty */}
              <div className="inline-flex items-center rounded-[10px] border border-black/[0.07] bg-white p-0.5">
                {(
                  [
                    { id: "all" as const, label: "난이도 전체" },
                    { id: "beginner" as const, label: "초급" },
                    { id: "intermediate" as const, label: "중급" },
                    { id: "advanced" as const, label: "상급" },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDifficultyFilter(d.id)}
                    className={`rounded-[8px] px-2.5 py-1 text-xs font-semibold transition ${
                      difficultyFilter === d.id
                        ? "bg-[#131517] text-white"
                        : "text-[#5f6570] hover:text-[#131517]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              {/* Duration */}
              <div className="relative">
                <select
                  value={durationFilter}
                  onChange={(e) => setDurationFilter(e.target.value as DurationBucket)}
                  aria-label="소요시간 선택"
                  className={`appearance-none rounded-[10px] border py-1.5 pr-6.5 pl-2.5 text-xs font-semibold transition focus:outline-none cursor-pointer ${
                    durationFilter !== "all"
                      ? "border-[#131517] bg-[#131517] text-white"
                      : "border-black/[0.07] bg-white text-[#3c4149] hover:border-black/15"
                  }`}
                >
                  <option value="all" className="bg-white text-[#131517]">
                    소요시간 전체
                  </option>
                  <option value="short" className="bg-white text-[#131517]">
                    3시간 이하 (가볍게)
                  </option>
                  <option value="medium" className="bg-white text-[#131517]">
                    3 ~ 5시간 (반나절)
                  </option>
                  <option value="long" className="bg-white text-[#131517]">
                    5시간 이상 (종주·고산)
                  </option>
                </select>
                <ChevronDown
                  className={`pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 ${
                    durationFilter !== "all" ? "text-white/80" : "text-[#8a9099]"
                  }`}
                />
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ml-auto inline-flex items-center gap-1 rounded-[9px] px-2 py-1 text-xs font-semibold text-[#d93025] hover:bg-[#fdecec]"
                >
                  <RotateCcw className="h-3 w-3" />
                  초기화
                </button>
              )}
            </div>

            {/* Course Cards Feed */}
            {filteredTrails.length === 0 ? (
              <div className="rounded-[14px] border border-black/[0.07] bg-white px-6 py-16 text-center">
                <p className="text-sm font-bold text-[#131517]">조건에 맞는 코스가 없습니다.</p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-3 rounded-full bg-[#131517] px-4 py-1.5 text-xs font-bold text-white"
                >
                  필터 초기화
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTrails.map((trail) => {
                  const diff = DIFFICULTY_META[trail.difficulty];
                  const selected = selectedTrail?.id === trail.id;
                  const saved = bookmarks.has(trail.id);

                  return (
                    <div
                      key={trail.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectTrail(trail)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectTrail(trail);
                        }
                      }}
                      onMouseEnter={() => setHoveredTrailId(trail.id)}
                      onMouseLeave={() => setHoveredTrailId(null)}
                      className={`group relative flex items-start justify-between gap-4 rounded-[16px] bg-[#fdfcfa] p-4 text-left transition cursor-pointer ${
                        selected
                          ? "border border-[#2d4239] shadow-[0_6px_20px_rgba(45,66,57,0.1)]"
                          : "border border-[#171816]/[0.09] shadow-[0_1px_2px_rgba(23,24,22,0.03)] hover:border-[#2d4239]/35 hover:shadow-[0_6px_16px_rgba(23,24,22,0.06)]"
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        {/* Top Provenance Badges */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold">
                          {trail.kfs_number ? (
                            <span className="rounded-[5px] bg-[#2d4239] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                              100대 명산 #{String(trail.kfs_number).padStart(2, "0")}
                            </span>
                          ) : trail.type === "traverse" ? (
                            <span className="rounded-[5px] bg-[#364b52] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              종주 코스
                            </span>
                          ) : (
                            <span className="rounded-[5px] bg-[#2d4239] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              트래킹·둘레길
                            </span>
                          )}
                          <span className={`rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-bold ${diff.bg} ${diff.text}`}>
                            {trail.difficulty_label}
                          </span>
                          <span className="rounded-[5px] bg-[#eceae3] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#171816]">
                            {trail.route_type}
                          </span>
                          {trail.badges
                            .filter((b) => b !== "100대 명산")
                            .slice(0, 1)
                            .map((b) => (
                              <span
                                key={b}
                                className="rounded-[5px] bg-[#e6ece9] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#21382e]"
                              >
                                {b}
                              </span>
                            ))}
                          <span className="text-[#686a65] tabular-nums">{trail.duration_label}</span>
                        </div>

                        {/* Title & Recommended Route Summary */}
                        <h3 className="text-[16px] font-bold leading-snug tracking-[-0.015em] text-[#171816] sm:text-[17px]">
                          {trail.name}
                        </h3>
                        <p className="truncate text-[12px] font-semibold text-[#2d4239]">
                          권장 코스 · {trail.route_name}
                        </p>

                        {/* Trailhead */}
                        <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#6b707a]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9aa0a8]" />
                          <span className="truncate">
                            {trail.region} {trail.city} · {trail.trailhead}
                          </span>
                        </div>

                        {/* Bottom Metrics Chips */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 tabular-nums">
                          <span className="rounded-[6px] bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-bold text-[#3c4149]">
                            {trail.distance_km} km
                          </span>
                          <span className="inline-flex items-center gap-0.5 rounded-[6px] bg-[#e4f5ec]/75 px-2 py-0.5 text-[11px] font-bold text-[#0d7a48]">
                            <TrendingUp className="h-3 w-3" />
                            D+{trail.elevation_gain_m}m
                          </span>
                          <span className="rounded-[6px] bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-semibold text-[#5f6570]">
                            최고 {trail.max_elevation_m.toLocaleString()}m
                          </span>
                          {trail.reservation_required && (
                            <span className="rounded-[6px] bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                              사전예약 필수
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right Poster + Bookmark */}
                      <div className="relative shrink-0">
                        <EventPoster
                          activityType={trail.type === "trekking" ? "trekking" : "hiking"}
                          coverTheme={trail.cover_theme}
                          distanceKm={trail.distance_km}
                          region={trail.region}
                          footerLabel={`최고 ${trail.max_elevation_m.toLocaleString()}m`}
                          size="md"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleBookmark(trail.id);
                          }}
                          aria-label={saved ? "찜 해제" : "코스 찜하기"}
                          className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-xs transition hover:bg-black/45"
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              saved ? "fill-rose-400 text-rose-400" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Sticky Sidebar */}
          <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-20 lg:w-[320px]">
            <div>
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#204538] text-white shadow-xs">
                {isTrekkingMode ? <Trees className="h-5 w-5" /> : <Compass className="h-5 w-5" />}
              </div>
              <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[#131517]">
                {isTrekkingMode ? "대한민국 트래킹 가이드" : "대한민국 하이킹 가이드"}
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6b707a]">
                {isTrekkingMode ? (
                  <>
                    <strong>국가숲길 · 코리아둘레길 · 제주 올레 · 섬길</strong>의 앱 내 GPX 지도,
                    구간별 안내와 실시간 기상을 한 화면에서 확인하세요.
                  </>
                ) : (
                  <>
                    <strong>산림청 100대 명산 · 국내 대표 종주</strong>의 앱 내 GPX 지도, 경사도
                    고도표, 구간별 권장 코스 가이드와 실시간 기상을 한 화면에서 확인하세요.
                  </>
                )}
              </p>

              {/* Clickable 4-Metric Strip */}
              <div className="mt-4 grid grid-cols-4 gap-1 rounded-[14px] border border-[#171816]/[0.09] bg-[#fdfcfa] p-1.5 text-center tabular-nums">
                {(isTrekkingMode
                  ? [
                      { id: "all" as const, label: "전체", count: tabCounts.all, color: "text-[#171816]" },
                      { id: "forest" as const, label: "숲길", count: tabCounts.forest, color: "text-[#2d4239]" },
                      { id: "coastal" as const, label: "해안·섬", count: tabCounts.coastal, color: "text-[#364b52]" },
                      { id: "heritage" as const, label: "역사·도심", count: tabCounts.heritage, color: "text-[#7c5225]" },
                    ]
                  : [
                      { id: "all" as const, label: "전체", count: tabCounts.all, color: "text-[#171816]" },
                      { id: "mountain" as const, label: "명산", count: tabCounts.mountain, color: "text-[#2d4239]" },
                      { id: "traverse" as const, label: "종주", count: tabCounts.traverse, color: "text-[#364b52]" },
                      { id: "beginner" as const, label: "초보추천", count: tabCounts.beginner, color: "text-[#7c5225]" },
                    ]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveTab(m.id)}
                    className={`rounded-[10px] px-1 py-1.5 transition ${
                      activeTab === m.id
                        ? "bg-[#eceae3] ring-1 ring-[#2d4239]/25"
                        : "hover:bg-[#f6f5f1]"
                    }`}
                  >
                    <div className={`text-[15px] font-bold ${m.color}`}>{m.count}</div>
                    <div className="text-[10px] font-semibold text-[#686a65]">{m.label}</div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onOpenCreateSession()}
                className="mt-3.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#2d4239] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-[#1e3028]"
              >
                <Plus className="h-4 w-4" />
                <span>{isTrekkingMode ? "트래킹 세션 만들기" : "하이킹 세션 만들기"}</span>
              </button>
            </div>

            {/* Live Interactive Hiking Map */}
            <div className="overflow-hidden rounded-[16px] border border-[#171816]/[0.09] bg-[#fdfcfa] shadow-[0_1px_4px_rgba(23,24,22,0.04)]">
              <HikingMap
                mode="overview"
                trails={filteredTrails}
                selectedTrail={selectedTrail}
                hoveredTrailId={hoveredTrailId}
                activeCourse={activeCourse}
                hoverCoursePoint={hoverCoursePoint}
                onSelectTrail={handleSelectTrail}
                onExpand={() => setFullMapOpen(true)}
                className="h-[320px] w-full"
              />
            </div>

            {/* Live Related Sessions Quick Card */}
            {hikingSessions.length > 0 && (
              <div className="rounded-[14px] border border-black/[0.07] bg-white p-3.5 space-y-2">
                <div className="text-xs font-bold text-[#131517]">
                  지금 열려 있는 {isTrekkingMode ? "트래킹" : "하이킹"} 세션 ({hikingSessions.length})
                </div>
                {hikingSessions.slice(0, 3).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectSession(ev)}
                    className="flex w-full items-center justify-between rounded-[9px] bg-[#f7f8f9] px-2.5 py-2 text-left text-xs transition hover:bg-[#eceef1]"
                  >
                    <span className="truncate font-semibold text-[#131517]">{ev.title}</span>
                    <span className="ml-2 shrink-0 font-bold text-[#0d7a48]">참여 →</span>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* =====================================================================
          3. FULLSCREEN MAP MODAL (Optional Expandable View)
      ===================================================================== */}
      {fullMapOpen && (
        <div className="fixed inset-0 z-[780] flex flex-col bg-[#f7f8f9]">
          <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-black/[0.08] bg-white px-4">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#0d7a48]" />
              <span className="text-sm font-bold text-[#131517]">
                {isTrekkingMode ? "전국 트래킹 · 둘레길 GPX 지도" : "전국 하이킹 · 종주 GPX 지도"} (
                {filteredTrails.length}개 코스)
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
            <HikingMap
              mode="overview"
              trails={filteredTrails}
              selectedTrail={selectedTrail}
              hoveredTrailId={hoveredTrailId}
              activeCourse={activeCourse}
              hoverCoursePoint={hoverCoursePoint}
              onSelectTrail={(t) => {
                setFullMapOpen(false);
                handleSelectTrail(t);
              }}
              className="h-full w-full rounded-none border-0"
            />
          </div>
        </div>
      )}

      {/* =====================================================================
          4. LUMA SLIDE-OVER HIKING DETAIL SHEET (Embedded In-App GPX + Course Guide)
      ===================================================================== */}
      {selectedTrail && activeCourse && (
        <div className="fixed inset-0 z-[810] flex justify-end">
          <div
            className="fixed inset-0 bg-black/32 backdrop-blur-[1.5px] transition-opacity"
            onClick={handleCloseDetail}
          />
          <div className="relative z-10 h-full w-full max-w-[660px] shadow-2xl">
            <HikingDetail
              trail={selectedTrail}
              course={activeCourse}
              relatedSessions={relatedSessions}
              relatedLogs={outdoorLogs.filter(
                (l) => l.linked_trail_id === selectedTrail.id && l.visibility === "public"
              )}
              isBookmarked={bookmarks.has(selectedTrail.id)}
              onToggleBookmark={() => toggleBookmark(selectedTrail.id)}
              onHoverCoursePoint={setHoverCoursePoint}
              onCreateSessionFromTrail={(tpl) => {
                handleCloseDetail();
                onOpenCreateSession(tpl);
              }}
              onSelectSession={(ev) => {
                handleCloseDetail();
                onSelectSession(ev);
              }}
              onSelectLog={(log) => {
                handleCloseDetail();
                onSelectLog?.(log);
              }}
              onCreateLogFromTrail={(preset) => {
                handleCloseDetail();
                onOpenCreateLog?.(preset);
              }}
              onClose={handleCloseDetail}
            />
          </div>
        </div>
      )}
    </div>
  );
};
