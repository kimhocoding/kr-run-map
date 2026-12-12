import React, { useMemo } from "react";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  Footprints,
  Heart,
  Mountain,
  Plus,
  Users,
} from "lucide-react";
import type { RaceEdition } from "../types/race";
import {
  ACTIVITY_META,
  type ActivityType,
  type CommunityEvent,
} from "../types/community";
import { ENTRY_KIND_META, type LogPresetInput, type OutdoorLog } from "../types/social";
import { isStrictlyOpenNow } from "../utils/raceUtils";
import { HIKING_TRAILS } from "../data/hikingTrails";
import { EventPoster } from "./community/EventPoster";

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
    description:
      "반포 달빛광장 출발 왕복 10km 이지런 세션입니다. 러닝 후 가볍게 스트레칭하고 해산해요.",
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
    description:
      "트레일화, 베스트(식수 1L 이상), 윈드브레이커 필수 지참! 함께 안전하게 능선을 달립니다.",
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
    description:
      "아침 공기를 마시며 매봉 정상에서 차 한 잔 마시고 내려오는 초보 환영 하이킹 세션입니다.",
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
    description:
      "제주 삼나무 숲길을 천천히 걸으며 러너·하이커들과 교류하는 오픈 트래킹 세션입니다.",
  },
];

interface DashboardHomeProps {
  events: CommunityEvent[];
  races: RaceEdition[];
  outdoorLogs: OutdoorLog[];
  onNavigateSessions: () => void;
  onNavigateRoadRaces: () => void;
  onNavigateTrailRaces: () => void;
  onNavigateHiking: () => void;
  onNavigateFeed: () => void;
  onOpenMyLogbook: () => void;
  onSelectSession: (ev: CommunityEvent) => void;
  onSelectLog: (log: OutdoorLog) => void;
  onOpenCreateSession: (template?: SessionTemplatePreset) => void;
  onOpenCreateLog: (preset?: LogPresetInput) => void;
}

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
  outdoorLogs,
  onNavigateSessions,
  onNavigateRoadRaces,
  onNavigateTrailRaces,
  onNavigateHiking,
  onNavigateFeed,
  onOpenMyLogbook,
  onSelectSession,
  onSelectLog,
  onOpenCreateSession,
  onOpenCreateLog,
}) => {
  const activeSessions = useMemo(
    () => events.filter((e) => e.status !== "cancelled"),
    [events]
  );

  const recentPublicLogs = useMemo(
    () => outdoorLogs.filter((l) => l.visibility === "public").slice(0, 4),
    [outdoorLogs]
  );

  const raceStats = useMemo(() => {
    const roadAll = races.filter((r) => r.category === "road");
    const trailAll = races.filter((r) => r.category === "trail");
    return {
      roadTotal: roadAll.length,
      roadOpenCount: roadAll.filter((r) => isStrictlyOpenNow(r)).length,
      trailTotal: trailAll.length,
      trailOpenCount: trailAll.filter((r) => isStrictlyOpenNow(r)).length,
    };
  }, [races]);

  return (
    <div className="w-full">
      {/* =====================================================================
          1. LUMA.COM ULTRA-CLEAN CENTERED HERO (Floating Posters + Sessions Core)
      ===================================================================== */}
      <section className="relative overflow-hidden border-b border-black/[0.04] bg-gradient-to-b from-[#e6e9f4]/70 via-[#f5f6fa] to-[#f7f8f9] px-5 pt-16 pb-20 sm:pt-24 sm:pb-26">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-[340px] w-[720px] -translate-x-1/2 rounded-full opacity-55 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(139,92,246,0.16) 0%, rgba(59,130,246,0.14) 45%, rgba(245,158,11,0.08) 100%)",
          }}
        />

        {/* Floating Luma-Style Square Event Poster Tiles (Desktop) */}
        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto hidden max-w-[1260px] lg:block"
        >
          <div className="absolute top-14 left-[5%] -rotate-6 rounded-[20px] border-4 border-white shadow-[0_18px_40px_rgba(19,21,23,0.12)]">
            <EventPoster
              activityType="running"
              coverTheme="midnight"
              distanceKm={10}
              region="한강"
              footerLabel="새벽 이지런"
              size="lg"
            />
          </div>
          <div className="absolute bottom-12 left-[10%] rotate-3 rounded-[20px] border-4 border-white shadow-[0_18px_40px_rgba(19,21,23,0.12)]">
            <EventPoster
              activityType="trail"
              coverTheme="forest"
              distanceKm={20}
              region="북한산"
              footerLabel="능선 트레일"
              size="md"
            />
          </div>
          <div className="absolute top-12 right-[6%] rotate-6 rounded-[20px] border-4 border-white shadow-[0_18px_40px_rgba(19,21,23,0.12)]">
            <EventPoster
              activityType="hiking"
              coverTheme="sunrise"
              distanceKm={8}
              region="설악산"
              footerLabel="일출 하이킹"
              size="lg"
            />
          </div>
          <div className="absolute bottom-12 right-[11%] -rotate-3 rounded-[20px] border-4 border-white shadow-[0_18px_40px_rgba(19,21,23,0.12)]">
            <EventPoster
              activityType="trekking"
              coverTheme="alpine"
              distanceKm={12}
              region="제주"
              footerLabel="숲길 트래킹"
              size="md"
            />
          </div>
        </div>

        {/* Centered Editorial Copy & Primary CTA */}
        <div className="relative z-10 mx-auto max-w-[580px] text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 text-[15px] font-bold tracking-[-0.02em] text-[#7d828c]">
            <span>runmap</span>
            <span className="text-[#9aa0a8]">✦</span>
          </div>

          <h1 className="text-[42px] font-extrabold leading-[1.14] tracking-[-0.035em] text-[#131517] sm:text-[56px]">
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

          <p className="mx-auto mt-4 max-w-[440px] text-[15px] leading-[1.65] font-medium text-[#6b707a] sm:text-[16px]">
            한강 새벽 러닝부터 트레일러닝, 하이킹, 트래킹까지 원하는 세션을 만들고 함께 달려보세요.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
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
              onClick={onNavigateSessions}
              className="inline-flex items-center gap-1 rounded-full px-4 py-2.5 text-[14px] font-semibold text-[#5f6570] transition hover:bg-black/[0.04] hover:text-[#131517]"
            >
              <span>세션 탐색</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. STREAMLINED DASHBOARD BODY (Only 2 Clean Sections: 추천 세션 + 카테고리)
      ===================================================================== */}
      <div className="mx-auto max-w-[920px] space-y-14 px-5 py-12 sm:py-16">
        {/* SECTION 1: 추천 세션 */}
        <section>
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-bold tracking-[-0.025em] text-[#131517] sm:text-[24px]">
                추천 세션
              </h2>
              <p className="mt-0.5 text-[13.5px] text-[#7d828c]">
                지금 바로 참여하거나 직접 열 수 있는 러닝 · 트레일 · 하이킹 세션
              </p>
            </div>

            <button
              type="button"
              onClick={onNavigateSessions}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#eceef1] px-3.5 py-1.5 text-xs font-bold text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
            >
              <span>전체 보기</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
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
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {QUICK_SESSION_TEMPLATES.map((tpl) => {
                const meta = ACTIVITY_META[tpl.activity_type];
                return (
                  <button
                    key={tpl.title}
                    type="button"
                    onClick={() => onOpenCreateSession(tpl)}
                    className="group flex items-center gap-3.5 rounded-[16px] border border-black/[0.06] bg-white p-3.5 text-left shadow-[0_1px_3px_rgba(19,21,23,0.03)] transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_8px_22px_rgba(19,21,23,0.06)]"
                  >
                    <EventPoster
                      activityType={tpl.activity_type}
                      coverTheme={tpl.cover_theme}
                      distanceKm={tpl.distance_km}
                      region={tpl.region}
                      footerLabel="템플릿"
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span
                          className={`rounded px-1.5 py-0.2 ${meta.badgeBg} ${meta.badgeText}`}
                        >
                          {meta.label}
                        </span>
                        <span className="font-medium text-[#9aa0a8]">클릭해 바로 열기</span>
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
          )}
        </section>

        {/* SECTION 2: 카테고리별 탐색 (Clean Luma Category Hub) */}
        <section>
          <div className="mb-5">
            <h2 className="text-[22px] font-bold tracking-[-0.025em] text-[#131517] sm:text-[24px]">
              카테고리별 탐색
            </h2>
            <p className="mt-0.5 text-[13.5px] text-[#7d828c]">
              원하는 카테고리를 선택해 세션과 전국 대회를 탐색해 보세요.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {/* 1. 세션 */}
            <button
              type="button"
              onClick={onNavigateSessions}
              className="group flex items-center justify-between gap-4 rounded-[18px] border border-black/[0.07] bg-white p-5 text-left shadow-[0_1px_3px_rgba(19,21,23,0.03)] transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_10px_28px_rgba(19,21,23,0.07)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-indigo-50 text-indigo-600">
                  <Users className="h-5.5 w-5.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[16px] font-bold text-[#131517]">세션</div>
                  <div className="mt-0.5 text-[13px] text-[#7d828c] tabular-nums">
                    {activeSessions.length > 0
                      ? `${activeSessions.length}개 세션 모집 중 · 러닝 · 트레일 · 하이킹`
                      : "러닝 · 트레일러닝 · 하이킹 · 트래킹 모임"}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#9aa0a8] transition group-hover:translate-x-0.5 group-hover:text-[#131517]" />
            </button>

            {/* 2. 로드러닝 대회 */}
            <button
              type="button"
              onClick={onNavigateRoadRaces}
              className="group flex items-center justify-between gap-4 rounded-[18px] border border-black/[0.07] bg-white p-5 text-left shadow-[0_1px_3px_rgba(19,21,23,0.03)] transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_10px_28px_rgba(19,21,23,0.07)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-blue-50 text-blue-600">
                  <Footprints className="h-5.5 w-5.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[16px] font-bold text-[#131517]">로드러닝 대회</div>
                  <div className="mt-0.5 text-[13px] text-[#7d828c] tabular-nums">
                    총 {raceStats.roadTotal}개 대회 · 지금 신청 가능 {raceStats.roadOpenCount}개
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#9aa0a8] transition group-hover:translate-x-0.5 group-hover:text-[#131517]" />
            </button>

            {/* 3. 트레일러닝 대회 */}
            <button
              type="button"
              onClick={onNavigateTrailRaces}
              className="group flex items-center justify-between gap-4 rounded-[18px] border border-black/[0.07] bg-white p-5 text-left shadow-[0_1px_3px_rgba(19,21,23,0.03)] transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_10px_28px_rgba(19,21,23,0.07)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-emerald-50 text-emerald-700">
                  <Mountain className="h-5.5 w-5.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[16px] font-bold text-[#131517]">트레일러닝 대회</div>
                  <div className="mt-0.5 text-[13px] text-[#7d828c] tabular-nums">
                    총 {raceStats.trailTotal}개 대회 · 지금 신청 가능 {raceStats.trailOpenCount}개
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#9aa0a8] transition group-hover:translate-x-0.5 group-hover:text-[#131517]" />
            </button>

            {/* 4. 하이킹 · 트래킹 */}
            <button
              type="button"
              onClick={onNavigateHiking}
              className="group flex items-center justify-between gap-4 rounded-[18px] border border-black/[0.07] bg-white p-5 text-left shadow-[0_1px_3px_rgba(19,21,23,0.03)] transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_10px_28px_rgba(19,21,23,0.07)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-amber-50 text-amber-700">
                  <Compass className="h-5.5 w-5.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[16px] font-bold text-[#131517]">하이킹 · 트래킹</div>
                  <div className="mt-0.5 text-[13px] text-[#7d828c] tabular-nums">
                    산림청 100대 명산 전체 · 총 {HIKING_TRAILS.length}개 코스 &amp; 앱 내 GPX 지도
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#9aa0a8] transition group-hover:translate-x-0.5 group-hover:text-[#131517]" />
            </button>
          </div>
        </section>

        {/* SECTION 3: 아웃도어 로그북 (SNS 피드 · 날짜별 캘린더 · 족적 지도) */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-bold tracking-[-0.025em] text-[#131517] sm:text-[24px]">
                아웃도어 로그북
              </h2>
              <p className="mt-0.5 text-[13.5px] text-[#7d828c]">
                날짜별 러닝·등산 추억과 과거 완주 대회를 사진 캘린더와 족적 지도로 기록하고 공유하세요.
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenMyLogbook}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#131517] ring-1 ring-black/[0.08] transition hover:bg-[#f2f4f7]"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>내 캘린더 · 족적</span>
              </button>
              <button
                type="button"
                onClick={onNavigateFeed}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#eceef1] px-3.5 py-1.5 text-xs font-bold text-[#3c4149] transition hover:bg-[#e2e5ea] hover:text-[#131517]"
              >
                <span>피드 전체 보기</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Featured Logbook Entry Banner */}
          <div className="mb-4 flex flex-col items-start justify-between gap-4 rounded-[18px] border border-black/[0.07] bg-white p-5 shadow-[0_1px_3px_rgba(19,21,23,0.03)] sm:flex-row sm:items-center">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-rose-50 text-rose-600">
                <BookOpen className="h-5.5 w-5.5" />
              </div>
              <div className="min-w-0">
                <div className="text-[16px] font-bold text-[#131517]">
                  나의 아웃도어 추억 · 완주 대회 족적 지도
                </div>
                <div className="mt-0.5 text-[13px] text-[#7d828c] tabular-nums">
                  전체 공개 기록 {outdoorLogs.filter((l) => l.visibility === "public").length}개 ·
                  과거 마라톤·트레일 대회 &amp; 100대 명산 스탬프 자동 집계
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenCreateLog()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#131517] px-4 py-2 text-xs font-bold text-white transition hover:bg-black active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>기록 남기기</span>
            </button>
          </div>

          {recentPublicLogs.length > 0 && (
            <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
              {recentPublicLogs.map((log) => {
                const kindMeta = ENTRY_KIND_META[log.entry_kind];
                return (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => onSelectLog(log)}
                    className="group flex items-start gap-3.5 rounded-[14px] p-2 -mx-2 text-left transition hover:bg-white hover:shadow-[0_4px_18px_rgba(19,21,23,0.05)]"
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
                    <div className="min-w-0 flex-1 py-0.5">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#7d828c] tabular-nums">
                        <span
                          className={`rounded px-1.5 py-0.2 text-[10.5px] font-bold ${kindMeta.badgeBg} ${kindMeta.badgeText}`}
                        >
                          {kindMeta.shortLabel}
                        </span>
                        <span>{log.activity_date.replaceAll("-", ".")}</span>
                        <span>·</span>
                        <span className="truncate">{log.user?.display_name || "러너"}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[15px] font-bold tracking-[-0.015em] text-[#131517] group-hover:text-black">
                        {log.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[12px] text-[#7d828c] tabular-nums">
                        <span className="truncate">
                          {log.distance_km ? `${log.distance_km}km` : log.place_name}
                          {log.finish_time_text ? ` · ${log.finish_time_text}` : ""}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-[#8a9099]">
                          <Heart className="h-3 w-3" />
                          {log.likes_user_ids.length}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
