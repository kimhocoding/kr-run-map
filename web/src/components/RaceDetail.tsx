import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  ExternalLink,
  Flag,
  Heart,
  Map as MapIcon,
  MapPin,
  Medal,
  Navigation,
  Plus,
  Route,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import type { CourseData, RaceEdition } from "../types/race";
import type { LogPresetInput, OutdoorLog } from "../types/social";
import {
  STATUS_META,
  buildNaverDirectionsUrl,
  daysUntil,
  downloadRaceIcs,
  formatDateKo,
  formatDday,
  formatKrw,
  isClosingSoon,
  isEarlyClosed,
  isPartialClosed,
  isStrictlyOpenNow,
} from "../utils/raceUtils";
import { ElevationChart } from "./ElevationChart";
import { RaceThumb } from "./RaceThumb";

interface RaceDetailProps {
  race: RaceEdition;
  selectedDistIndex: number;
  onSelectDistIndex: (idx: number) => void;
  activeCourse: CourseData | null;
  courseLoading: boolean;
  isBookmarked: boolean;
  relatedLogs?: OutdoorLog[];
  onToggleBookmark: (id: string) => void;
  onHoverCoursePoint: (pt: { lat: number; lng: number; ele: number; km: number } | null) => void;
  onClose: () => void;
  onOpenReportModal: (race: RaceEdition) => void;
  onJumpToMap?: () => void;
  onSelectLog?: (log: OutdoorLog) => void;
  onCreateLogFromRace?: (preset: LogPresetInput) => void;
}

