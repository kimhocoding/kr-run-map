import React, { useMemo } from "react";
import {
  ArrowRight,
  Compass,
  Footprints,
  MapPin,
  Mountain,
  Plus,
  Sparkles,
  Trees,
  Users,
} from "lucide-react";
import type { RaceEdition } from "../types/race";
import {
  ACTIVITY_META,
  type ActivityType,
  type CommunityEvent,
} from "../types/community";
import { formatDday, daysUntil, isClosingSoon, isStrictlyOpenNow } from "../utils/raceUtils";
import { EventPoster } from "./community/EventPoster";
import { RaceThumb } from "./RaceThumb";

export interface SessionTemplatePreset {
  title: string;
  activity_type: ActivityType;
  region: string;
  city: string;
  venue: string;
  lat: number;
  lng: number;
  distance_km: number;
  elevation_gain_m?: number;
  pace_or_level: string;
  cover_theme: string;
  description: string;
}

export const QUICK_SESSION_TEMPLATES: SessionTemplatePreset[] = [
  {
    title: "토요일 새벽 반포한강 10K 이지런 & 커피챗",
    activity_type: "running",
    region: "서울",
    city: "서초구",
    venue: "반포한강공원 달빛광장 편의점 앞",
    lat: 37.5103,
    lng: 126.996,
    distance_km: 10,
    elevation_gain_m: 35,
    pace_or_level: "5:30 ~ 6:00/km · 대화 가능한 페이스",
    cover_theme: "midnight",
    description: "반포 달빛광장 출발 왕복 10km 이지런 세션입니다. 러닝 후 가볍게 스트레칭하고 해산해요.",
  },
  {
    title: "북한산성 ~ 백운대 14K 트레일러닝 세션",
    activity_type: "trail",
    region: "서울",
    city: "은평구",
    venue: "북한산성 탐방지원센터 앞 광장",
    lat: 37.6563,
    lng: 126.9498,
    distance_km: 14,
    elevation_gain_m: 980,
    pace_or_level: "중급 · 업힐 파워하이킹 + 다운힐 조깅",
    cover_theme: "forest",
    description: "트레일화, 베스트(식수 1L 이상), 윈드브레이커 필수 지참! 함께 안전하게 능선을 달립니다.",
  },
  {
    title: "청계산 원터골 → 매봉 일출 하이킹",
    activity_type: "hiking",
    region: "서울",
    city: "서초구",
    venue: "청계산입구역 2번 출구 (원터골)",
    lat: 37.4472,
    lng: 127.0558,
    distance_km: 6.5,
    elevation_gain_m: 490,
    pace_or_level: "초급 · 왕복 2시간 30분 여유 코스",
    cover_theme: "sunrise",
    description: "아침 공기를 마시며 매봉 정상에서 차 한 잔 마시고 내려오는 초보 환영 하이킹 세션입니다.",
  },
  {
    title: "제주 사려니숲길 ~ 붉은오름 힐링 트래킹",
    activity_type: "trekking",
    region: "제주",
    city: "제주시",
    venue: "사려니숲길 붉은오름 입구 주차장",
    lat: 33.4079,
    lng: 126.6425,
    distance_km: 11.5,
    elevation_gain_m: 260,
    pace_or_level: "전 레벨 · 삼나무 숲길 여유 트래킹",
    cover_theme: "alpine",
    description: "제주 삼나무 숲길을 천천히 걸으며 러너·하이커들과 교류하는 오픈 트래킹 세션입니다.",
  },
];

interface DashboardHomeProps {
  events: CommunityEvent[];
  races: RaceEdition[];
  onNavigateSessions: (activity?: "all" | ActivityType) => void;
  onNavigateRoadRaces: (region?: string) => void;
  onNavigateTrailRaces: (region?: string) => void;
  onNavigateHiking: () => void;
  onSelectSession: (ev: CommunityEvent) => void;
  onSelectRace: (race: RaceEdition) => void;
  onOpenCreateSession: (template?: SessionTemplatePreset) => void;
  onOpenFullMap: () => void;
}

const REGION_SHORTCUTS = [
  { id: "서울", label: "서울", sub: "한강 · 남산 · 북한산" },
  { id: "경기", label: "경기도", sub: "광교 · 분당 · 동두천" },
  { id: "강원", label: "강원도", sub: "설악 · 대관령 · 춘천" },
  { id: "부산", label: "부산", sub: "해운대 · 금정산 · 갈맷길" },
  { id: "제주", label: "제주도", sub: "한라산 · 오름 · 해안도로" },
  { id: "울산", label: "울산·영남", sub: "영남알프스 · 간월재" },
];

function formatCompactSessionDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const wk = ["일", "월", "화", "수", "목", "금", "토"][d.getDay()];
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${wk}) ${ampm} ${h12}:${m}`;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  events,
  races,
  onNavigateSessions,
  onNavigateRoadRaces,
  onNavigateTrailRaces,
  onNavigateHiking,
  onSelectSession,
  onSelectRace,
  onOpenCreateSession,
  onOpenFullMap,
}) => {
  const activeSessions = useMemo(
    () => events.filter((e) => e.status !== "cancelled"),
    [events]
  );

  const raceStats = useMemo(() => {
    const roadAll = races.filter((r) => r.category === "road");
    const trailAll = races.filter((r) => r.category === "trail");
    const roadOpen = roadAll.filter((r) => isStrictlyOpenNow(r));
    const trailOpen = trailAll.filter((r) => isStrictlyOpenNow(r));
    return {
      roadTotal: roadAll.length,
      roadOpenCount: roadOpen.length,
      roadFeatured: roadOpen.slice(0, 4),
      trailTotal: trailAll.length,
      trailOpenCount: trailOpen.length,
      trailFeatured: trailOpen.slice(0, 4),
    };
  }, [races]);

  return (
    <div className="w-full">
      {/* =====================================================================
          1. LUMA.COM SIGNATURE CENTERED HERO WITH FLOATING POSTER CARDS
      ===================================================================== */}
      <section className="relative overflow-hidden border-b border-black/[0.05] bg-gradient-to-b from-[#e6e9f4]/75 via-[#f5f6fa] to-[#f7f8f9] px-5 pt-14 pb-16 sm:pt-20 sm:pb-22">
        {/* Ambient Soft Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-[340px] w-[720px] -translate-x-1/2 rounded-full opacity-55 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(139,92,246,0.16) 0%, rgba(59,130,246,0.14) 45%, rgba(245,158,11,0.08) 100%)",
          }}
        />

        {/* Floating Luma-Style Square Event Poster Tiles (Desktop Decoration) */}
        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto hidden max-w-[1260px] lg:block"
        >
          {/* Left Floating Tiles */}
          <div className="absolute top-12 left-[4%] -rotate-6 rounded-[20px] border-4 border-white shadow-[0_18px_40px_rgba(19,21,23,0.13)] transition hover:scale-105">
            <EventPoster
              activityType="running"
              coverTheme="midnight"
              distanceKm={10}
              region="한강"
              size="lg"
            />
          </div>
          <div className="absolute bottom-10 left-[9%] rotate-3 rounded-[20px] border-4 border-white shadow-[0_18px_40px_rgba(19,21,23,0.13)]">
            <EventPoster
              activityType="trail"
              coverTheme="forest"
              distanceKm={20}
              region="북한산"
              size="md"
            />
          </div>

          {/* Right Floating Tiles */}
          <div className="absolute top-10 right-[5%] rotate-6 rounded-[20px] border-4 border-white shadow-[0_18px_40px_rgba(19,21,23,0.13)]">
            <EventPoster
              activityType="hiking"
              coverTheme="sunrise"
              distanceKm={8}
              region="설악산"
              size="lg"
            />
          </div>
          <div className="absolute bottom-10 right-[10%] -rotate-3 rounded-[20px] border-4 border-white shadow-[0_18px_40px_rgba(19,21,23,0.13)]">
            <EventPoster
              activityType="trekking"
              coverTheme="alpine"
              distanceKm={12}
              region="제주"
              size="md"
            />
          </div>
        </div>

        {/* Centered Luma Editorial Copy & CTA */}
        <div className="relative z-10 mx-auto max-w-[600px] text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 text-[15px] font-bold tracking-[-0.02em] text-[#7d828c]">
            <span>runmap</span>
            <span className="text-[#9aa0a8]">✦</span>
          </div>

          <h1 className="text-[40px] font-extrabold leading-[1.15] tracking-[-0.035em] text-[#131517] sm:text-[54px]">
            함께 달리는 세션
            <span
              className="mt-0.5 block bg-clip-text text-transparent"
              style={{
                backgroundImage:
                  "linear-gradient(92deg, #4f46e5 0%, #c026d3 48%, #f59e0b 100%)",
              }}
            >
              여기서 시작
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-[460px] text-[15px] leading-[1.65] font-medium text-[#6b707a] sm:text-[16px]">
            한강 새벽 러닝 세션부터 트레일러닝, 하이킹 모임, 전국 모든 로드·트레일 공식 대회까지
            한곳에서 만들고 함께 달려보세요.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => onOpenCreateSession()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#131517] px-6 py-3 text-[14.5px] font-bold text-white shadow-[0_8px_24px_rgba(19,21,23,0.18)] transition hover:bg-black active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>첫 세션 만들기</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSessions("all")}
              className="inline-flex items-center gap-1 rounded-full px-4 py-2.5 text-[14px] font-semibold text-[#5f6570] transition hover:bg-black/[0.04] hover:text-[#131517]"
            >
              <span>세션 탐색</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. MAIN DASHBOARD BODY (LUMA DISCOVER EXACT STRUCTURE)
      ===================================================================== */}
      <div className="mx-auto max-w-[960px] space-y-14 px-5 py-11 sm:py-14">
        {/* -------------------------------------------------------------------
            SECTION A (MAIN): 추천 세션 (2-Column Luma Discover Event Grid)
        ------------------------------------------------------------------- */}
        <section>
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[#4f46e5] uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                <span>MAIN · SESSIONS</span>
              </div>
              <h2 className="text-[22px] font-bold tracking-[-0.025em] text-[#131517] sm:text-[24px]">
                추천 세션
              </h2>
              <p className="mt-0.5 text-[13.5px] text-[#7d828c]">
                지금 러너·트레일러너들과 바로 함께 달릴 수 있는 오픈 세션
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateSessions("all")}
                className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-3.5 py-1.5 text-xs font-bold text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
              >
                <span>전체 보기</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {activeSessions.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
              {activeSessions.slice(0, 6).map((ev) => {
                const meta = ACTIVITY_META[ev.activity_type];
                const confirmed = ev.rsvps.filter((r) => r.status === "confirmed").length;
                const spotsLeft = Math.max(0, ev.capacity - confirmed);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectSession(ev)}
                    className="group flex items-start gap-3.5 rounded-[14px] p-2 -mx-2 text-left transition hover:bg-white hover:shadow-[0_4px_18px_rgba(19,21,23,0.05)]"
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
                    <div className="min-w-0 flex-1 py-0.5">
                      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#7d828c] tabular-nums">
                        <span
                          className={`rounded px-1.5 py-0.2 text-[10.5px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                        >
                          {meta.shortLabel}
                        </span>
                        <span>{formatCompactSessionDate(ev.start_at)}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[15px] font-bold tracking-[-0.015em] text-[#131517] group-hover:text-black">
                        {ev.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-[#7d828c]">
                        <span className="truncate">
                          {ev.region} · {ev.venue}
                        </span>
                        <span>·</span>
                        <span className="shrink-0 font-semibold text-[#0d7a48] tabular-nums">
                          {confirmed}/{ev.capacity}명
                          {spotsLeft > 0 ? ` (${spotsLeft}자리)` : " (마감)"}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            /* Live DB Empty State: 1-Click Luma Session Templates so users can publish immediately! */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-black/[0.07] bg-white px-5 py-4">
                <div>
                  <div className="text-[14px] font-bold text-[#131517]">
                    아직 등록된 실시간 세션이 없습니다 — 첫 호스트가 되어보세요!
                  </div>
                  <p className="mt-0.5 text-xs text-[#7d828c]">
                    아래 인기 코스 템플릿을 클릭하면 장소·거리·포스터가 자동 입력되어 10초 만에
                    세션을 열 수 있습니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCreateSession()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#131517] px-4 py-2 text-xs font-bold text-white transition hover:bg-black"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>직접 세션 만들기</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
                {QUICK_SESSION_TEMPLATES.map((tpl) => {
                  const meta = ACTIVITY_META[tpl.activity_type];
                  return (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => onOpenCreateSession(tpl)}
                      className="group flex items-start gap-3.5 rounded-[14px] border border-dashed border-black/[0.1] bg-white/80 p-3 text-left transition hover:border-[#131517]/35 hover:bg-white hover:shadow-[0_4px_16px_rgba(19,21,23,0.05)]"
                    >
                      <EventPoster
                        activityType={tpl.activity_type}
                        coverTheme={tpl.cover_theme}
                        distanceKm={tpl.distance_km}
                        region={tpl.region}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold">
                          <span
                            className={`rounded px-1.5 py-0.2 ${meta.badgeBg} ${meta.badgeText}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[#8a9099]">추천 템플릿 · 클릭해 바로 개설</span>
                        </div>
                        <div className="mt-1 truncate text-[14.5px] font-bold text-[#131517]">
                          {tpl.title}
                        </div>
                        <div className="mt-0.5 truncate text-[12px] text-[#7d828c]">
                          {tpl.region} {tpl.city} · {tpl.venue}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* -------------------------------------------------------------------
            SECTION B: 카테고리별 탐색 (Luma Discover Category Cards Grid!)
            Main: 세션  |  Sub: 로드러닝 대회 · 트레일러닝 대회 · 하이킹 (예정)
        ------------------------------------------------------------------- */}
        <section>
          <div className="mb-4">
            <h2 className="text-[21px] font-bold tracking-[-0.025em] text-[#131517]">
              카테고리별 탐색
            </h2>
            <p className="mt-0.5 text-[13px] text-[#7d828c]">
              함께 달리는 세션과 전국 공식 러닝·트레일 대회를 카테고리별로 탐색하세요.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* 1. MAIN: 세션 */}
            <button
              type="button"
              onClick={() => onNavigateSessions("all")}
              className="group flex items-center gap-3.5 rounded-[16px] border border-[#4f46e5]/20 bg-white p-4 text-left shadow-[0_2px_10px_rgba(79,70,229,0.06)] transition hover:-translate-y-0.5 hover:border-[#4f46e5]/45 hover:shadow-[0_8px_24px_rgba(79,70,229,0.1)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-indigo-50 text-indigo-600">
                <Users className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14.5px] font-bold text-[#131517]">세션</span>
                  <span className="rounded-full bg-indigo-600 px-1.5 py-0.2 text-[9.5px] font-extrabold text-white">
                    MAIN
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] font-medium text-[#7d828c] tabular-nums">
                  {activeSessions.length > 0
                    ? `${activeSessions.length}개 세션 모집 중`
                    : "러닝·트레일·하이킹 모임"}
                </div>
              </div>
            </button>

            {/* 2. SUB: 로드러닝 대회 */}
            <button
              type="button"
              onClick={() => onNavigateRoadRaces()}
              className="group flex items-center gap-3.5 rounded-[16px] border border-black/[0.06] bg-white p-4 text-left shadow-[0_1px_3px_rgba(19,21,23,0.03)] transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_8px_22px_rgba(19,21,23,0.06)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-blue-50 text-blue-600">
                <Footprints className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[14.5px] font-bold text-[#131517]">로드러닝 대회</div>
                <div className="mt-0.5 text-[12px] font-medium text-[#7d828c] tabular-nums">
                  {raceStats.roadTotal}개 대회 · 신청 {raceStats.roadOpenCount}개
                </div>
              </div>
            </button>

            {/* 3. SUB: 트레일러닝 대회 */}
            <button
              type="button"
              onClick={() => onNavigateTrailRaces()}
              className="group flex items-center gap-3.5 rounded-[16px] border border-black/[0.06] bg-white p-4 text-left shadow-[0_1px_3px_rgba(19,21,23,0.03)] transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_8px_22px_rgba(19,21,23,0.06)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-emerald-50 text-emerald-700">
                <Mountain className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[14.5px] font-bold text-[#131517]">트레일러닝 대회</div>
                <div className="mt-0.5 text-[12px] font-medium text-[#7d828c] tabular-nums">
                  {raceStats.trailTotal}개 대회 · 신청 {raceStats.trailOpenCount}개
                </div>
              </div>
            </button>

            {/* 4. SUB: 하이킹 (추후 작업 예정) */}
            <button
              type="button"
              onClick={onNavigateHiking}
              className="group flex items-center gap-3.5 rounded-[16px] border border-dashed border-black/[0.12] bg-[#fafbfc] p-4 text-left transition hover:-translate-y-0.5 hover:border-amber-500/40 hover:bg-white hover:shadow-[0_8px_22px_rgba(19,21,23,0.05)]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-amber-50 text-amber-700">
                <Compass className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14.5px] font-bold text-[#131517]">하이킹</span>
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.2 text-[9.5px] font-bold text-amber-800">
                    준비 중
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] font-medium text-[#8a9099]">
                  명산 코스 아카이브 예정
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* -------------------------------------------------------------------
            SECTION C (SUB PREVIEWS): 지금 신청 가능한 로드러닝 / 트레일러닝 대회
        ------------------------------------------------------------------- */}
        <section className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          {/* Sub 1: Road Running Open Races */}
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[#131517]">
                  로드러닝 대회
                </h3>
                <p className="text-xs text-[#7d828c]">
                  지금 신청 가능한 국내 마라톤 · 총 {raceStats.roadTotal}개
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateRoadRaces()}
                className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-3 py-1 text-xs font-bold text-[#3c4149] hover:bg-[#e2e5ea] hover:text-[#131517]"
              >
                <span>전체 보기</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="space-y-3">
              {raceStats.roadFeatured.map((r) => {
                const urgent = isClosingSoon(r);
                const endDiff = daysUntil(r.reg_end);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectRace(r)}
                    className="group flex w-full items-center gap-3.5 rounded-[14px] border border-black/[0.06] bg-white p-3 text-left shadow-[0_1px_2px_rgba(19,21,23,0.02)] transition hover:border-black/[0.16] hover:shadow-[0_4px_14px_rgba(19,21,23,0.05)]"
                  >
                    <RaceThumb race={r} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold tabular-nums text-[#7d828c]">
                        <span>{r.event_date.replaceAll("-", ".")}</span>
                        <span>·</span>
                        <span className={urgent ? "text-[#d93025]" : "text-[#0d7a48]"}>
                          {urgent ? `마감 임박 ${formatDday(endDiff)}` : "지금 신청 가능"}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[14.5px] font-bold text-[#131517]">
                        {r.name}
                      </div>
                      <div className="mt-0.5 truncate text-[12px] text-[#7d828c]">
                        {r.location.region} {r.location.city} ·{" "}
                        {r.distances
                          .slice(0, 3)
                          .map((d) => d.label)
                          .join(" / ")}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sub 2: Trail Running Open Races */}
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[#131517]">
                  트레일러닝 대회
                </h3>
                <p className="text-xs text-[#7d828c]">
                  지금 신청 가능한 국내 산악 트레일 · 총 {raceStats.trailTotal}개
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTrailRaces()}
                className="inline-flex items-center gap-1 rounded-full bg-[#eceef1] px-3 py-1 text-xs font-bold text-[#3c4149] hover:bg-[#e2e5ea] hover:text-[#131517]"
              >
                <span>전체 보기</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="space-y-3">
              {raceStats.trailFeatured.map((r) => {
                const urgent = isClosingSoon(r);
                const endDiff = daysUntil(r.reg_end);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectRace(r)}
                    className="group flex w-full items-center gap-3.5 rounded-[14px] border border-black/[0.06] bg-white p-3 text-left shadow-[0_1px_2px_rgba(19,21,23,0.02)] transition hover:border-black/[0.16] hover:shadow-[0_4px_14px_rgba(19,21,23,0.05)]"
                  >
                    <RaceThumb race={r} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold tabular-nums text-[#7d828c]">
                        <span>{r.event_date.replaceAll("-", ".")}</span>
                        <span>·</span>
                        <span className={urgent ? "text-[#d93025]" : "text-[#0d7a48]"}>
                          {urgent ? `마감 임박 ${formatDday(endDiff)}` : "지금 신청 가능"}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[14.5px] font-bold text-[#131517]">
                        {r.name}
                      </div>
                      <div className="mt-0.5 truncate text-[12px] text-[#7d828c]">
                        {r.location.region} {r.location.city} ·{" "}
                        {r.distances
                          .slice(0, 3)
                          .map((d) => d.label)
                          .join(" / ")}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------------------
            SECTION D: 지역별 탐색 + 전체 지도 탐색 배너 (Luma Local Cities Style)
        ------------------------------------------------------------------- */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#131517]">
                지역별 탐색
              </h2>
              <p className="text-xs text-[#7d828c]">
                원하는 도·광역시를 선택하거나 전국 지도에서 바로 찾아보세요.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenFullMap}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#24272c] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#131517]"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>전국 지도 보기</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {REGION_SHORTCUTS.map((rg) => (
              <button
                key={rg.id}
                type="button"
                onClick={() => onNavigateRoadRaces(rg.id)}
                className="flex flex-col items-start rounded-[14px] border border-black/[0.06] bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-sm"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f2f4f7] text-[#3c4149]">
                  {rg.id === "강원" || rg.id === "울산" ? (
                    <Mountain className="h-4 w-4" />
                  ) : rg.id === "제주" ? (
                    <Trees className="h-4 w-4" />
                  ) : (
                    <MapPin className="h-4 w-4" />
                  )}
                </div>
                <div className="mt-2.5 text-[14px] font-bold text-[#131517]">{rg.label}</div>
                <div className="mt-0.5 truncate w-full text-[11px] text-[#8a9099]">{rg.sub}</div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
