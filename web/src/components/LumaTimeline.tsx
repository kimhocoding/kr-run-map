import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Heart,
  Map as MapIcon,
  MapPin,
  Plus,
  RotateCcw,
  Route,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  X,
} from "lucide-react";
import type {
  DistanceBucket,
  FilterState,
  PeriodFilter,
  RaceEdition,
  RaceStatus,
  ScheduleTab,
  SortOption,
} from "../types/race";
import {
  STATUS_META,
  daysUntil,
  formatDday,
  formatRegionFilterLabel,
  haversineKm,
  isClosingSoon,
  isEarlyClosed,
  isPartialClosed,
  isStrictlyOpenNow,
} from "../utils/raceUtils";
import { RaceThumb } from "./RaceThumb";

export interface TabCounts {
  all: number;
  confirmed: number;
  open: number;
  predicted: number;
}

interface LumaTimelineProps {
  races: RaceEdition[];
  tabCounts: TabCounts;
  selectedRaceId: string | null;
  bookmarkedIds: Set<string>;
  onToggleBookmark: (id: string) => void;
  onSelectRace: (race: RaceEdition) => void;
  onHoverRace: (id: string | null) => void;
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  userLocation: { lat: number; lng: number } | null;
  onlyBookmarks: boolean;
  onToggleOnlyBookmarks: () => void;
  onOpenReportModal: () => void;
  onOpenFullMap?: () => void;
  compactMode?: boolean;
}

const WEEKDAYS = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

const PROVINCE_OPTIONS: { value: string; label: string }[] = [
  { value: "경기", label: "경기도" },
  { value: "강원", label: "강원도" },
  { value: "충북", label: "충청북도" },
  { value: "충남", label: "충청남도" },
  { value: "전북", label: "전북 (전라북도)" },
  { value: "전남", label: "전라남도" },
  { value: "경북", label: "경상북도" },
  { value: "경남", label: "경상남도" },
  { value: "제주", label: "제주도" },
];

const METRO_OPTIONS: { value: string; label: string }[] = [
  { value: "서울", label: "서울특별시" },
  { value: "인천", label: "인천광역시" },
  { value: "대전", label: "대전광역시" },
  { value: "세종", label: "세종특별자치시" },
  { value: "광주", label: "광주광역시" },
  { value: "대구", label: "대구광역시" },
  { value: "울산", label: "울산광역시" },
  { value: "부산", label: "부산광역시" },
];

const REGION_GROUP_OPTIONS: { value: string; label: string }[] = [
  { value: "group:capital", label: "수도권 (서울·경기·인천)" },
  { value: "group:chungcheong", label: "충청권 (대전·세종·충북·충남)" },
  { value: "group:honam", label: "호남권 (광주·전북·전남)" },
  { value: "group:yeongnam", label: "영남권 (부산·대구·울산·경북·경남)" },
];

const DISTANCE_OPTIONS: { value: DistanceBucket; label: string }[] = [
  { value: "all", label: "거리 전체" },
  { value: "5k", label: "5K 이하 (입문)" },
  { value: "10k", label: "10K" },
  { value: "half", label: "하프 (21K)" },
  { value: "full", label: "풀코스 (42K)" },
  { value: "ultra", label: "장거리 (50K+)" },
];

const PERIOD_OPTIONS: { value: PeriodFilter; label: string }[] = [
  { value: "all", label: "시기 전체" },
  { value: "this_month", label: "이번 달" },
  { value: "next_month", label: "다음 달" },
  { value: "spring", label: "봄 (3~5월)" },
  { value: "summer", label: "여름 (6~8월)" },
  { value: "autumn", label: "가을 (9~11월)" },
  { value: "winter", label: "겨울 (12~2월)" },
];

function formatDateHeading(isoDate: string): { primary: string; secondary: string } {
  const diff = daysUntil(isoDate);
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00+09:00`);
  const weekday = WEEKDAYS[d.getDay()];
  const m = d.getMonth() + 1;
  const day = d.getDate();

  if (diff === 0) return { primary: "오늘", secondary: `${m}월 ${day}일 ${weekday}` };
  if (diff === 1) return { primary: "내일", secondary: `${m}월 ${day}일 ${weekday}` };
  const yearPrefix = d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}년 ` : "";
  return { primary: `${yearPrefix}${m}월 ${day}일`, secondary: weekday };
}

