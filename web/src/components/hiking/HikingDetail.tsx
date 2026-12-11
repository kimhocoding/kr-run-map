import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bus,
  Car,
  Check,
  Clock,
  Cloud,
  CloudRain,
  CloudSnow,
  Download,
  Heart,
  MapPin,
  Mountain,
  Navigation,
  Plus,
  Share2,
  Sun,
  TrendingUp,
  Users,
  Wind,
  X,
} from "lucide-react";
import type { CourseData } from "../../types/race";
import type { CommunityEvent } from "../../types/community";
import {
  DIFFICULTY_META,
  downloadHikingGpx,
  type HikingTrail,
} from "../../data/hikingTrails";
import type { SessionTemplatePreset } from "../DashboardHome";
import { ElevationChart } from "../ElevationChart";
import { EventPoster } from "../community/EventPoster";

interface HikingDetailProps {
  trail: HikingTrail;
  course: CourseData;
  relatedSessions: CommunityEvent[];
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onHoverCoursePoint: (pt: { lat: number; lng: number; ele: number; km: number } | null) => void;
  onOpenCreateSession: (template: SessionTemplatePreset) => void;
  onSelectSession: (ev: CommunityEvent) => void;
  onClose: () => void;
}

interface LiveWeather {
  temp: number;
  wind: number;
  code: number;
  daily: { date: string; max: number; min: number; rainProb: number; code: number }[];
}

function weatherDesc(code: number): { label: string; kind: "sun" | "cloud" | "rain" | "snow" } {
  if (code <= 1) return { label: "맑음", kind: "sun" };
  if (code <= 3 || code === 45 || code === 48) return { label: "구름/흐림", kind: "cloud" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "눈", kind: "snow" };
  return { label: "비/소나기", kind: "rain" };
}

const WeatherIcon: React.FC<{ kind: "sun" | "cloud" | "rain" | "snow"; className?: string }> = ({
  kind,
  className = "h-4 w-4",
}) => {
  if (kind === "sun") return <Sun className={`${className} text-amber-500`} />;
  if (kind === "snow") return <CloudSnow className={`${className} text-sky-500`} />;
  if (kind === "rain") return <CloudRain className={`${className} text-blue-600`} />;
  return <Cloud className={`${className} text-[#7d828c]`} />;
};