export const RaceDetail: React.FC<RaceDetailProps> = ({
  race,
  selectedDistIndex,
  onSelectDistIndex,
  activeCourse,
  courseLoading,
  isBookmarked,
  relatedLogs = [],
  onToggleBookmark,
  onHoverCoursePoint,
  onClose,
  onOpenReportModal,
  onJumpToMap,
  onSelectLog,
  onCreateLogFromRace,
}) => {
  const [icsMenuOpen, setIcsMenuOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    setIcsMenuOpen(false);
    setCopiedShare(false);
  }, [race.id]);

  const stMeta = STATUS_META[race.status];
  const closingSoon = isClosingSoon(race);
  const currentDist = race.distances[selectedDistIndex] ?? race.distances[0];
  const eventDiff = daysUntil(race.event_date);
  const regStartDiff = daysUntil(race.reg_start);
  const regEndDiff = daysUntil(race.reg_end);

  const timelineStep =
    race.status === "predicted"
      ? 0
      : race.status === "announced"
      ? 0.5
      : race.status === "upcoming"
      ? 1
      : race.status === "open"
      ? 2
      : race.status === "closed"
      ? 2.6
      : 3;

  const gainPerKm =
    currentDist && currentDist.elevation_gain_m && currentDist.km > 0
      ? Math.round(currentDist.elevation_gain_m / currentDist.km)
      : null;

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?race=${encodeURIComponent(race.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // ignore
    }
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  const isTrail = race.category === "trail";

  return (
    <div className="flex h-full flex-col bg-[#f7f8f9]">
      {/* Luma Clean Top Drawer Toolbar */}
      <div className="flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-white px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-[#5f6570] transition hover:bg-[#f0f1f4] hover:text-[#131517]"
            aria-label="닫기"
          >
            <X className="h-4 w-4" />
          </button>

          {onJumpToMap && (
            <button
              type="button"
              onClick={onJumpToMap}
              className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[#eceef1] px-2.5 text-xs font-semibold text-[#131517] transition hover:bg-[#e2e5ea]"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>지도에서 코스 보기</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-[#eceef1] px-2.5 text-xs font-semibold text-[#3c4149] transition hover:bg-[#e2e5ea]"
          >
            {copiedShare ? (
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
            onClick={() => onToggleBookmark(race.id)}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-[8px] transition ${
              isBookmarked
                ? "bg-rose-50 text-rose-500"
                : "bg-[#eceef1] text-[#3c4149] hover:bg-[#e2e5ea]"
            }`}
            title={isBookmarked ? "관심 대회 해제" : "관심 대회 저장"}
          >
            <Heart className={`h-3.5 w-3.5 ${isBookmarked ? "fill-rose-500" : ""}`} />
          </button>
        </div>
      </div>

      {/* Scrollable Luma Event Sheet Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {/* 1. Header: Square Poster Thumb + Crisp Title + Status Badges */}
        <div className="flex items-start gap-4">
          <RaceThumb race={race} size="lg" />

          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] font-semibold ${
                  isEarlyClosed(race)
                    ? "bg-[#fdecec] text-[#c92a2a]"
                    : isPartialClosed(race)
                    ? "bg-amber-50 text-amber-800"
                    : closingSoon
                    ? "bg-[#fdecec] text-[#d93025]"
                    : isStrictlyOpenNow(race)
                    ? "bg-[#e4f5ec] text-[#0d7a48]"
                    : race.status === "upcoming"
                    ? "bg-[#e8f1fd] text-[#1d63dc]"
                    : race.is_predicted
                    ? "border border-dashed border-[#c5cad3] bg-white text-[#5f6570]"
                    : "bg-[#eceef1] text-[#4b525c]"
                }`}
              >
                {race.is_predicted && <Sparkles className="h-2.5 w-2.5" />}
                {isEarlyClosed(race)
                  ? "조기 마감 (기간 내 매진)"
                  : isPartialClosed(race)
                  ? "일부 종목 마감"
                  : closingSoon
                  ? `마감 임박 ${formatDday(regEndDiff)}`
                  : isStrictlyOpenNow(race)
                  ? "지금 신청 가능"
                  : race.status === "closed"
                  ? "접수 기간 종료"
                  : stMeta.label}
                {race.status === "upcoming" && regStartDiff !== null && ` ${formatDday(regStartDiff)}`}
              </span>

              {race.certifications.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-0.5 rounded-[6px] bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                >
                  <Award className="h-3 w-3" />
                  {c}
                </span>
              ))}
            </div>

            <h2 className="text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#131517]">
              {race.name}
            </h2>
            {race.organizer && (
              <p className="mt-1 text-xs font-medium text-[#6b707a]">주최 · {race.organizer}</p>
            )}
          </div>
        </div>

        {/* 2. Luma Signature Icon+Meta Rows (Date & Location) */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-black/[0.08] bg-white text-[#131517]">
              <Calendar className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[14px] font-bold text-[#131517] tabular-nums">
                <span>
                  {formatDateKo(race.event_date)}
                  {race.event_end_date && ` ~ ${race.event_end_date.slice(5)}`}
                </span>
                {eventDiff !== null && eventDiff >= 0 && (
                  <span className="rounded-[6px] bg-[#eceef1] px-1.5 py-0.5 text-[11px] font-bold text-[#3c4149]">
                    {formatDday(eventDiff)}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-[#6b707a] tabular-nums">
                {race.reg_start
                  ? `신청 기간 ${race.reg_start.slice(0, 10)} ~ ${race.reg_end?.slice(0, 10) ?? ""}`
                  : race.confirmed_open && race.status === "open"
                  ? "공식 접수처에서 현재 접수 중 확인됨 (상세 마감일은 공식 페이지 참조)"
                  : race.prev_year_ref?.reg_start
                  ? `접수 미발표 (전년도 ${race.prev_year_ref.reg_start} 접수 오픈)`
                  : race.is_predicted
                  ? "올해 공식 일정 발표 전 · 전년도 개최일 기준 예상"
                  : "공식 일정 확정 · 접수 시작일 발표 대기"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-black/[0.08] bg-white text-[#131517]">
              <MapPin className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-bold text-[#131517]">
                {race.location.region} {race.location.city} · {race.location.venue}
              </div>
              <a
                href={buildNaverDirectionsUrl(race)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d63dc] hover:underline"
              >
                <Navigation className="h-3 w-3" />
                <span>네이버 지도 길찾기</span>
              </a>
            </div>
          </div>
        </div>

        {/* 2b. Live Registration & Early-Close Verification Box */}
        {!race.is_predicted && (race.status === "open" || race.status === "closed") && (
          <div
            className={`rounded-[12px] border p-3.5 text-xs leading-relaxed ${
              isEarlyClosed(race)
                ? "border-[#f5c2c2] bg-[#fff5f5] text-[#7f1d1d]"
                : isPartialClosed(race) || race.reg_availability === "check_official"
                ? "border-amber-200 bg-amber-50/70 text-amber-900"
                : race.reg_availability === "verified_open"
                ? "border-[#0d7a48]/20 bg-[#e4f5ec]/55 text-[#0b5e38]"
                : "border-black/[0.07] bg-white text-[#4b525c]"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                {race.reg_availability === "verified_open" ? (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0d7a48]" />
                ) : isEarlyClosed(race) ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#c92a2a]" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                )}
                <span>
                  {isEarlyClosed(race)
                    ? "접수 기간 내 선착순 조기마감 확인"
                    : isPartialClosed(race)
                    ? "일부 종목 조기마감 감지 · 잔여 종목 확인 필요"
                    : race.reg_availability === "verified_open"
                    ? "공식 홈페이지 조기마감 자동 점검 완료"
                    : race.reg_availability === "check_official"
                    ? "접수 기간 중 · 공식 사이트 조기마감 직접 확인 권장"
                    : "공식 접수 기간 종료"}
                </span>
              </div>

              {race.status === "open" && (
                <button
                  type="button"
                  onClick={() => onOpenReportModal(race)}
                  className="shrink-0 rounded-[7px] border border-black/10 bg-white/85 px-2 py-0.5 text-[11px] font-semibold text-[#3c4149] transition hover:bg-white hover:text-[#131517]"
                >
                  조기마감 제보
                </button>
              )}
            </div>

            {race.reg_availability_note && (
              <p className="mt-1 text-[11.5px] opacity-90">{race.reg_availability_note}</p>
            )}
            {race.reg_checked_at && (
              <p className="mt-1 text-[10.5px] opacity-70 tabular-nums">
                최근 자동 점검: {race.reg_checked_at.slice(5, 16).replace("T", " ")} (KST)
              </p>
            )}
          </div>
        )}

        {/* 3. Predicted Notice Box (if applicable) */}
        {race.is_predicted && (
          <div className="rounded-[12px] border border-dashed border-[#c5cad3] bg-white p-3.5 text-xs leading-relaxed text-[#4b525c]">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-[#131517]">
              <Sparkles className="h-3.5 w-3.5 text-[#7e9ab8]" />
              <span>전년도 개최 패턴 기반 예상 일정</span>
            </div>
            <p>
              아직 올해 공식 공지가 발표되지 않은 정기 대회입니다. 매일 자동 수집을 통해 공식
              일정이 등록되면 즉시 확정 상태로 전환됩니다.
            </p>
          </div>
        )}

        {/* 4. Luma Registration Card (Timeline + Primary CTA + .ics) */}
        <div className="overflow-hidden rounded-[14px] border border-black/[0.07] bg-white">
          <div className="border-b border-black/[0.05] bg-[#fafbfc] px-4 py-2.5 text-xs font-bold text-[#5f6570]">
            접수 및 참가 안내
          </div>
          <div className="p-4 space-y-3.5">
            {/* Stepper */}
            <div>
              <div className="relative mb-2">
                <div className="h-1.5 w-full rounded-full bg-[#eef0f3]" />
                <div
                  className="absolute top-0 left-0 h-1.5 rounded-full bg-[#24272c] transition-all"
                  style={{ width: `${Math.min(100, (timelineStep / 3) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[10.5px] font-semibold text-[#8a9099]">
                <span className={timelineStep >= 0 ? "text-[#131517]" : ""}>일정공개</span>
                <span className={timelineStep >= 1 ? "text-[#131517]" : ""}>접수오픈</span>
                <span className={timelineStep >= 2 ? "text-[#131517]" : ""}>접수마감</span>
                <span className={timelineStep >= 3 ? "text-[#131517]" : ""}>대회일</span>
              </div>
            </div>

            {/* Primary Dark Apply Button (Luma signature button) */}
            <a
              href={race.official_url || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-[#24272c] px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#131517]"
            >
              <span>공식 홈페이지 · 참가 신청</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {/* Calendar .ics Export */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (race.reg_start) setIcsMenuOpen((v) => !v);
                  else downloadRaceIcs(race, "event");
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-black/[0.08] bg-[#f7f8f9] px-3 py-2 text-xs font-semibold text-[#3c4149] transition hover:bg-[#eceef1]"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[#1d63dc]" />
                <span>
                  {race.reg_start
                    ? "내 캘린더에 추가 (.ics — 대회일 / 접수오픈일)"
                    : "대회일 내 캘린더에 추가 (.ics)"}
                </span>
              </button>

              {icsMenuOpen && race.reg_start && (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadRaceIcs(race, "registration");
                      setIcsMenuOpen(false);
                    }}
                    className="flex-1 rounded-[9px] bg-[#e8f1fd] py-2 text-xs font-bold text-[#1d63dc] hover:bg-[#dce8fb]"
                  >
                    접수 오픈일 저장
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadRaceIcs(race, "event");
                      setIcsMenuOpen(false);
                    }}
                    className="flex-1 rounded-[9px] bg-[#e4f5ec] py-2 text-xs font-bold text-[#0d7a48] hover:bg-[#d5efdf]"
                  >
                    대회 당일 저장
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 5. Distances & Course Telemetry */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-black/[0.06] pb-2">
            <h3 className="text-[13.5px] font-bold text-[#131517]">종목 및 코스 정보</h3>
            {race.has_gpx && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0d7a48]">
                <Route className="h-3.5 w-3.5" />
                GPX 코스 지원
              </span>
            )}
          </div>

          {/* Distance Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {race.distances.map((dist, idx) => {
              const active = idx === selectedDistIndex;
              return (
                <button
                  key={dist.label}
                  type="button"
                  onClick={() => onSelectDistIndex(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-bold tabular-nums transition ${
                    active
                      ? "border-[#131517] bg-[#131517] text-white"
                      : "border-black/[0.08] bg-white text-[#4b525c] hover:border-black/20"
                  }`}
                >
                  <span>{dist.label}</span>
                  {dist.course_file && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? "bg-emerald-400" : "bg-[#0d7a48]"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {currentDist && (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[10px] border border-black/[0.06] bg-white p-2.5">
                <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#7d828c]">
                  <TrendingUp className="h-3 w-3 text-[#0d7a48]" />
                  획득고도
                </div>
                <div className="mt-1 text-sm font-bold tabular-nums text-[#131517]">
                  {currentDist.elevation_gain_m
                    ? `${currentDist.elevation_gain_m.toLocaleString()}m`
                    : "정보 없음"}
                </div>
                {gainPerKm !== null && gainPerKm >= 15 && (
                  <div className="text-[10px] font-semibold tabular-nums text-[#0d7a48]">
                    {gainPerKm}m/km
                  </div>
                )}
              </div>

              <div className="rounded-[10px] border border-black/[0.06] bg-white p-2.5">
                <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#7d828c]">
                  <Clock className="h-3 w-3 text-[#1d63dc]" />
                  제한시간
                </div>
                <div className="mt-1 text-sm font-bold tabular-nums text-[#131517]">
                  {currentDist.cutoff_hours ? `${currentDist.cutoff_hours}시간` : "요강 참조"}
                </div>
                <div className="text-[10px] font-medium tabular-nums text-[#8a9099]">
                  {currentDist.km} km
                </div>
              </div>

              <div className="rounded-[10px] border border-black/[0.06] bg-white p-2.5">
                <div className="flex items-center gap-1 text-[10.5px] font-medium text-[#7d828c]">
                  <Wallet className="h-3 w-3 text-[#5f6570]" />
                  참가비
                </div>
                <div className="mt-1 text-sm font-bold tabular-nums text-[#131517]">
                  {formatKrw(currentDist.fee_krw)}
                </div>
                <div className="text-[10px] font-medium text-[#8a9099]">공식 기준</div>
              </div>
            </div>
          )}

          {/* Elevation Chart */}
          {courseLoading ? (
            <div className="flex h-36 items-center justify-center rounded-[12px] border border-black/[0.07] bg-white text-xs font-medium text-[#8a9099]">
              코스 및 고도 데이터를 불러오는 중...
            </div>
          ) : activeCourse ? (
            <ElevationChart
              course={activeCourse}
              isTrail={isTrail}
              onHoverPoint={onHoverCoursePoint}
            />
          ) : null}

          {race.course_summary && (
            <div className="rounded-[12px] border border-black/[0.06] bg-white p-3.5 text-[13px] leading-relaxed text-[#4b525c]">
              {race.course_summary}
            </div>
          )}

          {onJumpToMap && race.has_gpx && (
            <button
              type="button"
              onClick={onJumpToMap}
              className="flex w-full items-center justify-between rounded-[12px] border border-black/[0.07] bg-white px-4 py-3 text-xs font-bold text-[#131517] transition hover:border-black/20"
            >
              <span className="inline-flex items-center gap-2">
                <MapIcon className="h-4 w-4 text-[#0d7a48]" />
                <span>큰 지도에서 전체 GPX 코스 경로 보기</span>
              </span>
              <ArrowRight className="h-4 w-4 text-[#8a9099]" />
            </button>
          )}
        </div>

        {/* Race Finish Logs & Footprint Recording */}
        <div className="rounded-[14px] border border-black/[0.07] bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#131517]">
              <Medal className="h-3.5 w-3.5 text-[#1d63dc]" />
              <span>이 대회 완주 기록 · 후기 ({relatedLogs.length})</span>
            </span>
            {onCreateLogFromRace && (
              <button
                type="button"
                onClick={() =>
                  onCreateLogFromRace({
                    entry_kind: "race",
                    activity_type: isTrail ? "trail" : "running",
                    activity_date: race.event_date.slice(0, 10),
                    title: `${race.name} 완주`,
                    region: race.location.region,
                    city: race.location.city,
                    place_name: race.location.venue,
                    lat: race.location.lat,
                    lng: race.location.lng,
                    distance_km: currentDist?.km ?? null,
                    elevation_gain_m: currentDist?.elevation_gain_m ?? null,
                    linked_race_id: race.id,
                    linked_race_series_id: race.series_id || race.id,
                    linked_race_name: race.name,
                    linked_race_category: isTrail ? "trail" : "road",
                    cover_theme: isTrail ? "forest" : "midnight",
                  })
                }
                className="inline-flex items-center gap-1 rounded-full bg-[#e8f1fd] px-2.5 py-1 text-[11px] font-bold text-[#1d63dc] hover:bg-[#d7e6fc]"
              >
                <Plus className="h-3 w-3" />
                <span>내 완주 기록 남기기</span>
              </button>
            )}
          </div>
          {relatedLogs.length === 0 ? (
            <p className="text-xs text-[#8a9099]">
              과거 이 대회를 완주하셨다면 기록을 남겨 내 족적 지도에 메달을 추가해 보세요!
            </p>
          ) : (
            <div className="space-y-2">
              {relatedLogs.slice(0, 4).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSelectLog?.(l)}
                  className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-black/[0.06] bg-[#fafbfc] px-3 py-2 text-left transition hover:border-black/20 hover:bg-white"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#131517]">{l.title}</div>
                    <div className="text-[11px] text-[#7d828c] tabular-nums">
                      {l.user?.display_name || "러너"} · {l.activity_date}
                    </div>
                  </div>
                  {l.finish_time_text && (
                    <span className="shrink-0 rounded bg-[#e8f1fd] px-1.5 py-0.5 text-[11px] font-extrabold text-[#1d63dc] tabular-nums">
                      {l.finish_time_text}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Provenance Footer */}
        <div className="flex items-center justify-between border-t border-black/[0.06] pt-3 text-[11px] text-[#8a9099]">
          <span className="truncate">
            출처 {race.sources.join(", ")} · {race.last_verified_at.slice(5, 16).replace("T", " ")}
          </span>
          <button
            type="button"
            onClick={() => onOpenReportModal(race)}
            className="ml-2 inline-flex shrink-0 items-center gap-1 font-semibold text-[#5f6570] hover:text-[#131517]"
          >
            <Flag className="h-3 w-3" />
            <span>마감·수정 제보</span>
          </button>
        </div>
      </div>
    </div>
  );
};