export const LumaTimeline: React.FC<LumaTimelineProps> = ({
  races,
  tabCounts,
  selectedRaceId,
  bookmarkedIds,
  onToggleBookmark,
  onSelectRace,
  onHoverRace,
  filters,
  onFiltersChange,
  hasActiveFilters,
  onResetFilters,
  userLocation,
  onlyBookmarks,
  onToggleOnlyBookmarks,
  onOpenReportModal,
  onOpenFullMap,
  compactMode = false,
}) => {
  const [visibleCount, setVisibleCount] = useState(35);
  const [searchOpen, setSearchOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    setVisibleCount(35);
  }, [races]);

  const advancedCount = useMemo(() => {
    let n = 0;
    if (filters.statuses.includes("upcoming")) n++;
    if (!filters.includeClosed) n++;
    if (filters.onlyGpx) n++;
    if (filters.onlyCertified) n++;
    return n;
  }, [filters]);

  const displayedRaces = useMemo(() => races.slice(0, visibleCount), [races, visibleCount]);
  const remaining = Math.max(0, races.length - displayedRaces.length);

  const dateGroups = useMemo(() => {
    const groups: {
      key: string;
      primary: string;
      secondary: string;
      allPredicted: boolean;
      items: RaceEdition[];
    }[] = [];
    const byKey = new Map<
      string,
      {
        key: string;
        primary: string;
        secondary: string;
        allPredicted: boolean;
        items: RaceEdition[];
      }
    >();

    for (const r of displayedRaces) {
      const dateKey = r.event_date.slice(0, 10);
      let grp = byKey.get(dateKey);
      if (!grp) {
        const heading = formatDateHeading(dateKey);
        grp = { key: dateKey, ...heading, allPredicted: true, items: [] };
        byKey.set(dateKey, grp);
        groups.push(grp);
      }
      if (!r.is_predicted) grp.allPredicted = false;
      grp.items.push(r);
    }
    return groups;
  }, [displayedRaces]);

  const setScheduleTab = (tab: ScheduleTab) => {
    onFiltersChange({
      ...filters,
      scheduleTab: tab,
      includePredicted: tab === "all" || tab === "predicted",
      statuses: tab === "open" ? [] : filters.statuses.filter((s) => s !== "open"),
    });
  };

  const toggleStatus = (st: RaceStatus) => {
    const exists = filters.statuses.includes(st);
    const next = exists ? filters.statuses.filter((s) => s !== st) : [...filters.statuses, st];
    onFiltersChange({ ...filters, statuses: next });
  };

  return (
    <div className="w-full">
      {/* Section Header ("대회 일정" + Sort + Utility Icons) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-baseline gap-2">
          <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#131517]">
            {onlyBookmarks ? "관심 대회" : "대회 일정"}
          </h2>
          <span className="text-xs font-semibold tabular-nums text-[#8a9099]">
            {races.length.toLocaleString()}개
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative">
            <select
              value={filters.sortBy}
              onChange={(e) => onFiltersChange({ ...filters, sortBy: e.target.value as SortOption })}
              aria-label="정렬 기준"
              className="h-8 appearance-none rounded-[9px] bg-[#eceef1] pr-6.5 pl-2.5 text-xs font-semibold text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517] focus:outline-none cursor-pointer"
            >
              <option value="date_asc">개최일순</option>
              <option value="reg_urgent">접수임박순</option>
              <option value="nearest">가까운순</option>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b707a]" />
          </div>

          <button
            type="button"
            onClick={onOpenReportModal}
            className="inline-flex h-8 items-center gap-1 rounded-[9px] bg-[#eceef1] px-3 text-xs font-semibold text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>대회 제보</span>
          </button>

          <button
            type="button"
            onClick={onToggleOnlyBookmarks}
            title="내 관심 대회만 보기"
            className={`inline-flex h-8 items-center gap-1 rounded-[9px] px-2.5 text-xs font-semibold transition ${
              onlyBookmarks
                ? "bg-[#131517] text-white"
                : "bg-[#eceef1] text-[#3c4149] hover:bg-[#e2e5ea]"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                onlyBookmarks
                  ? "fill-white"
                  : bookmarkedIds.size > 0
                  ? "fill-rose-500 text-rose-500"
                  : ""
              }`}
            />
            {bookmarkedIds.size > 0 && <span className="tabular-nums">{bookmarkedIds.size}</span>}
          </button>

          {onOpenFullMap && (
            <button
              type="button"
              onClick={onOpenFullMap}
              title="지도 크게 보기"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#eceef1] text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
            >
              <MapIcon className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            title="대회 검색"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[9px] transition ${
              searchOpen || filters.query
                ? "bg-[#131517] text-white"
                : "bg-[#eceef1] text-[#3c4149] hover:bg-[#e2e5ea]"
            }`}
          >
            <Search className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expandable Inline Search */}
      {(searchOpen || compactMode) && (
        <div className="mb-3 relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
          <input
            type="text"
            value={filters.query}
            onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
            placeholder="대회명, 지역(제주·춘천·영남알프스), 주최 검색..."
            className="w-full rounded-[10px] border border-black/[0.08] bg-white py-2 pr-3 pl-9 text-[13px] font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517]/30 focus:outline-none"
          />
        </div>
      )}

      {/* Primary Clarity Tabs: Official Confirmed vs Strictly Open Now vs Unannounced Predicted */}
      <div className="mb-3 flex items-center gap-1 overflow-x-auto border-b border-black/[0.07] no-scrollbar">
        {(
          [
            {
              id: "all" as const,
              label: "전체",
              count: tabCounts.all,
              dot: null,
              icon: null,
            },
            {
              id: "open" as const,
              label: "지금 신청 가능",
              count: tabCounts.open,
              dot: "bg-[#0d7a48]",
              icon: null,
            },
            {
              id: "confirmed" as const,
              label: "공식 일정 확정",
              count: tabCounts.confirmed,
              dot: null,
              icon: CheckCircle2,
            },
            {
              id: "predicted" as const,
              label: "발표 전 예상",
              count: tabCounts.predicted,
              dot: null,
              icon: CircleDashed,
            },
          ] as const
        ).map((tab) => {
          const active = filters.scheduleTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScheduleTab(tab.id)}
              className={`relative inline-flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] font-bold transition ${
                active ? "text-[#131517]" : "text-[#7d828c] hover:text-[#131517]"
              }`}
            >
              {tab.dot && <span className={`h-2 w-2 rounded-full ${tab.dot}`} />}
              {Icon && (
                <Icon
                  className={`h-3.5 w-3.5 ${
                    tab.id === "confirmed"
                      ? active
                        ? "text-[#1d63dc]"
                        : "text-[#8a9099]"
                      : "text-[#8a9099]"
                  }`}
                />
              )}
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                  active
                    ? tab.id === "open"
                      ? "bg-[#e4f5ec] text-[#0d7a48]"
                      : "bg-[#131517] text-white"
                    : "bg-[#eceef1] text-[#6b707a]"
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

      {/* Single-Row Clean Filter Controls */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {/* Category */}
        <div className="inline-flex items-center rounded-[10px] border border-black/[0.07] bg-white p-0.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          {(
            [
              { id: "all", label: "전체 종목" },
              { id: "road", label: "도로 마라톤" },
              { id: "trail", label: "산악 트레일" },
            ] as const
          ).map((item) => {
            const active = filters.category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onFiltersChange({ ...filters, category: item.id })}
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

        {/* Region (Province / Metro / Macro-Region) */}
        <div className="relative">
          <select
            value={filters.region}
            onChange={(e) => onFiltersChange({ ...filters, region: e.target.value })}
            aria-label="지역 선택"
            className={`appearance-none rounded-[10px] border py-1.5 pr-6.5 pl-2.5 text-xs font-semibold transition focus:outline-none cursor-pointer ${
              filters.region !== "all"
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
            <optgroup label="권역별 모아보기" className="bg-white text-[#131517]">
              {REGION_GROUP_OPTIONS.map((o) => (
                <option key={o.value} value={o.value} className="bg-white text-[#131517]">
                  {o.label}
                </option>
              ))}
            </optgroup>
          </select>
          <ChevronDown
            className={`pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 ${
              filters.region !== "all" ? "text-white/80" : "text-[#8a9099]"
            }`}
          />
        </div>

        {/* Distance */}
        <div className="relative">
          <select
            value={filters.distanceBucket}
            onChange={(e) =>
              onFiltersChange({ ...filters, distanceBucket: e.target.value as DistanceBucket })
            }
            aria-label="거리 선택"
            className={`appearance-none rounded-[10px] border py-1.5 pr-6.5 pl-2.5 text-xs font-semibold transition focus:outline-none cursor-pointer ${
              filters.distanceBucket !== "all"
                ? "border-[#131517] bg-[#131517] text-white"
                : "border-black/[0.07] bg-white text-[#3c4149] hover:border-black/15"
            }`}
          >
            {DISTANCE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="bg-white text-[#131517]">
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className={`pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 ${
              filters.distanceBucket !== "all" ? "text-white/80" : "text-[#8a9099]"
            }`}
          />
        </div>

        {/* Period */}
        <div className="relative">
          <select
            value={filters.period}
            onChange={(e) =>
              onFiltersChange({ ...filters, period: e.target.value as PeriodFilter })
            }
            aria-label="시기 선택"
            className={`appearance-none rounded-[10px] border py-1.5 pr-6.5 pl-2.5 text-xs font-semibold transition focus:outline-none cursor-pointer ${
              filters.period !== "all"
                ? "border-[#131517] bg-[#131517] text-white"
                : "border-black/[0.07] bg-white text-[#3c4149] hover:border-black/15"
            }`}
          >
            {PERIOD_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="bg-white text-[#131517]">
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className={`pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 ${
              filters.period !== "all" ? "text-white/80" : "text-[#8a9099]"
            }`}
          />
        </div>

        {/* Advanced Filter Toggle */}
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-xs font-semibold transition ${
            advancedOpen || advancedCount > 0
              ? "border-[#131517] bg-[#131517] text-white"
              : "border-black/[0.07] bg-white text-[#3c4149] hover:border-black/15"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>상세 필터</span>
          {advancedCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-extrabold tabular-nums text-[#131517]">
              {advancedCount}
            </span>
          )}
        </button>
      </div>

      {/* Helpful 1-Line Contextual Banner Explaining Current Tab */}
      {filters.scheduleTab === "open" && (
        <div className="mb-4 flex items-center gap-2 rounded-[10px] border border-[#0d7a48]/20 bg-[#e4f5ec]/60 px-3 py-2 text-[12px] font-semibold text-[#0d7a48]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            공식 접수처 기준 접수 기간 중이며, 공식 홈페이지 자동 점검에서 조기마감이 감지되지
            않은 대회만 표시합니다.
          </span>
        </div>
      )}
      {filters.scheduleTab === "predicted" && (
        <div className="mb-4 flex items-center gap-2 rounded-[10px] border border-dashed border-[#c2c7d0] bg-white px-3 py-2 text-[12px] font-medium text-[#5f6570]">
          <CircleDashed className="h-4 w-4 shrink-0 text-[#8a9099]" />
          <span>
            아직 올해 공식 공지가 나오지 않은 정기 대회를 <strong>전년도 개최일 기준</strong>으로
            미리 보여줍니다. 공식 발표 시 자동으로 확정 전환됩니다.
          </span>
        </div>
      )}

      {/* Expandable Plain-Korean Advanced Filter Panel */}
      {advancedOpen && (
        <div className="mb-4 rounded-[14px] border border-black/[0.08] bg-white p-4 shadow-[0_6px_22px_rgba(19,21,23,0.06)] space-y-4">
          <div className="flex items-center justify-between border-b border-black/[0.05] pb-2.5">
            <div>
              <h3 className="text-[13.5px] font-bold text-[#131517]">상세 필터</h3>
              <p className="text-[11.5px] text-[#7d828c]">
                코스 지도 여부, 공인 인증, 오픈 예정 조건을 추가로 선택하세요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAdvancedOpen(false)}
              className="rounded-[8px] p-1 text-[#7d828c] hover:bg-[#f0f1f4] hover:text-[#131517]"
              aria-label="상세 필터 닫기"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => toggleStatus("upcoming")}
              className={`inline-flex items-center gap-1.5 rounded-[9px] border px-3 py-1.5 text-xs font-semibold transition ${
                filters.statuses.includes("upcoming")
                  ? "border-[#1d63dc]/35 bg-[#e8f1fd] text-[#1d63dc]"
                  : "border-black/[0.08] bg-[#f7f8f9] text-[#3c4149] hover:bg-[#eceef1]"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#1d63dc]" />
              곧 신청 오픈 (접수일 확정)
            </button>

            <button
              type="button"
              onClick={() =>
                onFiltersChange({ ...filters, includeClosed: !filters.includeClosed })
              }
              className={`rounded-[9px] border px-3 py-1.5 text-xs font-semibold transition ${
                !filters.includeClosed
                  ? "border-[#131517] bg-[#131517] text-white"
                  : "border-black/[0.08] bg-[#f7f8f9] text-[#5f6570] hover:bg-[#eceef1]"
              }`}
            >
              마감된 대회 숨기기
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, onlyGpx: !filters.onlyGpx })}
              className={`flex flex-col items-start rounded-[11px] border p-3 text-left transition ${
                filters.onlyGpx
                  ? "border-[#0d7a48]/40 bg-[#e4f5ec]/55"
                  : "border-black/[0.07] bg-white hover:bg-[#fafbfc]"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#131517]">
                  <Route className="h-3.5 w-3.5 text-[#0d7a48]" />
                  코스 지도·고도표 있는 대회만
                </span>
                <span
                  className={`h-4 w-7 rounded-full p-0.5 transition ${
                    filters.onlyGpx ? "bg-[#0d7a48]" : "bg-[#d4d8df]"
                  }`}
                >
                  <span
                    className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                      filters.onlyGpx ? "translate-x-3" : "translate-x-0"
                    }`}
                  />
                </span>
              </div>
              <span className="mt-1 text-[11px] leading-snug text-[#7d828c]">
                지도에 GPX 경로선과 고도표가 제공되는 대회
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onFiltersChange({ ...filters, onlyCertified: !filters.onlyCertified })
              }
              className={`flex flex-col items-start rounded-[11px] border p-3 text-left transition ${
                filters.onlyCertified
                  ? "border-amber-500/40 bg-amber-50/70"
                  : "border-black/[0.07] bg-white hover:bg-[#fafbfc]"
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#131517]">
                  <Award className="h-3.5 w-3.5 text-amber-600" />
                  공식 공인 대회만
                </span>
                <span
                  className={`h-4 w-7 rounded-full p-0.5 transition ${
                    filters.onlyCertified ? "bg-amber-600" : "bg-[#d4d8df]"
                  }`}
                >
                  <span
                    className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                      filters.onlyCertified ? "translate-x-3" : "translate-x-0"
                    }`}
                  />
                </span>
              </div>
              <span className="mt-1 text-[11px] leading-snug text-[#7d828c]">
                UTMB · ITRA · 대한육상연맹 공인 인증 대회
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between border-t border-black/[0.05] pt-3">
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7d828c] hover:text-[#131517]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>모두 초기화</span>
            </button>
            <button
              type="button"
              onClick={() => setAdvancedOpen(false)}
              className="rounded-[9px] bg-[#24272c] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#131517]"
            >
              {races.length.toLocaleString()}개 대회 보기
            </button>
          </div>
        </div>
      )}

      {/* Active Filter Chips */}
      {hasActiveFilters && !advancedOpen && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5 text-[11px]">
          {filters.region !== "all" && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, region: "all" })}
              className="inline-flex items-center gap-1 rounded-full bg-[#131517] px-2.5 py-0.5 font-semibold text-white"
            >
              <MapPin className="h-3 w-3" />
              {formatRegionFilterLabel(filters.region)} <X className="h-3 w-3" />
            </button>
          )}
          {filters.statuses.includes("upcoming") && (
            <button
              type="button"
              onClick={() => toggleStatus("upcoming")}
              className="inline-flex items-center gap-1 rounded-full bg-[#e8f1fd] px-2.5 py-0.5 font-semibold text-[#1d63dc]"
            >
              곧 신청 오픈 <X className="h-3 w-3" />
            </button>
          )}
          {filters.onlyGpx && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, onlyGpx: false })}
              className="inline-flex items-center gap-1 rounded-full bg-[#e4f5ec] px-2.5 py-0.5 font-semibold text-[#0d7a48]"
            >
              코스 지도·고도표 보유 <X className="h-3 w-3" />
            </button>
          )}
          {filters.onlyCertified && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, onlyCertified: false })}
              className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800"
            >
              공식 공인 대회만 <X className="h-3 w-3" />
            </button>
          )}
          {!filters.includeClosed && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, includeClosed: true })}
              className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-2.5 py-0.5 font-semibold text-[#3c4149]"
            >
              마감 대회 숨김 <X className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold text-[#d93025] hover:bg-[#fdecec]"
          >
            <RotateCcw className="h-3 w-3" />
            필터 초기화
          </button>
        </div>
      )}

      {/* Luma Vertical Dashed Timeline Feed with Clear Official vs Predicted Visual Distinction */}
      {dateGroups.length === 0 ? (
        <div className="rounded-[14px] border border-black/[0.07] bg-white px-6 py-16 text-center">
          <p className="text-sm font-bold text-[#131517]">조건에 맞는 대회가 없습니다.</p>
          <p className="mt-1 text-xs text-[#7d828c]">
            필터를 초기화하거나 다른 탭을 선택해 보세요.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 rounded-[10px] bg-[#24272c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#131517]"
          >
            필터 초기화
          </button>
        </div>
      ) : (
        <div className="relative pl-5">
          <div className="pointer-events-none absolute top-2 bottom-4 left-[4.5px] border-l border-dashed border-[#d4d8df]" />

          <div className="space-y-6">
            {dateGroups.map((group) => (
              <div key={group.key} className="relative">
                {/* Date Header: Solid Dark Dot for Official Confirmed Dates vs Hollow Ring Dot for Predicted-Only Dates */}
                <div className="mb-2.5 flex items-center gap-2">
                  {group.allPredicted ? (
                    <span className="absolute top-[6px] -left-[20px] h-[10px] w-[10px] rounded-full border-2 border-[#a8aeb8] bg-[#f7f8f9]" />
                  ) : (
                    <span className="absolute top-[6px] -left-[20px] h-[10px] w-[10px] rounded-full border-2 border-[#f7f8f9] bg-[#131517]" />
                  )}
                  <span
                    className={`text-[14px] font-bold tabular-nums ${
                      group.allPredicted ? "text-[#5f6570]" : "text-[#131517]"
                    }`}
                  >
                    {group.primary}
                  </span>
                  <span className="text-[13.5px] font-medium text-[#8a9099]">
                    {group.secondary}
                  </span>
                  {group.allPredicted && (
                    <span className="rounded bg-[#eceef1] px-1.5 py-0.5 text-[10px] font-semibold text-[#6b707a]">
                      예상
                    </span>
                  )}
                </div>

                {/* Cards for this Date */}
                <div className="space-y-3">
                  {group.items.map((race) => {
                    const stMeta = STATUS_META[race.status];
                    const openNow = isStrictlyOpenNow(race);
                    const closingSoon = isClosingSoon(race);
                    const isSelected = selectedRaceId === race.id;
                    const isBookmarked = bookmarkedIds.has(race.id);
                    const regOpenDiff =
                      race.status === "upcoming" ? daysUntil(race.reg_start) : null;
                    const regEndDiff = openNow ? daysUntil(race.reg_end) : null;
                    const maxGain = Math.max(
                      0,
                      ...race.distances.map((d) => d.elevation_gain_m ?? 0)
                    );
                    const distFromUser = userLocation
                      ? haversineKm(
                          userLocation.lat,
                          userLocation.lng,
                          race.location.lat,
                          race.location.lng
                        )
                      : null;

                    return (
                      <div
                        key={race.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectRace(race)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectRace(race);
                          }
                        }}
                        onMouseEnter={() => onHoverRace(race.id)}
                        onMouseLeave={() => onHoverRace(null)}
                        className={`group relative flex items-start justify-between gap-4 rounded-[14px] p-4 text-left transition cursor-pointer ${
                          race.is_predicted
                            ? isSelected
                              ? "border border-dashed border-[#131517] bg-[#f8f9fb] shadow-[0_4px_16px_rgba(19,21,23,0.08)]"
                              : "border border-dashed border-[#c5cad3] bg-[#fafbfc] hover:border-[#8a9099] hover:bg-white"
                            : isSelected
                            ? "border border-[#131517] bg-white shadow-[0_4px_18px_rgba(19,21,23,0.08)]"
                            : "border border-black/[0.07] bg-white shadow-[0_1px_2px_rgba(19,21,23,0.03)] hover:border-black/[0.18] hover:shadow-[0_4px_14px_rgba(19,21,23,0.06)]"
                        }`}
                      >
                        {/* Left Text Stack */}
                        <div className="min-w-0 flex-1 space-y-1">
                          {/* Row 1: Clear Official vs Predicted Provenance Tag */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium tabular-nums">
                            {race.is_predicted ? (
                              <span className="inline-flex items-center gap-1 rounded-[5px] border border-dashed border-[#c5cad3] bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-[#5f6570]">
                                <CircleDashed className="h-3 w-3 text-[#8a9099]" />
                                공식 발표 전 · 작년 기준 예상
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#eef2f7] px-1.5 py-0.5 text-[10.5px] font-bold text-[#1f3b5c]">
                                <CheckCircle2 className="h-3 w-3 text-[#1d63dc]" />
                                공식 일정 확정
                              </span>
                            )}
                            <span className="text-[#8a9099]">
                              {race.category === "trail" ? "산악 트레일" : "도로 마라톤"}
                            </span>
                            {!race.is_predicted && race.reg_start && (
                              <>
                                <span className="text-[#d1d5db]">·</span>
                                <span className="text-[#6b707a]">
                                  신청 {race.reg_start.slice(5, 10).replace("-", ".")} ~{" "}
                                  {race.reg_end ? race.reg_end.slice(5, 10).replace("-", ".") : ""}
                                </span>
                              </>
                            )}
                            {race.is_predicted && race.prev_year_ref?.event_date && (
                              <>
                                <span className="text-[#d1d5db]">·</span>
                                <span className="text-[#8a9099]">
                                  작년 {race.prev_year_ref.event_date.replaceAll("-", ".")} 개최
                                </span>
                              </>
                            )}
                          </div>

                          {/* Row 2: Crisp Bold Title */}
                          <h3
                            className={`text-[16px] font-bold leading-snug tracking-[-0.015em] sm:text-[17px] ${
                              race.is_predicted
                                ? "text-[#3c4149] group-hover:text-[#131517]"
                                : "text-[#131517] group-hover:text-black"
                            }`}
                          >
                            {race.name}
                          </h3>

                          {/* Row 3: Organizer */}
                          {race.organizer && (
                            <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6b707a]">
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-[#9aa0a8]" />
                              <span className="truncate">{race.organizer}</span>
                            </div>
                          )}

                          {/* Row 4: Location */}
                          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6b707a]">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9aa0a8]" />
                            <span className="truncate">
                              {race.location.region} {race.location.city} · {race.location.venue}
                            </span>
                            {distFromUser !== null && (
                              <span className="shrink-0 text-xs font-semibold tabular-nums text-[#1d63dc]">
                                · {Math.round(distFromUser)}km
                              </span>
                            )}
                          </div>

                          {/* Row 5: Status Pill + Early-Close Verification Tag + Distance Chips */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                            {isEarlyClosed(race) ? (
                              <span
                                title={race.reg_availability_note ?? "접수 기간 중 조기 마감"}
                                className="inline-flex items-center gap-1 rounded-[6px] bg-[#fdecec] px-2 py-0.5 text-[11.5px] font-bold text-[#c92a2a]"
                              >
                                <AlertTriangle className="h-3 w-3" />
                                조기 마감 (기간 내 매진)
                              </span>
                            ) : isPartialClosed(race) ? (
                              <span
                                title={race.reg_availability_note ?? "일부 종목 조기 마감"}
                                className="inline-flex items-center gap-1 rounded-[6px] bg-amber-50 px-2 py-0.5 text-[11.5px] font-semibold text-amber-800 ring-1 ring-amber-200/80"
                              >
                                <AlertTriangle className="h-3 w-3 text-amber-600" />
                                일부 종목 마감 · 잔여 확인
                              </span>
                            ) : closingSoon ? (
                              <>
                                <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#fdecec] px-2 py-0.5 text-[11.5px] font-semibold text-[#d93025]">
                                  마감 임박 {formatDday(regEndDiff)}
                                </span>
                                {race.reg_availability === "verified_open" && (
                                  <span
                                    title={race.reg_availability_note ?? "공식 사이트 점검 완료"}
                                    className="inline-flex items-center gap-0.5 rounded-[6px] bg-[#e4f5ec] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#0d7a48]"
                                  >
                                    <ShieldCheck className="h-3 w-3" />
                                    공식 확인
                                  </span>
                                )}
                                {race.reg_availability === "check_official" && (
                                  <span
                                    title={race.reg_availability_note ?? "조기마감 여부 공식 사이트 직접 확인 권장"}
                                    className="inline-flex items-center gap-0.5 rounded-[6px] bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800"
                                  >
                                    조기마감 확인 권장
                                  </span>
                                )}
                              </>
                            ) : openNow ? (
                              <>
                                <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#e4f5ec] px-2 py-0.5 text-[11.5px] font-semibold text-[#0d7a48]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#0d7a48]" />
                                  {race.reg_availability === "check_official"
                                    ? "접수 기간 중"
                                    : "지금 신청 가능"}
                                </span>
                                {race.reg_availability === "verified_open" && (
                                  <span
                                    title={race.reg_availability_note ?? "공식 사이트 자동 점검 완료"}
                                    className="inline-flex items-center gap-0.5 rounded-[6px] border border-[#0d7a48]/20 bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-[#0d7a48]"
                                  >
                                    <ShieldCheck className="h-3 w-3" />
                                    공식 확인
                                  </span>
                                )}
                                {race.reg_availability === "check_official" && (
                                  <span
                                    title={race.reg_availability_note ?? "공식 사이트 자동 확인 불가 · 직접 확인 권장"}
                                    className="inline-flex items-center gap-0.5 rounded-[6px] bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800"
                                  >
                                    조기마감 확인 권장
                                  </span>
                                )}
                              </>
                            ) : race.status === "upcoming" ? (
                              <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#e8f1fd] px-2 py-0.5 text-[11.5px] font-semibold text-[#1d63dc]">
                                신청 예정 {regOpenDiff !== null ? formatDday(regOpenDiff) : ""}
                              </span>
                            ) : race.status === "closed" ? (
                              <span className="inline-flex items-center rounded-[6px] bg-[#f0f1f4] px-2 py-0.5 text-[11.5px] font-semibold text-[#5f6570]">
                                접수 기간 종료
                              </span>
                            ) : !race.is_predicted ? (
                              <span className="inline-flex items-center rounded-[6px] bg-[#f0f1f4] px-2 py-0.5 text-[11.5px] font-semibold text-[#4b525c]">
                                {stMeta.label}
                              </span>
                            ) : null}

                            {race.distances.slice(0, 3).map((d) => (
                              <span
                                key={d.label}
                                className="rounded-[6px] bg-[#f3f4f6] px-1.5 py-0.5 text-[11px] font-semibold text-[#4b525c] tabular-nums"
                              >
                                {d.label}
                              </span>
                            ))}

                            {maxGain >= 300 && (
                              <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold tabular-nums text-[#0d7a48]">
                                <TrendingUp className="h-3 w-3" />
                                D+{maxGain.toLocaleString()}m
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Right Poster Thumbnail + Bookmark */}
                        <div className="relative shrink-0">
                          <RaceThumb race={race} />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleBookmark(race.id);
                            }}
                            aria-label={isBookmarked ? "관심 대회 해제" : "관심 대회 저장"}
                            className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-xs transition hover:bg-black/45"
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${
                                isBookmarked ? "fill-rose-400 text-rose-400" : ""
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 50)}
              className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-[12px] border border-black/[0.08] bg-white py-3 text-xs font-bold text-[#3c4149] transition hover:border-black/20 hover:text-[#131517]"
            >
              <ChevronDown className="h-4 w-4" />
              <span>남은 {remaining.toLocaleString()}개 대회 더 보기</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
