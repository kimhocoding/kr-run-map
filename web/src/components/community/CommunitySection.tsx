import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  Compass,
  Database,
  Footprints,
  MapPin,
  Mountain,
  Plus,
  Search,
  ShieldCheck,
  Trees,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  ACTIVITY_META,
  type ActivityType,
  type CommunityEvent,
  type UserProfile,
} from "../../types/community";
import { REGION_GROUPS } from "../../utils/raceUtils";
import { CommunityMap } from "./CommunityMap";
import { EventPoster } from "./EventPoster";

interface CommunitySectionProps {
  events: CommunityEvent[];
  loading: boolean;
  user: UserProfile | null;
  selectedEventId: string | null;
  onSelectEvent: (ev: CommunityEvent) => void;
  onOpenCreate: () => void;
  onOpenAuth: (reason?: string) => void;
}

const WEEKDAYS = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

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
  { value: "광주", label: "광주" },
  { value: "대구", label: "대구" },
  { value: "울산", label: "울산" },
  { value: "부산", label: "부산" },
];

function formatDateHeading(iso: string): { primary: string; secondary: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { primary: iso.slice(0, 10), secondary: "" };
  const now = new Date();
  const yPrefix = d.getFullYear() !== now.getFullYear() ? `${d.getFullYear()}년 ` : "";
  return {
    primary: `${yPrefix}${d.getMonth() + 1}월 ${d.getDate()}일`,
    secondary: WEEKDAYS[d.getDay()],
  };
}

