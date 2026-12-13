import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Backpack,
  Bus,
  Car,
  Check,
  Clock,
  Cloud,
  CloudFog,
  CloudRain,
  CloudSnow,
  Compass,
  Copy,
  Download,
  Droplets,
  Heart,
  MapPin,
  Maximize2,
  Mountain,
  Plus,
  Route,
  Share2,
  Sun,
  TrendingUp,
  Wind,
  X,
} from "lucide-react";
import type { CourseData } from "../../types/race";
import type { CommunityEvent } from "../../types/community";
import type { LogPresetInput, OutdoorLog } from "../../types/social";
import {
  DIFFICULTY_META,
  downloadHikingGpx,
  formatEstMinutes,
  type HikingTrail,
} from "../../data/hikingTrails";
import type { SessionTemplatePreset } from "../DashboardHome";
import { ElevationChart } from "../ElevationChart";
import { EventPoster } from "../community/EventPoster";
import { HikingMap } from "./HikingMap";

interface HikingDetailProps {
  trail: HikingTrail;
  course: CourseData;
  isBookmarked: boolean;
  relatedSessions: CommunityEvent[];
  relatedLogs?: OutdoorLog[];
  onToggleBookmark: () => void;
  onClose: () => void;
  onHoverCoursePoint: (
    pt: { lat: number; lng: number; ele: number; km: number } | null
  ) => void;
  onCreateSessionFromTrail: (template: SessionTemplatePreset) => void;
  onSelectSession: (ev: CommunityEvent) => void;
  onSelectLog?: (log: OutdoorLog) => void;
  onCreateLogFromTrail?: (preset: LogPresetInput) => void;
}

interface TrailWeather {
  tempC: number;
  windMs: number;
  code: number;
  daily: { date: string; minC: number; maxC: number; code: number; rainProb: number }[];
}

function describeWeatherCode(code: number): { label: string; icon: React.ReactNode } {
  if (code === 0) return { label: "맑음", icon: <Sun className="h-5 w-5 text-amber-500" /> };
  if (code <= 3) return { label: "구름 조금", icon: <Cloud className="h-5 w-5 text-slate-500" /> };
  if (code <= 48) return { label: "안개·운무", icon: <CloudFog className="h-5 w-5 text-slate-400" /> };
  if (code <= 67 || (code >= 80 && code <= 82))
    return { label: "비", icon: <CloudRain className="h-5 w-5 text-blue-500" /> };
  if (code <= 77 || (code >= 85 && code <= 86))
    return { label: "눈", icon: <CloudSnow className="h-5 w-5 text-sky-500" /> };
  return { label: "흐림", icon: <Cloud className="h-5 w-5 text-slate-500" /> };
}