export const HikingDetail: React.FC<HikingDetailProps> = ({
  trail,
  course,
  relatedSessions,
  isBookmarked,
  onToggleBookmark,
  onHoverCoursePoint,
  onOpenCreateSession,
  onSelectSession,
  onClose,
}) => {
  const [weather, setWeather] = useState<LiveWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const diffMeta = DIFFICULTY_META[trail.difficulty];

  // Fetch live zero-cost Open-Meteo trailhead weather
  useEffect(() => {
    let active = true;
    setWeatherLoading(true);
    setWeather(null);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${trail.lat}&longitude=${trail.lng}` +
      `&current=temperature_2m,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=Asia%2FSeoul&forecast_days=3`;

    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.current) return;
        const daily = (data.daily?.time || []).map((dt: string, i: number) => ({
          date: dt.slice(5).replace("-", "/"),
          max: Math.round(data.daily.temperature_2m_max?.[i] ?? 0),
          min: Math.round(data.daily.temperature_2m_min?.[i] ?? 0),
          rainProb: Math.round(data.daily.precipitation_probability_max?.[i] ?? 0),
          code: data.daily.weather_code?.[i] ?? 0,
        }));
        setWeather({
          temp: Math.round(data.current.temperature_2m),
          wind: Number(((data.current.wind_speed_10m ?? 0) / 3.6).toFixed(1)), // km/h -> m/s
          code: data.current.weather_code ?? 0,
          daily,
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setWeatherLoading(false);
      });
    return () => {
      active = false;
    };
  }, [trail.id, trail.lat, trail.lng]);

  const handleShare = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("race");
    url.searchParams.delete("meetup");
    url.searchParams.set("trail", trail.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCreateSessionFromTrail = () => {
    onOpenCreateSession({
      title: `${trail.name.split("(")[0].trim()} 함께 ${
        trail.type === "trekking" ? "트래킹" : "하이킹"
      } 세션`,
      activity_type: trail.type === "trekking" ? "trekking" : "hiking",
      region: trail.region,
      city: trail.city,
      venue: trail.trailhead,
      lat: trail.lat,
      lng: trail.lng,
      distance_km: trail.distance_km,
      elevation_gain_m: trail.elevation_gain_m,
      pace_or_level: `${trail.difficulty_label} · ${trail.duration_label}`,
      cover_theme: trail.cover_theme,
      description: `${trail.summary}\n\n[주차] ${trail.parking_info}\n[대중교통] ${trail.transit_info}`,
    });
  };

  const naverMapUrl = `https://map.naver.com/p/search/${encodeURIComponent(
    `${trail.region} ${trail.city} ${trail.trailhead}`
  )}`;

  return (
    <div className="flex h-full flex-col bg-[#f7f8f9] text-[#131517]">
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between border-b border-black/[0.07] bg-white px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] text-[#5f6570] transition hover:bg-[#eceef1] hover:text-[#131517]"
          aria-label="닫기"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => downloadHikingGpx(trail, course)}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[#eceef1] px-2.5 text-xs font-semibold text-[#3c4149] hover:bg-[#e2e5ea]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>GPX</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[#eceef1] px-2.5 text-xs font-semibold text-[#3c4149] hover:bg-[#e2e5ea]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0d7a48]" />
                <span>복사됨</span>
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
            onClick={() => onToggleBookmark(trail.id)}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-[8px] transition ${
              isBookmarked
                ? "bg-rose-50 text-rose-500"
                : "bg-[#eceef1] text-[#3c4149] hover:bg-[#e2e5ea]"
            }`}
            title={isBookmarked ? "찜 해제" : "코스 찜하기"}
          >
            <Heart className={`h-3.5 w-3.5 ${isBookmarked ? "fill-rose-500" : ""}`} />
          </button>
        </div>
      </div>

      {/* Scrollable Sheet Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {/* 1. Header */}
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
              {trail.badges.slice(0, 2).map((b) => (
                <span
                  key={b}
                  className="rounded-[6px] bg-[#eef2f7] px-2 py-0.5 text-[11px] font-semibold text-[#1f3b5c]"
                >
                  {b}
                </span>
              ))}
            </div>

            <h2 className="text-[19px] font-bold leading-snug tracking-[-0.02em] text-[#131517]">
              {trail.name}
            </h2>
            <p className="mt-1 text-xs font-medium text-[#6b707a]">{trail.subtitle}</p>
          </div>
        </div>

        {/* Reservation Alert (if required e.g. Hallasan, Nogodan) */}
        {trail.reservation_required && trail.reservation_note && (
          <div className="flex items-start gap-2 rounded-[12px] border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <div className="font-bold">탐방 예약제 필수 구간</div>
              <p className="mt-0.5 text-[11.5px] opacity-90">{trail.reservation_note}</p>
            </div>
          </div>
        )}

        {/* 2. Key Mountain Metrics */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-[12px] border border-black/[0.06] bg-white p-2.5">
            <div className="text-[10.5px] font-semibold text-[#8a9099]">총 거리</div>
            <div className="mt-0.5 text-[15px] font-bold tabular-nums text-[#131517]">
              {trail.distance_km} km
            </div>
          </div>
          <div className="rounded-[12px] border border-black/[0.06] bg-white p-2.5">
            <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#8a9099]">
              <TrendingUp className="h-3 w-3 text-[#0d7a48]" />
              <span>누적 상승</span>
            </div>
            <div className="mt-0.5 text-[15px] font-bold tabular-nums text-[#0d7a48]">
              D+{trail.elevation_gain_m}m
            </div>
          </div>
          <div className="rounded-[12px] border border-black/[0.06] bg-white p-2.5">
            <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#8a9099]">
              <Mountain className="h-3 w-3" />
              <span>최고 고도</span>
            </div>
            <div className="mt-0.5 text-[15px] font-bold tabular-nums text-[#131517]">
              {trail.max_elevation_m.toLocaleString()}m
            </div>
          </div>
          <div className="rounded-[12px] border border-black/[0.06] bg-white p-2.5">
            <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#8a9099]">
              <Clock className="h-3 w-3" />
              <span>소요 시간</span>
            </div>
            <div className="mt-0.5 text-[14px] font-bold text-[#131517]">
              {trail.duration_label.replace("약 ", "")}
            </div>
          </div>
        </div>

        {/* 3. Live Trailhead Weather (Open-Meteo Real-Time!) */}
        <div className="rounded-[14px] border border-black/[0.07] bg-white p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#3c4149]">실시간 산행지 기상 · 3일 예보</h3>
            <span className="text-[10.5px] font-medium text-[#8a9099]">
              추천 계절: {trail.best_seasons.join(" · ")}
            </span>
          </div>

          {weatherLoading ? (
            <div className="py-3 text-center text-xs text-[#8a9099]">실시간 기상 조회 중...</div>
          ) : weather ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-[10px] bg-[#f7f8f9] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <WeatherIcon kind={weatherDesc(weather.code).kind} className="h-6 w-6" />
                  <div>
                    <div className="text-lg font-extrabold leading-none tabular-nums text-[#131517]">
                      {weather.temp}°C{" "}
                      <span className="text-xs font-semibold text-[#5f6570]">
                        {weatherDesc(weather.code).label}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7d828c]">
                      들머리({trail.trailhead}) 기준 · 정상부는 약{" "}
                      {Math.max(2, Math.round((trail.max_elevation_m - course.min_elevation_m) / 160))}
                      °C 더 낮음
                    </div>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#5f6570] tabular-nums">
                  <Wind className="h-3.5 w-3.5 text-[#8a9099]" />
                  <span>{weather.wind} m/s</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                {weather.daily.map((d, idx) => {
                  const info = weatherDesc(d.code);
                  return (
                    <div
                      key={d.date}
                      className="rounded-[10px] border border-black/[0.05] bg-[#fafbfc] px-2 py-2"
                    >
                      <div className="text-[10.5px] font-bold text-[#6b707a]">
                        {idx === 0 ? "오늘" : idx === 1 ? "내일" : d.date}
                      </div>
                      <div className="my-1 flex justify-center">
                        <WeatherIcon kind={info.kind} className="h-4 w-4" />
                      </div>
                      <div className="font-bold tabular-nums text-[#131517]">
                        {d.min}° / {d.max}°
                      </div>
                      <div className="text-[10px] font-medium text-[#1d63dc] tabular-nums">
                        강수 {d.rainProb}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#8a9099]">기상 정보를 불러오지 못했습니다.</div>
          )}
        </div>

        {/* 4. Interactive Grade-Colored Elevation Profile (Synced with Map!) */}
        <div className="rounded-[14px] border border-black/[0.07] bg-white p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#3c4149]">경사도 고도표 & 구간 안내</h3>
            <span className="text-[10.5px] font-medium text-[#8a9099]">
              차트 위에 마우스를 올리면 지도에 위치 표시
            </span>
          </div>
          <ElevationChart
            course={course}
            isTrail={trail.type === "mountain"}
            onHoverPoint={onHoverCoursePoint}
          />
        </div>

        {/* 5. Trailhead / Parking / Transit Guide */}
        <div className="rounded-[14px] border border-black/[0.07] bg-white p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#3c4149]">들머리 · 주차 · 대중교통</h3>
            <a
              href={naverMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#1d63dc] hover:underline"
            >
              <Navigation className="h-3 w-3" />
              <span>네이버 지도 길찾기</span>
            </a>
          </div>

          <div className="space-y-2 text-[#4b525c]">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a9099]" />
              <div>
                <span className="font-bold text-[#131517]">들머리:</span> {trail.region}{" "}
                {trail.city} · {trail.trailhead}
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Car className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a9099]" />
              <div>
                <span className="font-bold text-[#131517]">주차:</span> {trail.parking_info}
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Bus className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a9099]" />
              <div>
                <span className="font-bold text-[#131517]">대중교통:</span> {trail.transit_info}
              </div>
            </div>
          </div>

          <p className="border-t border-black/[0.05] pt-2.5 leading-relaxed text-[#4b525c]">
            {trail.summary}
          </p>
        </div>

        {/* 6. Direct Connection to Live Sessions! */}
        <div className="rounded-[14px] border border-black/[0.08] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-[#131517]">
              <Users className="h-3.5 w-3.5 text-[#0d7a48]" />
              <span>이 지역 함께 오르는 세션</span>
            </h3>
            <span className="text-[11px] font-semibold text-[#8a9099]">
              {relatedSessions.length}개 진행 중
            </span>
          </div>

          {relatedSessions.length > 0 && (
            <div className="space-y-2">
              {relatedSessions.slice(0, 3).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectSession(ev)}
                  className="flex w-full items-center justify-between rounded-[10px] border border-black/[0.07] bg-[#f7f8f9] px-3 py-2 text-left text-xs transition hover:border-black/20 hover:bg-white"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[#131517]">{ev.title}</div>
                    <div className="truncate text-[11px] text-[#7d828c]">{ev.venue}</div>
                  </div>
                  <span className="shrink-0 font-bold text-[#0d7a48]">보기 →</span>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleCreateSessionFromTrail}
            className="flex w-full items-center justify-center gap-1.5 rounded-[11px] bg-[#131517] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-black active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" />
            <span>이 코스로 하이킹 세션 열기</span>
          </button>
        </div>
      </div>
    </div>
  );
};
