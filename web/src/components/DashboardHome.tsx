import React, { useMemo } from "react";
import { ArrowRight, Map as MapIcon, Plus } from "lucide-react";
import type { RaceEdition } from "../types/race";
import {
  ACTIVITY_META,
  type ActivityType,
  type CommunityEvent,
  type UserProfile,
} from "../types/community";
import type { OutdoorLog } from "../types/social";
import { isStrictlyOpenNow } from "../utils/raceUtils";
import { KFS_100_COUNT, TRAVERSE_COUNT, TREKKING_COUNT } from "../data/hikingTrails";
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
  currentUser: UserProfile | null;
  onNavigateSessions: () => void;
  onNavigateMyOutdoorMap: () => void;
  onNavigateRoadRaces: () => void;
  onNavigateTrailRaces: () => void;
  onNavigateHiking: () => void;
  onNavigateTrekking: () => void;
  onSelectSession: (ev: CommunityEvent) => void;
  onOpenCreateSession: (template?: SessionTemplatePreset) => void;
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
  currentUser,
  onNavigateSessions,
  onNavigateMyOutdoorMap,
  onNavigateRoadRaces,
  onNavigateTrailRaces,
  onNavigateHiking,
  onNavigateTrekking,
  onSelectSession,
  onOpenCreateSession,
}) => {
  const activeSessions = useMemo(
    () => events.filter((e) => e.status !== "cancelled"),
    [events]
  );

  const myMapStats = useMemo(() => {
    if (!currentUser) return null;
    const mine = outdoorLogs.filter((l) => l.user_id === currentUser.id);
    return {
      total: mine.length,
      races: mine.filter((l) => l.entry_kind === "race").length,
      mountains: new Set(mine.map((l) => l.linked_trail_id).filter(Boolean)).size,
    };
  }, [outdoorLogs, currentUser]);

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
    <div className="w-full bg-[#f6f5f1] text-[#171816]">
      {/* =====================================================================
          1. BACK TO RAW — RAW STONE & CONTOUR EDITORIAL HERO (Option 1)
      ===================================================================== */}
      <section className="btr-contour-bg relative overflow-hidden border-b border-[#171816]/[0.09] bg-[#f6f5f1] px-5 pt-16 pb-20 sm:pt-24 sm:pb-24">
        <div className="relative z-10 mx-auto max-w-[600px] text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#171816]/[0.09] bg-[#fdfcfa] px-3.5 py-1.5 text-[11px] font-bold tracking-[0.06em] text-[#686a65] uppercase shadow-[0_1px_2px_rgba(23,24,22,0.03)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2d4239]" />
            <span>BACK TO RAW · MOVE TIME OUTSIDE</span>
          </div>

          <h1 className="text-[40px] font-extrabold leading-[1.16] tracking-[-0.035em] text-[#171816] sm:text-[56px]">
            <span className="block">함께 달리는 세션</span>
            <span className="relative mt-1 inline-block">
              <span
                className="relative z-10 bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    "linear-gradient(95deg, #1b4332 0%, #2d6a4f 46%, #c85a32 100%)",
                }}
              >
                나가자 밖으로
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 260 14"
                fill="none"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -bottom-1 left-0 h-[10px] w-full sm:-bottom-1.5 sm:h-[12px]"
              >
                <path
                  d="M3 10.5C68 3.5 186 2.5 257 9.5"
                  stroke="#c85a32"
                  strokeOpacity="0.42"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-[480px] break-keep text-[15px] leading-[1.65] font-medium text-[#686a65] sm:text-[16px]">
            걷고, 달리고, 오르고! 러닝 세션부터 대회, 하이킹·트래킹, 나만의 아웃도어 지도까지.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => onOpenCreateSession()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2d4239] px-6 py-3 text-[14px] font-bold text-white shadow-[0_8px_22px_rgba(45,66,57,0.22)] transition hover:bg-[#1e3028] active:scale-95"
            >
              <Plus className="h-4 w-4" />
              <span>첫 세션 만들기</span>
            </button>

            <button
              type="button"
              onClick={onNavigateSessions}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#171816]/[0.1] bg-[#fdfcfa] px-5 py-3 text-[14px] font-semibold text-[#686a65] transition hover:border-[#2d4239]/30 hover:text-[#171816]"
            >
              <span>세션 탐색</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. STREAMLINED DASHBOARD BODY (추천 세션 + 카테고리별 탐색)
      ===================================================================== */}
      <div className="mx-auto max-w-[920px] space-y-12 px-5 py-11 sm:py-14">
        {/* SECTION 1: 추천 세션 */}
        <section>
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[21px] font-bold tracking-[-0.025em] text-[#171816] sm:text-[23px]">
                추천 세션
              </h2>
              <p className="mt-0.5 text-[13.5px] text-[#686a65]">
                지금 바로 참여하거나 직접 열 수 있는 야외 세션
              </p>
            </div>

            <button
              type="button"
              onClick={onNavigateSessions}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#eceae3] px-3.5 py-1.5 text-xs font-bold text-[#171816] transition hover:bg-[#e1ded4]"
            >
              <span>전체 보기</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeSessions.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {activeSessions.slice(0, 6).map((ev) => {
                const meta = ACTIVITY_META[ev.activity_type];
                const confirmed = ev.rsvps.filter((r) => r.status === "confirmed").length;
                const spotsLeft = Math.max(0, ev.capacity - confirmed);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectSession(ev)}
                    className="group flex items-center gap-3.5 rounded-[16px] border border-[#171816]/[0.09] bg-[#fdfcfa] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#2d4239]/35 hover:shadow-[0_8px_24px_rgba(23,24,22,0.06)]"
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
                      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#686a65] tabular-nums">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                        >
                          {meta.shortLabel}
                        </span>
                        <span>{formatCompactSessionDate(ev.start_at)}</span>
                      </div>
                      <div className="mt-1 truncate text-[15px] font-bold tracking-[-0.015em] text-[#171816] group-hover:text-[#2d4239]">
                        {ev.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-[#686a65]">
                        <span className="truncate">
                          {ev.region} · {ev.venue}
                        </span>
                        <span>·</span>
                        <span className="shrink-0 font-semibold text-[#2d4239] tabular-nums">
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
                    className="group flex items-center gap-3.5 rounded-[16px] border border-[#171816]/[0.09] bg-[#fdfcfa] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#2d4239]/35 hover:shadow-[0_8px_22px_rgba(23,24,22,0.06)]"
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
                          className={`rounded px-1.5 py-0.5 ${meta.badgeBg} ${meta.badgeText}`}
                        >
                          {meta.label}
                        </span>
                        <span className="font-medium text-[#686a65]">클릭해 바로 열기</span>
                      </div>
                      <div className="mt-1 truncate text-[14.5px] font-bold text-[#171816] group-hover:text-[#2d4239]">
                        {tpl.title}
                      </div>
                      <div className="mt-0.5 truncate text-[12px] text-[#686a65]">
                        {tpl.region} {tpl.city} · {tpl.venue}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 2: 카테고리별 탐색 (Raw Stone & Contour Editorial Hub) */}
        <section>
          <div className="mb-5">
            <h2 className="text-[21px] font-bold tracking-[-0.025em] text-[#171816] sm:text-[23px]">
              카테고리별 탐색
            </h2>
            <p className="mt-0.5 text-[13.5px] text-[#686a65]">
              오늘의 시간을 보낼 아웃도어 카테고리를 선택해 보세요.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {/* 1. 나의 아웃도어 지도 (Full-width featured bar above 2x2 outdoor categories) */}
            <button
              type="button"
              onClick={onNavigateMyOutdoorMap}
              className="group flex items-center justify-between gap-4 rounded-[16px] border border-[#171816]/[0.09] bg-[#fdfcfa] p-5 text-left transition hover:-translate-y-0.5 hover:border-[#2d4239]/40 hover:shadow-[0_10px_28px_rgba(23,24,22,0.06)] sm:col-span-2"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#2d4239] text-white shadow-xs">
                  <MapIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[16px] font-bold text-[#171816] group-hover:text-[#2d4239]">
                    나의 아웃도어 지도
                  </div>
                  <div className="mt-0.5 text-[13px] text-[#686a65] tabular-nums">
                    {myMapStats && myMapStats.total > 0
                      ? `내 기록 ${myMapStats.total}개 · 완주 대회 ${myMapStats.races}회 · 명산 ${myMapStats.mountains}곳`
                      : "날짜별 러닝·등산·과거 대회 기록 & 나만의 족적 지도"}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#686a65] transition group-hover:translate-x-0.5 group-hover:text-[#2d4239]" />
            </button>

            {/* 2. 로드러닝 대회 */}
            <button
              type="button"
              onClick={onNavigateRoadRaces}
              className="group flex items-center justify-between gap-4 rounded-[16px] border border-[#171816]/[0.09] bg-[#fdfcfa] p-5 text-left transition hover:-translate-y-0.5 hover:border-[#2d4239]/35 hover:shadow-[0_10px_28px_rgba(23,24,22,0.06)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#eceae3] text-[12px] font-extrabold text-[#171816] tabular-nums transition group-hover:bg-[#2d4239] group-hover:text-white">
                  01
                </div>
                <div className="min-w-0">
                  <div className="text-[15.5px] font-bold text-[#171816] group-hover:text-[#2d4239]">
                    로드러닝 대회
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-[#686a65] tabular-nums">
                    총 {raceStats.roadTotal}개 대회 · 지금 신청 가능 {raceStats.roadOpenCount}개
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#686a65] transition group-hover:translate-x-0.5 group-hover:text-[#2d4239]" />
            </button>

            {/* 3. 트레일러닝 대회 */}
            <button
              type="button"
              onClick={onNavigateTrailRaces}
              className="group flex items-center justify-between gap-4 rounded-[16px] border border-[#171816]/[0.09] bg-[#fdfcfa] p-5 text-left transition hover:-translate-y-0.5 hover:border-[#2d4239]/35 hover:shadow-[0_10px_28px_rgba(23,24,22,0.06)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#eceae3] text-[12px] font-extrabold text-[#171816] tabular-nums transition group-hover:bg-[#2d4239] group-hover:text-white">
                  02
                </div>
                <div className="min-w-0">
                  <div className="text-[15.5px] font-bold text-[#171816] group-hover:text-[#2d4239]">
                    트레일러닝 대회
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-[#686a65] tabular-nums">
                    총 {raceStats.trailTotal}개 대회 · 지금 신청 가능 {raceStats.trailOpenCount}개
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#686a65] transition group-hover:translate-x-0.5 group-hover:text-[#2d4239]" />
            </button>

            {/* 4. 하이킹 (100대 명산 · 종주) */}
            <button
              type="button"
              onClick={onNavigateHiking}
              className="group flex items-center justify-between gap-4 rounded-[16px] border border-[#171816]/[0.09] bg-[#fdfcfa] p-5 text-left transition hover:-translate-y-0.5 hover:border-[#2d4239]/35 hover:shadow-[0_10px_28px_rgba(23,24,22,0.06)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#eceae3] text-[12px] font-extrabold text-[#171816] tabular-nums transition group-hover:bg-[#2d4239] group-hover:text-white">
                  03
                </div>
                <div className="min-w-0">
                  <div className="text-[15.5px] font-bold text-[#171816] group-hover:text-[#2d4239]">
                    하이킹
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-[#686a65] tabular-nums">
                    100대 명산 {KFS_100_COUNT} · 국내 종주 {TRAVERSE_COUNT} (총{" "}
                    {KFS_100_COUNT + TRAVERSE_COUNT}개 GPX)
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#686a65] transition group-hover:translate-x-0.5 group-hover:text-[#2d4239]" />
            </button>

            {/* 5. 트래킹 (둘레길 · 국가숲길 · 해안 · 섬길) */}
            <button
              type="button"
              onClick={onNavigateTrekking}
              className="group flex items-center justify-between gap-4 rounded-[16px] border border-[#171816]/[0.09] bg-[#fdfcfa] p-5 text-left transition hover:-translate-y-0.5 hover:border-[#2d4239]/35 hover:shadow-[0_10px_28px_rgba(23,24,22,0.06)]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#eceae3] text-[12px] font-extrabold text-[#171816] tabular-nums transition group-hover:bg-[#2d4239] group-hover:text-white">
                  04
                </div>
                <div className="min-w-0">
                  <div className="text-[15.5px] font-bold text-[#171816] group-hover:text-[#2d4239]">
                    트래킹
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-[#686a65] tabular-nums">
                    국가숲길 · 둘레길 · 해안 · 섬길 총 {TREKKING_COUNT}개 GPX
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#686a65] transition group-hover:translate-x-0.5 group-hover:text-[#2d4239]" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