export const HikingDetail: React.FC<HikingDetailProps> = ({
  trail,
  course,
  isBookmarked,
  relatedSessions,
  relatedLogs = [],
  onToggleBookmark,
  onClose,
  onHoverCoursePoint,
  onCreateSessionFromTrail,
  onSelectSession,
  onSelectLog,
  onCreateLogFromTrail,
}) => {
  const [weather, setWeather] = useState<TrailWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);

  // Local synchronized state for the embedded In-App GPX map & ElevationChart
  const [localHoverPt, setLocalHoverPt] = useState<{
    lat: number;
    lng: number;
    ele: number;
    km: number;
  } | null>(null);
  const [focusedStepIdx, setFocusedStepIdx] = useState<number | null>(null);
  const [fullGpxOpen, setFullGpxOpen] = useState(false);

  const diffMeta = DIFFICULTY_META[trail.difficulty];

  // Reset step focus when switching trail
  useEffect(() => {
    setFocusedStepIdx(null);
    setLocalHoverPt(null);
  }, [trail.id]);

  // Live zero-cost mountain weather via Open-Meteo API
  useEffect(() => {
    let active = true;
    setWeatherLoading(true);
    setWeather(null);

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${trail.lat}&longitude=${trail.lng}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&wind_speed_unit=ms&timezone=Asia%2FSeoul&forecast_days=3`;

    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.current) return;
        const daily = (data.daily?.time || []).slice(0, 3).map((d: string, i: number) => ({
          date: d,
          minC: Math.round(data.daily.temperature_2m_min[i] ?? 0),
          maxC: Math.round(data.daily.temperature_2m_max[i] ?? 0),
          code: Number(data.daily.weather_code[i] ?? 0),
          rainProb: Number(data.daily.precipitation_probability_max?.[i] ?? 0),
        }));
        setWeather({
          tempC: Math.round(data.current.temperature_2m),
          windMs: Math.round(data.current.wind_speed_10m * 10) / 10,
          code: Number(data.current.weather_code ?? 0),
          daily,
        });
      })
      .catch(() => {
        // fail silently
      })
      .finally(() => {
        if (active) setWeatherLoading(false);
      });

    return () => {
      active = false;
    };
  }, [trail.id, trail.lat, trail.lng]);

  const handleHoverPoint = (
    pt: { lat: number; lng: number; ele: number; km: number } | null
  ) => {
    setLocalHoverPt(pt);
    onHoverCoursePoint(pt);
  };

  const handleShare = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("trail", trail.id);
    navigator.clipboard?.writeText(url.toString());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopyTrailhead = () => {
    const text = `${trail.region} ${trail.city} ${trail.trailhead}`;
    navigator.clipboard?.writeText(text);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  const handleOpenSession = () => {
    onCreateSessionFromTrail({
      title:
        trail.type === "trekking"
          ? `${trail.name} 함께 트래킹 세션`
          : `${trail.name} 함께 산행 세션`,
      activity_type: trail.type === "trekking" ? "trekking" : "hiking",
      region: trail.region,
      city: trail.city,
      venue: trail.trailhead,
      lat: trail.lat,
      lng: trail.lng,
      distance_km: trail.distance_km,
      elevation_gain_m: trail.elevation_gain_m,
      pace_or_level: `${trail.difficulty_label} · ${trail.duration_label} (${trail.route_type})`,
      cover_theme: trail.cover_theme,
      description: `${trail.route_name}\n\n${trail.summary}\n\n[들머리] ${trail.trailhead}\n[주차] ${trail.parking_info}\n[준비물] ${trail.gear_tips}`,
    });
  };

  const renderStepTimeline = (compact = false) => (
    <div className="relative pl-1">
      {trail.course_steps.map((step, idx) => {
        const isLast = idx === trail.course_steps.length - 1;
        const isStart = idx === 0 || step.tag === "start";
        const isSummit = step.tag === "summit";
        const isFinish = step.tag === "finish";
        const isFocused = focusedStepIdx === idx;

        const badgeClass = isStart
          ? "bg-[#0d7a48] text-white"
          : isSummit
          ? "bg-[#dc2626] text-white"
          : isFinish
          ? "bg-[#2563eb] text-white"
          : isFocused
          ? "bg-[#131517] text-white"
          : "bg-[#f2f4f7] text-[#3c4149]";

        const badgeText = isStart ? "출발" : isSummit ? "정상" : isFinish ? "도착" : `${idx}`;

        return (
          <div key={`${step.name}-${idx}`} className="relative flex gap-3 pb-3.5 last:pb-0">
            {/* Dashed vertical connector */}
            {!isLast && (
              <div
                aria-hidden="true"
                className="absolute top-6 bottom-0 left-[13px] w-px border-l border-dashed border-black/[0.15]"
              />
            )}

            {/* Step Dot/Badge */}
            <button
              type="button"
              onClick={() => setFocusedStepIdx(isFocused ? null : idx)}
              className={`relative z-10 mt-0.5 flex h-7 shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold shadow-xs ring-2 ring-white transition ${badgeClass}`}
              style={{ minWidth: 28 }}
            >
              {badgeText}
            </button>

            {/* Step Content Card */}
            <button
              type="button"
              onClick={() => setFocusedStepIdx(isFocused ? null : idx)}
              className={`min-w-0 flex-1 rounded-[12px] border px-3 py-2.5 text-left transition ${
                isFocused
                  ? "border-[#2563eb] bg-[#eff6ff]/70 ring-1 ring-[#2563eb]/20"
                  : isSummit
                  ? "border-rose-200/80 bg-rose-50/40 hover:border-rose-300"
                  : "border-black/[0.06] bg-white hover:border-black/[0.15] hover:bg-[#fafbfc]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold text-[#131517]">{step.name}</span>
                  {isFocused && (
                    <span className="rounded bg-[#2563eb] px-1.5 py-0.2 text-[9.5px] font-bold text-white">
                      지도 표시 중
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6b707a] tabular-nums">
                  <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[#131517]">
                    {step.km.toFixed(1)} km
                  </span>
                  <span>{step.ele.toLocaleString()}m</span>
                  <span className="text-[#9aa0a8]">·</span>
                  <span className="text-[#0d7a48]">{formatEstMinutes(step.est_min)}</span>
                </div>
              </div>
              {!compact && (
                <p className="mt-1 text-[12px] leading-relaxed text-[#5f6570]">{step.tip}</p>
              )}
              {compact && (
                <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-[#5f6570]">
                  {step.tip}
                </p>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="flex h-full flex-col bg-white">
        {/* Top Action Bar */}
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="rounded-full p-1.5 text-[#6b707a] transition hover:bg-[#f2f4f7] hover:text-[#131517]"
            >
              <X className="h-4.5 w-4.5" />
            </button>
            {trail.kfs_number ? (
              <span className="rounded-full bg-[#131517] px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                산림청 100대 명산 #{String(trail.kfs_number).padStart(2, "0")}
              </span>
            ) : trail.type === "traverse" ? (
              <span className="rounded-full bg-[#1f3b5c] px-2.5 py-0.5 text-[11px] font-bold text-white">
                국내 대표 종주 코스
              </span>
            ) : (
              <span className="rounded-full bg-[#0d7a48] px-2.5 py-0.5 text-[11px] font-bold text-white">
                트래킹 · 둘레길
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => downloadHikingGpx(trail, course)}
              className="inline-flex items-center gap-1.5 rounded-[9px] border border-black/[0.1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#131517] transition hover:bg-[#f7f8f9]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>GPX 저장</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1 rounded-[9px] border border-black/[0.1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#3c4149] transition hover:bg-[#f7f8f9]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0d7a48]" />
                  <span className="text-[#0d7a48]">복사됨</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  <span>공유</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleBookmark}
              aria-label={isBookmarked ? "찜 해제" : "찜하기"}
              className={`rounded-[9px] border p-1.5 transition ${
                isBookmarked
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-black/[0.1] bg-white text-[#6b707a] hover:text-[#131517]"
              }`}
            >
              <Heart className={`h-4 w-4 ${isBookmarked ? "fill-rose-500 text-rose-500" : ""}`} />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* 1. Mountain Header */}
          <div className="flex items-start gap-4">
            <EventPoster
              activityType={trail.type === "trekking" ? "trekking" : "hiking"}
              coverTheme={trail.cover_theme}
              distanceKm={trail.distance_km}
              region={trail.region}
              footerLabel={`최고 ${trail.max_elevation_m.toLocaleString()}m`}
              size="lg"
            />

            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-[6px] px-2 py-0.5 text-[11px] font-bold ${diffMeta.bg} ${diffMeta.text}`}
                >
                  난이도 {trail.difficulty_label}
                </span>
                <span className="rounded-[6px] bg-[#131517]/[0.06] px-2 py-0.5 text-[11px] font-bold text-[#3c4149]">
                  {trail.route_type}
                </span>
                {trail.badges
                  .filter((b) => b !== "100대 명산")
                  .slice(0, 2)
                  .map((b) => (
                    <span
                      key={b}
                      className="rounded-[6px] bg-[#eef2f7] px-2 py-0.5 text-[11px] font-semibold text-[#1f3b5c]"
                    >
                      {b}
                    </span>
                  ))}
              </div>

              <h2 className="text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#131517]">
                {trail.name}
              </h2>
              <p className="mt-1 text-xs font-medium text-[#6b707a]">{trail.subtitle}</p>
              <p className="mt-1.5 text-[11.5px] font-semibold text-[#3c4149]">
                {trail.region} {trail.city} · 추천 계절 {trail.best_seasons.join(" · ")}
              </p>
            </div>
          </div>

          {/* Reservation Alert (if required e.g. Hallasan, Daeamsan, Jeombongsan) */}
          {trail.reservation_required && (
            <div className="flex items-start gap-2.5 rounded-[12px] border border-amber-200 bg-amber-50/80 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <div className="font-bold">탐방예약제 필수 구간</div>
                <p className="mt-0.5 text-[11.5px]">{trail.reservation_note}</p>
              </div>
            </div>
          )}

          {/* 2. Key 4 Metrics */}
          <div className="grid grid-cols-4 gap-2 tabular-nums">
            <div className="rounded-[12px] border border-black/[0.06] bg-[#f7f8f9] px-3 py-2.5">
              <div className="text-[10.5px] font-medium text-[#7d828c]">총 거리</div>
              <div className="mt-0.5 text-[15px] font-bold text-[#131517]">
                {trail.distance_km} km
              </div>
            </div>
            <div className="rounded-[12px] border border-black/[0.06] bg-[#f7f8f9] px-3 py-2.5">
              <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#7d828c]">
                <TrendingUp className="h-3 w-3 text-[#0d7a48]" />
                <span>누적 상승</span>
              </div>
              <div className="mt-0.5 text-[15px] font-bold text-[#0d7a48]">
                D+{trail.elevation_gain_m}m
              </div>
            </div>
            <div className="rounded-[12px] border border-black/[0.06] bg-[#f7f8f9] px-3 py-2.5">
              <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#7d828c]">
                <Mountain className="h-3 w-3 text-[#4f6c8c]" />
                <span>최고 고도</span>
              </div>
              <div className="mt-0.5 text-[15px] font-bold text-[#131517]">
                {trail.max_elevation_m.toLocaleString()}m
              </div>
            </div>
            <div className="rounded-[12px] border border-black/[0.06] bg-[#f7f8f9] px-3 py-2.5">
              <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#7d828c]">
                <Clock className="h-3 w-3 text-[#7d828c]" />
                <span>소요 시간</span>
              </div>
              <div className="mt-0.5 text-[14px] font-bold text-[#131517]">
                {trail.duration_label.replace("약 ", "")}
              </div>
            </div>
          </div>

          {/* 3. IN-APP INTERACTIVE GPX ROUTE MAP + SYNCED ELEVATION CHART */}
          <div className="space-y-3 rounded-[16px] border border-black/[0.08] bg-[#fafbfc] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#131517]">
                  <Route className="h-4 w-4 text-[#0d7a48]" />
                  <span>앱 내 GPX 코스 지도 &amp; 경사도 고도표</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#7d828c]">
                  지도 핀이나 아래 구간을 클릭하면 위치로 이동하며, 고도표에 마우스를 올리면 GPX 경로 위 실시간 위치가 표시됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFullGpxOpen(true)}
                className="inline-flex items-center gap-1 rounded-[8px] bg-[#131517] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-black"
              >
                <Maximize2 className="h-3 w-3" />
                <span>전체화면 탐색</span>
              </button>
            </div>

            {/* Embedded In-App Apple-style GPX Map */}
            <HikingMap
              mode="course"
              trails={[trail]}
              selectedTrail={trail}
              activeCourse={course}
              hoverCoursePoint={localHoverPt}
              focusedStepIndex={focusedStepIdx}
              onSelectStepIndex={(idx) => setFocusedStepIdx(idx)}
              onExpand={() => setFullGpxOpen(true)}
              className="h-[290px] w-full sm:h-[320px]"
            />

            {/* Synchronized Elevation Chart directly below Map */}
            <ElevationChart
              course={course}
              isTrail={trail.type !== "trekking"}
              onHoverPoint={handleHoverPoint}
            />
          </div>

          {/* 4. DETAILED RECOMMENDED COURSE STEP-BY-STEP GUIDE */}
          <div className="rounded-[16px] border border-black/[0.08] bg-white p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-[6px] bg-[#0d7a48] px-2 py-0.5 text-[10.5px] font-bold text-white">
                    권장 코스 상세 안내
                  </span>
                  <span className="text-[11px] font-semibold text-[#7d828c]">
                    {trail.course_steps.length}개 핵심 구간 · 클릭 시 지도 연동
                  </span>
                </div>
                <h3 className="mt-1.5 text-[15px] font-bold tracking-[-0.015em] text-[#131517]">
                  {trail.route_name}
                </h3>
              </div>
              {focusedStepIdx != null && (
                <button
                  type="button"
                  onClick={() => setFocusedStepIdx(null)}
                  className="rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-semibold text-[#3c4149] hover:bg-[#e5e8ee]"
                >
                  전체 코스 보기
                </button>
              )}
            </div>

            <p className="text-[12.5px] leading-relaxed text-[#4f5560]">{trail.summary}</p>

            {/* Step-by-Step Interactive Course Timeline */}
            {renderStepTimeline(false)}

            {/* Alternative / Shorter Course Tip */}
            {trail.alt_course && (
              <div className="rounded-[11px] border border-indigo-100 bg-indigo-50/55 px-3.5 py-2.5 text-[12px] leading-relaxed text-indigo-950">
                <span className="font-bold text-indigo-700">대안 · 연계 코스 팁 · </span>
                <span>{trail.alt_course}</span>
              </div>
            )}
          </div>

          {/* 5. Trailhead · Parking · Transit · Facilities · Gear Guide */}
          <div className="rounded-[14px] border border-black/[0.08] bg-[#f7f8f9]/65 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#131517]">
                들머리 · 교통 · 장비 &amp; 안전 체크리스트
              </div>
              <button
                type="button"
                onClick={handleCopyTrailhead}
                className="inline-flex items-center gap-1 rounded-[7px] bg-white px-2.5 py-1 text-[11px] font-bold text-[#3c4149] ring-1 ring-black/[0.08] transition hover:text-[#131517]"
              >
                {copiedAddr ? (
                  <>
                    <Check className="h-3 w-3 text-[#0d7a48]" />
                    <span className="text-[#0d7a48]">들머리 복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>들머리 복사</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-[#3c4149]">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0d7a48]" />
                <div>
                  <span className="font-bold text-[#131517]">들머리 / 날머리: </span>
                  {trail.region} {trail.city} · {trail.trailhead}
                  {trail.exit_point && trail.exit_point !== trail.trailhead
                    ? ` → ${trail.exit_point}`
                    : " (원점 복귀)"}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Car className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4f6c8c]" />
                <div>
                  <span className="font-bold text-[#131517]">주차: </span>
                  {trail.parking_info}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Bus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <div>
                  <span className="font-bold text-[#131517]">대중교통: </span>
                  {trail.transit_info}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Droplets className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
                <div>
                  <span className="font-bold text-[#131517]">화장실 · 식수: </span>
                  {trail.facilities_info}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Backpack className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                <div>
                  <span className="font-bold text-[#131517]">장비 · 안전 팁: </span>
                  {trail.gear_tips}
                </div>
              </div>
            </div>
          </div>

          {/* 6. Live Trailhead Weather & 3-Day Forecast (Open-Meteo) */}
          <div className="rounded-[14px] border border-black/[0.08] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-xs font-bold text-[#131517]">실시간 산행지 기상 · 3일 예보</div>
              <span className="text-[11px] font-medium text-[#7d828c]">
                들머리({trail.trailhead}) 기준
              </span>
            </div>

            {weatherLoading ? (
              <div className="py-4 text-center text-xs text-[#7d828c]">
                산행지 실시간 기상을 불러오는 중...
              </div>
            ) : weather ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-[11px] bg-[#f7f8f9] px-3.5 py-2.5">
                  <div className="flex items-center gap-3">
                    {describeWeatherCode(weather.code).icon}
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-[20px] font-extrabold text-[#131517] tabular-nums">
                          {weather.tempC}°C
                        </span>
                        <span className="text-xs font-bold text-[#3c4149]">
                          {describeWeatherCode(weather.code).label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#7d828c]">
                        정상부({trail.max_elevation_m.toLocaleString()}m)는 약{" "}
                        {Math.max(1, Math.round((trail.elevation_gain_m / 100) * 0.6))}°C 더 낮음
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#5f6570] tabular-nums">
                    <Wind className="h-3.5 w-3.5" />
                    <span>{weather.windMs} m/s</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {weather.daily.map((d, i) => {
                    const label = i === 0 ? "오늘" : i === 1 ? "내일" : d.date.slice(5).replace("-", "/");
                    return (
                      <div
                        key={d.date}
                        className="rounded-[10px] border border-black/[0.05] bg-[#fafbfc] px-2.5 py-2 text-center"
                      >
                        <div className="text-[11px] font-bold text-[#5f6570]">{label}</div>
                        <div className="my-1 flex justify-center">
                          {describeWeatherCode(d.code).icon}
                        </div>
                        <div className="text-xs font-bold text-[#131517] tabular-nums">
                          {d.minC}° / {d.maxC}°
                        </div>
                        <div className="text-[10.5px] font-medium text-blue-600 tabular-nums">
                          강수 {d.rainProb}%
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="py-3 text-center text-xs text-[#8a9099]">
                현재 기상 정보를 불러올 수 없습니다.
              </div>
            )}
          </div>

          {/* 7. Related Live Community Sessions */}
          {relatedSessions.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#131517]">
                이 지역에서 열리는 하이킹 · 트래킹 세션 ({relatedSessions.length})
              </div>
              <div className="space-y-2">
                {relatedSessions.slice(0, 3).map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectSession(ev)}
                    className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-black/[0.07] bg-white px-3.5 py-2.5 text-left transition hover:border-black/[0.16] hover:bg-[#f7f8f9]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-bold text-[#131517]">{ev.title}</div>
                      <div className="mt-0.5 truncate text-[11.5px] text-[#7d828c]">
                        {ev.venue} · {ev.rsvps.filter((r) => r.status === "confirmed").length}/
                        {ev.capacity}명 참여 중
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#131517] px-2.5 py-1 text-[11px] font-bold text-white">
                      보기
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Community Outdoor Logs for this Mountain / Trail */}
          <div className="rounded-[14px] border border-black/[0.07] bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#131517]">
                이 코스를 다녀온 러너들의 기록 ({relatedLogs.length})
              </div>
              {onCreateLogFromTrail && (
                <button
                  type="button"
                  onClick={() =>
                    onCreateLogFromTrail({
                      entry_kind: "mountain",
                      activity_type: trail.type === "trekking" ? "trekking" : "hiking",
                      title: `${trail.name} 완등 기록`,
                      region: trail.region,
                      city: trail.city,
                      place_name: trail.name,
                      lat: trail.lat,
                      lng: trail.lng,
                      distance_km: trail.distance_km,
                      elevation_gain_m: trail.elevation_gain_m,
                      linked_trail_id: trail.id,
                      cover_theme: trail.cover_theme,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                >
                  <Plus className="h-3 w-3" />
                  <span>내 완등 기록 남기기</span>
                </button>
              )}
            </div>
            {relatedLogs.length === 0 ? (
              <p className="text-xs text-[#8a9099]">
                아직 이 코스의 완주 기록이 없습니다. 첫 번째 산행·트래킹 추억과 스탬프를 남겨보세요!
              </p>
            ) : (
              <div className="space-y-2">
                {relatedLogs.slice(0, 4).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onSelectLog?.(l)}
                    className="flex w-full items-center gap-2.5 rounded-[10px] border border-black/[0.06] bg-[#fafbfc] p-2 text-left transition hover:border-black/20 hover:bg-white"
                  >
                    <EventPoster
                      activityType={l.activity_type}
                      coverTheme={l.cover_theme}
                      coverImageUrl={l.photos[0] || null}
                      footerLabel={l.activity_date.slice(5)}
                      distanceKm={l.distance_km}
                      region={l.region}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-[#131517]">{l.title}</div>
                      <div className="mt-0.5 text-[11px] text-[#7d828c] tabular-nums">
                        {l.user?.display_name || "러너"} · {l.activity_date}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Primary CTA */}
        <div className="border-t border-black/[0.06] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={handleOpenSession}
            className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-[#131517] py-3 text-[13.5px] font-bold text-white shadow-sm transition hover:bg-black active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" />
            <span>
              {trail.type === "trekking"
                ? "이 코스로 트래킹 세션 열기"
                : "이 코스로 하이킹 세션 열기"}
            </span>
          </button>
        </div>
      </div>

      {/* FULLSCREEN IN-APP GPX EXPLORER MODAL (Map + Elevation + Step Guide Side-by-Side!) */}
      {fullGpxOpen && (
        <div className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/60 p-2 backdrop-blur-xs sm:p-5">
          <div className="flex h-[94dvh] w-full max-w-[1360px] flex-col overflow-hidden rounded-[20px] bg-white shadow-2xl">
            {/* Fullscreen Modal Header */}
            <div className="flex items-center justify-between border-b border-black/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#131517] text-white">
                  <Compass className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-bold text-[#131517]">
                      {trail.name}
                    </span>
                    <span className="hidden rounded bg-[#e4f5ec] px-2 py-0.5 text-[10.5px] font-bold text-[#0d7a48] sm:inline">
                      {trail.route_type} · {trail.distance_km}km · D+{trail.elevation_gain_m}m
                    </span>
                  </div>
                  <div className="truncate text-xs text-[#6b707a]">{trail.route_name}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadHikingGpx(trail, course)}
                  className="inline-flex items-center gap-1.5 rounded-[9px] border border-black/[0.1] bg-white px-3 py-1.5 text-xs font-bold text-[#131517] hover:bg-[#f2f4f7]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>GPX 다운로드</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFullGpxOpen(false)}
                  aria-label="전체화면 닫기"
                  className="rounded-full p-1.5 text-[#6b707a] transition hover:bg-[#f2f4f7] hover:text-[#131517]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Fullscreen Split Body: Big Interactive GPX Map (Left) + Elevation & Steps (Right) */}
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
              <div className="relative min-h-[340px] flex-1 p-3 lg:p-4">
                <HikingMap
                  mode="course"
                  trails={[trail]}
                  selectedTrail={trail}
                  activeCourse={course}
                  hoverCoursePoint={localHoverPt}
                  focusedStepIndex={focusedStepIdx}
                  onSelectStepIndex={(idx) => setFocusedStepIdx(idx)}
                  className="h-full w-full"
                />
              </div>

              <div className="flex w-full flex-col border-t border-black/[0.07] bg-[#fafbfc] lg:w-[430px] lg:border-t-0 lg:border-l">
                <div className="border-b border-black/[0.06] bg-white p-3.5">
                  <ElevationChart
                    course={course}
                    isTrail={trail.type !== "trekking"}
                    onHoverPoint={handleHoverPoint}
                  />
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#131517]">
                      구간별 권장 코스 가이드 ({trail.course_steps.length}구간)
                    </span>
                    {focusedStepIdx != null && (
                      <button
                        type="button"
                        onClick={() => setFocusedStepIdx(null)}
                        className="text-[11px] font-semibold text-[#2563eb] hover:underline"
                      >
                        전체 보기
                      </button>
                    )}
                  </div>
                  {renderStepTimeline(true)}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