export const CommunitySection: React.FC<CommunitySectionProps> = ({
  events,
  loading,
  user,
  selectedEventId,
  onSelectEvent,
  onOpenCreate,
  onOpenAuth,
}) => {
  const [activityFilter, setActivityFilter] = useState<"all" | ActivityType>("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const active = events.filter((e) => e.status !== "cancelled");
    return {
      all: active.length,
      running: active.filter((e) => e.activity_type === "running").length,
      trail: active.filter((e) => e.activity_type === "trail").length,
      hiking: active.filter((e) => e.activity_type === "hiking").length,
      trekking: active.filter((e) => e.activity_type === "trekking").length,
    };
  }, [events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((ev) => {
      if (activityFilter !== "all" && ev.activity_type !== activityFilter) return false;
      if (regionFilter !== "all") {
        if (regionFilter in REGION_GROUPS) {
          if (!REGION_GROUPS[regionFilter].regions.includes(ev.region)) return false;
        } else if (ev.region !== regionFilter) {
          return false;
        }
      }
      if (onlyMine) {
        if (!user) return false;
        const joined = ev.rsvps.some((r) => r.user_id === user.id && r.status !== "cancelled");
        if (ev.host_id !== user.id && !joined) return false;
      }
      if (q) {
        const hay = `${ev.title} ${ev.region} ${ev.city} ${ev.venue} ${ev.description} ${
          ev.host?.display_name || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, activityFilter, regionFilter, query, onlyMine, user]);

  const dateGroups = useMemo(() => {
    const groups: { key: string; primary: string; secondary: string; items: CommunityEvent[] }[] =
      [];
    const byKey = new Map<
      string,
      { key: string; primary: string; secondary: string; items: CommunityEvent[] }
    >();
    for (const ev of filtered) {
      const key = ev.start_at.slice(0, 10);
      let g = byKey.get(key);
      if (!g) {
        const h = formatDateHeading(ev.start_at);
        g = { key, ...h, items: [] };
        byKey.set(key, g);
        groups.push(g);
      }
      g.items.push(ev);
    }
    return groups;
  }, [filtered]);

  return (
    <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
      {/* Left Column: Luma Community Event Timeline */}
      <div className="min-w-0 flex-1">
        {/* Section Heading */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[21px] font-bold tracking-[-0.02em] text-[#131517]">
              커뮤니티 모임
            </h2>
            <span className="text-xs font-semibold tabular-nums text-[#8a9099]">
              {filtered.length}개
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#2d4239] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1e3028] active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>모임 만들기</span>
          </button>
        </div>

        {/* Activity Type Tabs (Running / Trail / Hiking / Trekking) */}
        <div className="mb-3 flex items-center gap-1 overflow-x-auto border-b border-[#171816]/[0.09] no-scrollbar">
          {(
            [
              { id: "all" as const, label: "전체", count: counts.all, Icon: null },
              { id: "running" as const, label: "러닝", count: counts.running, Icon: Footprints },
              { id: "trail" as const, label: "트레일러닝", count: counts.trail, Icon: Mountain },
              { id: "hiking" as const, label: "하이킹", count: counts.hiking, Icon: Compass },
              { id: "trekking" as const, label: "트래킹", count: counts.trekking, Icon: Trees },
            ] as const
          ).map((t) => {
            const active = activityFilter === t.id;
            const Icon = t.Icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActivityFilter(t.id)}
                className={`relative inline-flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-[13px] font-bold transition ${
                  active ? "text-[#171816]" : "text-[#686a65] hover:text-[#171816]"
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                <span>{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                    active ? "bg-[#2d4239] text-white" : "bg-[#eceae3] text-[#686a65]"
                  }`}
                >
                  {t.count}
                </span>
                {active && (
                  <span className="absolute right-2 bottom-0 left-2 h-[2px] rounded-full bg-[#2d4239]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Filter Row: Region + Search + My Events */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              aria-label="모임 지역 선택"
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

          <div className="relative flex-1 min-w-[160px]">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="모임명, 산 이름, 한강, 호스트 검색..."
              className="w-full rounded-[10px] border border-black/[0.07] bg-white py-1.5 pr-3 pl-8 text-xs font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517]/30 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (!user) {
                onOpenAuth("내가 개설하거나 신청한 모임을 보려면 로그인해 주세요.");
                return;
              }
              setOnlyMine((v) => !v);
            }}
            className={`inline-flex items-center gap-1 rounded-[10px] border px-2.5 py-1.5 text-xs font-semibold transition ${
              onlyMine
                ? "border-[#131517] bg-[#131517] text-white"
                : "border-black/[0.07] bg-white text-[#3c4149] hover:border-black/15"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>내 모임</span>
          </button>
        </div>

        {/* Timeline List */}
        {loading ? (
          <div className="py-16 text-center text-sm font-medium text-[#7d828c]">
            커뮤니티 모임을 불러오는 중...
          </div>
        ) : dateGroups.length === 0 ? (
          <div className="rounded-[14px] border border-black/[0.07] bg-white px-6 py-16 text-center">
            <p className="text-sm font-bold text-[#131517]">조건에 맞는 모임이 없습니다.</p>
            <p className="mt-1 text-xs text-[#7d828c]">
              직접 첫 번째 러닝·트레일·하이킹 모임을 열어 러너들을 모아보세요!
            </p>
            <button
              type="button"
              onClick={onOpenCreate}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#131517] px-4 py-2 text-xs font-bold text-white hover:bg-black"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>새 모임 만들기</span>
            </button>
          </div>
        ) : (
          <div className="relative pl-5">
            <div className="luma-timeline-rail" />
            <div className="space-y-6">
              {dateGroups.map((group) => (
                <div key={group.key} className="relative">
                  <span className="absolute top-[6px] -left-[20px] h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-[#131517] ring-4 ring-[#f7f8f9]" />
                  <div className="mb-2.5 flex items-baseline gap-2">
                    <span className="text-[14.5px] font-bold tracking-[-0.015em] text-[#131517]">
                      {group.primary}
                    </span>
                    <span className="text-[13px] font-medium text-[#8a9099]">{group.secondary}</span>
                  </div>

                  <div className="space-y-3">
                    {group.items.map((ev) => {
                      const meta = ACTIVITY_META[ev.activity_type];
                      const confirmed = ev.rsvps.filter((r) => r.status === "confirmed");
                      const isFull = confirmed.length >= ev.capacity;
                      const spotsLeft = Math.max(0, ev.capacity - confirmed.length);
                      const myRsvp = user ? ev.rsvps.find((r) => r.user_id === user.id) : null;
                      const dObj = new Date(ev.start_at);
                      const timeStr = `${String(dObj.getHours()).padStart(2, "0")}:${String(
                        dObj.getMinutes()
                      ).padStart(2, "0")}`;
                      const selected = ev.id === selectedEventId;

                      return (
                        <div
                          key={ev.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => onSelectEvent(ev)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelectEvent(ev);
                            }
                          }}
                          onMouseEnter={() => setHoveredId(ev.id)}
                          onMouseLeave={() => setHoveredId(null)}
                          className={`group flex items-start justify-between gap-4 rounded-[14px] bg-white p-4 text-left transition cursor-pointer ${
                            selected
                              ? "border border-[#131517] shadow-[0_4px_18px_rgba(19,21,23,0.08)]"
                              : "border border-black/[0.07] shadow-[0_1px_2px_rgba(19,21,23,0.03)] hover:border-black/[0.18] hover:shadow-[0_4px_14px_rgba(19,21,23,0.06)]"
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            {/* Top Meta */}
                            <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium tabular-nums">
                              <span
                                className={`inline-flex items-center rounded-[5px] px-1.5 py-0.5 text-[10.5px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                              >
                                {meta.label}
                              </span>
                              <span className="font-semibold text-[#5f6570]">{timeStr}</span>
                              {ev.pace_or_level && (
                                <>
                                  <span className="text-[#d1d5db]">·</span>
                                  <span className="truncate text-[#7d828c]">{ev.pace_or_level}</span>
                                </>
                              )}
                            </div>

                            {/* Title */}
                            <h3 className="text-[16px] font-bold leading-snug tracking-[-0.015em] text-[#131517] sm:text-[17px]">
                              {ev.title}
                            </h3>

                            {/* Host & Location */}
                            <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#6b707a]">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9aa0a8]" />
                              <span className="truncate">
                                {ev.region} {ev.city} · {ev.venue}
                              </span>
                            </div>

                            {/* Bottom Row: Avatar Stack + Spots + Distance/Elevation */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {/* Mini Avatar Stack */}
                              <div className="flex items-center gap-1.5">
                                <div className="flex -space-x-1.5">
                                  {confirmed.slice(0, 4).map((r) => (
                                    <span
                                      key={r.id}
                                      title={r.user?.display_name || "러너"}
                                      className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e6eaf0] text-[9px] font-bold text-[#3c4149] ring-2 ring-white"
                                    >
                                      {(r.user?.display_name || "러").slice(0, 1)}
                                    </span>
                                  ))}
                                </div>
                                <span className="text-[11.5px] font-semibold tabular-nums text-[#5f6570]">
                                  {confirmed.length}/{ev.capacity}명
                                </span>
                              </div>

                              {ev.status === "cancelled" ? (
                                <span className="rounded-[6px] bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                  취소됨
                                </span>
                              ) : myRsvp ? (
                                <span className="rounded-[6px] bg-[#131517] px-2 py-0.5 text-[11px] font-bold text-white">
                                  {myRsvp.status === "confirmed"
                                    ? "✓ 참여 확정"
                                    : myRsvp.status === "pending"
                                    ? "승인 대기"
                                    : "대기 등록"}
                                </span>
                              ) : isFull ? (
                                <span className="rounded-[6px] bg-[#f0f1f4] px-2 py-0.5 text-[11px] font-semibold text-[#5f6570]">
                                  정원 마감
                                </span>
                              ) : (
                                <span className="rounded-[6px] bg-[#e4f5ec] px-2 py-0.5 text-[11px] font-semibold text-[#0d7a48]">
                                  {spotsLeft}자리 남음
                                </span>
                              )}

                              {ev.require_approval && (
                                <span className="inline-flex items-center gap-0.5 rounded-[6px] bg-[#eef2f7] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#1f3b5c]">
                                  <ShieldCheck className="h-3 w-3" />
                                  승인제
                                </span>
                              )}

                              {ev.distance_km && (
                                <span className="rounded-[6px] bg-[#f3f4f6] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#4b525c]">
                                  {ev.distance_km}K
                                </span>
                              )}

                              {ev.elevation_gain_m && ev.elevation_gain_m >= 150 && (
                                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums text-[#0d7a48]">
                                  <TrendingUp className="h-3 w-3" />
                                  D+{ev.elevation_gain_m}m
                                </span>
                              )}
                            </div>
                          </div>

                          <EventPoster
                            activityType={ev.activity_type}
                            coverTheme={ev.cover_theme}
                            coverImageUrl={ev.cover_image_url}
                            startAt={ev.start_at}
                            distanceKm={ev.distance_km}
                            region={ev.region}
                            size="md"
                            cancelled={ev.status === "cancelled"}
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

      {/* Right Sticky Sidebar */}
      <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-6 lg:w-[320px]">
        <div>
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#131517] text-white shadow-xs">
            <Users className="h-5 w-5" />
          </div>
          <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[#131517]">
            함께 달리고 오르는 모임
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6b707a]">
            누구나 30초 만에 러닝·트레일·하이킹·트래킹 번개를 열고, 참여자 모집과 출석 관리까지
            한 번에 운영할 수 있습니다.
          </p>

          {/* 4-Metric Strip */}
          <div className="mt-4 grid grid-cols-4 gap-1 rounded-[12px] border border-black/[0.06] bg-white p-1.5 text-center tabular-nums">
            {(
              [
                { id: "running" as const, label: "러닝", count: counts.running, color: "text-[#1d63dc]" },
                { id: "trail" as const, label: "트레일", count: counts.trail, color: "text-[#0d7a48]" },
                { id: "hiking" as const, label: "하이킹", count: counts.hiking, color: "text-amber-700" },
                { id: "trekking" as const, label: "트래킹", count: counts.trekking, color: "text-violet-700" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActivityFilter(activityFilter === m.id ? "all" : m.id)}
                className={`rounded-[9px] px-1 py-1.5 transition ${
                  activityFilter === m.id
                    ? "bg-[#f2f4f7] ring-1 ring-black/[0.12]"
                    : "hover:bg-[#f7f8f9]"
                }`}
              >
                <div className={`text-[15px] font-bold ${m.color}`}>{m.count}</div>
                <div className="text-[10px] font-semibold text-[#7d828c]">{m.label}</div>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenCreate}
            className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#131517] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-black"
          >
            <Plus className="h-4 w-4" />
            <span>새 모임 만들기</span>
          </button>
        </div>

        {/* Live Community Map Card */}
        <div className="overflow-hidden rounded-[14px] border border-black/[0.08] bg-white shadow-[0_1px_4px_rgba(19,21,23,0.04)]">
          <div className="h-[300px] w-full">
            <CommunityMap
              events={filtered}
              selectedEventId={selectedEventId}
              hoveredEventId={hoveredId}
              onSelectEvent={onSelectEvent}
            />
          </div>
        </div>

        {/* Supabase Live vs Preview Mode Status Pill */}
        <div className="rounded-[12px] border border-black/[0.07] bg-white px-3.5 py-2.5 text-[11.5px] text-[#6b707a]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#131517]">
              <Database
                className={`h-3.5 w-3.5 ${
                  isSupabaseConfigured ? "text-[#0d7a48]" : "text-amber-600"
                }`}
              />
              {isSupabaseConfigured ? "Supabase 실시간 DB 연결됨" : "커뮤니티 체험 모드 (로컬 저장)"}
            </span>
          </div>
          {!isSupabaseConfigured && (
            <p className="mt-1 text-[11px] leading-relaxed text-[#7d828c]">
              GitHub Secrets에 Supabase 키 2개를 연결하면 모든 사용자와 실시간으로 동기화됩니다.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
};
