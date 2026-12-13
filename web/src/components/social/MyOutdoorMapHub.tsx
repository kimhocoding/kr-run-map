import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Expand,
  Instagram,
  Lock,
  MapPin,
  Medal,
  Mountain,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Route,
  Share2,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import {
  ACTIVITY_META,
  type CommunityEvent,
  type UserProfile,
} from "../../types/community";
import {
  ENTRY_KIND_META,
  type LogPresetInput,
  type OutdoorLog,
} from "../../types/social";
import { HIKING_TRAILS } from "../../data/hikingTrails";
import { FootprintMap } from "./FootprintMap";

interface MyOutdoorMapHubProps {
  clockLabel?: string;
  profile: UserProfile | null;
  currentUser: UserProfile | null;
  allLogs: OutdoorLog[];
  allEvents: CommunityEvent[];
  onNavigateHome: () => void;
  onOpenCreateLog: (preset?: LogPresetInput) => void;
  onSelectLog: (log: OutdoorLog) => void;
  onOpenShareCard?: (log: OutdoorLog) => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onOpenEditProfile: () => void;
  onOpenLogin: () => void;
  onBackToMyMap?: () => void;
}

type KindTab = "all" | "race" | "mountain" | "trek_daily";

const THEME_GRADIENT: Record<string, string> = {
  midnight: "from-[#4e4a41] via-[#37342e] to-[#272520]",
  forest: "from-[#2b3b33] via-[#223029] to-[#17211c]",
  alpine: "from-[#364b52] via-[#24353b] to-[#1c282d]",
  sunrise: "from-[#6e4a32] via-[#4e3322] to-[#2c1d13]",
  obsidian: "from-[#282a27] via-[#1c1e1c] to-[#121312]",
  minimal: "from-[#5c5a53] via-[#46443e] to-[#2c2b27]",
};

function formatDotDate(isoDate: string): string {
  return isoDate.slice(0, 10).replaceAll("-", ".");
}

function getShortPlace(log: OutdoorLog): string {
  return (log.place_name || log.city || log.region || log.title).slice(0, 12);
}

export const MyOutdoorMapHub: React.FC<MyOutdoorMapHubProps> = ({
  profile,
  currentUser,
  allLogs,
  onNavigateHome,
  onOpenCreateLog,
  onSelectLog,
  onOpenShareCard,
  onOpenEditProfile,
  onOpenLogin,
  onBackToMyMap,
}) => {
  const [kindTab, setKindTab] = useState<KindTab>("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [hoveredLogId, setHoveredLogId] = useState<string | null>(null);
  const [focusedLogId, setFocusedLogId] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(true);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [showArcs, setShowArcs] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isMe = Boolean(currentUser && profile && currentUser.id === profile.id);
  const isViewingOther = Boolean(profile && (!currentUser || currentUser.id !== profile.id));

  // Scope logs to target profile
  const ownerLogs = useMemo(() => {
    if (!profile) return [];
    return allLogs
      .filter((l) => l.user_id === profile.id && (isMe || l.visibility === "public"))
      .sort((a, b) => {
        const d = b.activity_date.localeCompare(a.activity_date);
        return d !== 0 ? d : b.created_at.localeCompare(a.created_at);
      });
  }, [allLogs, profile, isMe]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const l of ownerLogs) {
      const y = l.activity_date.slice(0, 4);
      if (y) set.add(y);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [ownerLogs]);

  const yearFiltered = useMemo(() => {
    if (yearFilter === "all") return ownerLogs;
    return ownerLogs.filter((l) => l.activity_date.startsWith(yearFilter));
  }, [ownerLogs, yearFilter]);

  const filteredLogs = useMemo(() => {
    return yearFiltered.filter((l) => {
      if (kindTab === "race") return l.entry_kind === "race";
      if (kindTab === "mountain") {
        if (l.entry_kind === "mountain") return true;
        if (l.linked_trail_id) {
          const tr = HIKING_TRAILS.find((t) => t.id === l.linked_trail_id);
          return tr ? tr.type !== "trekking" : true;
        }
        return false;
      }
      if (kindTab === "trek_daily") {
        if (l.entry_kind === "daily" || l.entry_kind === "session") return true;
        if (l.activity_type === "trekking") return true;
        if (l.linked_trail_id) {
          const tr = HIKING_TRAILS.find((t) => t.id === l.linked_trail_id);
          return tr?.type === "trekking";
        }
        return false;
      }
      return true;
    });
  }, [yearFiltered, kindTab]);

  // Chronological oldest -> newest list for Option 2 footprint replay line
  const chronologicalLogs = useMemo(() => {
    return [...filteredLogs].sort((a, b) => {
      const d = a.activity_date.localeCompare(b.activity_date);
      return d !== 0 ? d : a.created_at.localeCompare(b.created_at);
    });
  }, [filteredLogs]);

  // Ensure focusedLogId stays valid (defaults to latest memory in chronological order)
  useEffect(() => {
    if (chronologicalLogs.length === 0) {
      setFocusedLogId(null);
      setIsPlaying(false);
      return;
    }
    if (!focusedLogId || !chronologicalLogs.some((l) => l.id === focusedLogId)) {
      setFocusedLogId(chronologicalLogs[chronologicalLogs.length - 1].id);
      setActivePhotoIdx(0);
    }
  }, [chronologicalLogs, focusedLogId]);

  const activeIdx = useMemo(() => {
    if (!focusedLogId) return chronologicalLogs.length - 1;
    return chronologicalLogs.findIndex((l) => l.id === focusedLogId);
  }, [chronologicalLogs, focusedLogId]);

  const activeLog = activeIdx >= 0 ? chronologicalLogs[activeIdx] : null;

  // Reset thumbnail index when active log changes
  useEffect(() => {
    setActivePhotoIdx(0);
  }, [activeLog?.id]);

  // Auto-play chronological footprint journey replay
  useEffect(() => {
    if (!isPlaying || chronologicalLogs.length < 2) return;
    const timer = window.setInterval(() => {
      setFocusedLogId((prevId) => {
        const cur = chronologicalLogs.findIndex((l) => l.id === prevId);
        const nextIdx = cur < 0 || cur >= chronologicalLogs.length - 1 ? 0 : cur + 1;
        return chronologicalLogs[nextIdx].id;
      });
      setCardOpen(true);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [isPlaying, chronologicalLogs]);

  const handleTogglePlay = () => {
    if (chronologicalLogs.length < 2) return;
    if (!isPlaying) {
      setShowArcs(true);
      setCardOpen(true);
      // If currently at the last memory, restart from the very first footprint
      if (activeIdx >= chronologicalLogs.length - 1) {
        setFocusedLogId(chronologicalLogs[0].id);
      }
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  };

  const handleStep = (delta: number) => {
    if (chronologicalLogs.length === 0) return;
    setIsPlaying(false);
    const cur = activeIdx < 0 ? 0 : activeIdx;
    const nextIdx = (cur + delta + chronologicalLogs.length) % chronologicalLogs.length;
    setFocusedLogId(chronologicalLogs[nextIdx].id);
    setCardOpen(true);
  };

  const handleSelectPin = (log: OutdoorLog) => {
    setIsPlaying(false);
    setFocusedLogId(log.id);
    setCardOpen(true);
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

  const hasActiveFilters = kindTab !== "all" || yearFilter !== "all";
  const progressPct =
    chronologicalLogs.length > 1 && activeIdx >= 0
      ? (activeIdx / (chronologicalLogs.length - 1)) * 100
      : 100;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#f6f4ef]">
      {/* =====================================================================
          1. FULLSCREEN APPLE PHOTOS + FELT PHOTO-PIN MAP (100% Viewport)
      ===================================================================== */}
      <FootprintMap
        logs={filteredLogs}
        focusedLogId={activeLog?.id || null}
        hoveredLogId={hoveredLogId}
        showArcs={showArcs}
        rightInsetPx={cardOpen && activeLog ? 380 : 0}
        onSelectLog={handleSelectPin}
        onHoverLog={setHoveredLogId}
        className="h-full w-full"
      />

      {/* =====================================================================
          2. TOP FLOATING FROSTED CAPSULE BAR (Option 1 Signature)
      ===================================================================== */}
      <header className="pointer-events-none fixed top-3.5 right-3.5 left-3.5 z-[450] flex justify-center sm:top-4 sm:right-5 sm:left-5">
        <div className="pointer-events-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-2 rounded-[22px] border border-[#171816]/[0.09] bg-[#fdfcfa]/92 px-3.5 py-2 shadow-[0_12px_36px_rgba(23,24,22,0.12)] backdrop-blur-md sm:flex-nowrap sm:rounded-full sm:px-4">
          {/* Left: Brand Wordmark + Back to Home */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 text-[15px] font-extrabold tracking-[-0.03em] text-[#171816] transition hover:opacity-75"
            >
              <span>Back to Raw</span>
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#2d4239]" />
            </button>

            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1 rounded-full bg-[#eceae3] px-2.5 py-1 text-[11.5px] font-semibold text-[#171816] transition hover:bg-[#e1ded4]"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>홈으로</span>
            </button>

            {isViewingOther && currentUser && onBackToMyMap && (
              <button
                type="button"
                onClick={onBackToMyMap}
                className="hidden rounded-full bg-[#e6ece9] px-2.5 py-1 text-[11.5px] font-bold text-[#21382e] transition hover:bg-[#d7e3dd] sm:inline-flex"
              >
                내 지도로
              </button>
            )}
          </div>

          {/* Center: Filter Pills + Year Dropdown */}
          <div className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar sm:order-2 sm:w-auto sm:justify-center sm:pb-0">
            {(
              [
                { id: "all" as const, label: "전체", count: yearFiltered.length },
                { id: "race" as const, label: "완주 대회", count: null },
                { id: "mountain" as const, label: "100대 명산", count: null },
                { id: "trek_daily" as const, label: "트래킹 · 일상", count: null },
              ] as const
            ).map((pill) => {
              const active = kindTab === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setKindTab(pill.id);
                    setIsPlaying(false);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
                    active
                      ? "bg-[#2d4239] text-white shadow-xs"
                      : "text-[#686a65] hover:bg-[#eceae3] hover:text-[#171816]"
                  }`}
                >
                  <span>{pill.label}</span>
                  {pill.count !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10.5px] tabular-nums ${
                        active ? "bg-white/20 text-white" : "bg-[#eceae3] text-[#171816]"
                      }`}
                    >
                      {pill.count}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Year Selector */}
            {availableYears.length > 0 && (
              <div className="relative shrink-0">
                <select
                  value={yearFilter}
                  onChange={(e) => {
                    setYearFilter(e.target.value);
                    setIsPlaying(false);
                  }}
                  aria-label="연도 선택"
                  className={`appearance-none rounded-full py-1.5 pr-6.5 pl-3 text-[12px] font-bold transition focus:outline-none cursor-pointer tabular-nums ${
                    yearFilter !== "all"
                      ? "bg-[#2d4239] text-white"
                      : "bg-[#eceae3] text-[#171816] hover:bg-[#e1ded4]"
                  }`}
                >
                  <option value="all" className="bg-white text-[#171816]">
                    전체 연도
                  </option>
                  {availableYears.map((y) => (
                    <option key={y} value={y} className="bg-white text-[#171816]">
                      {y}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className={`pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2 ${
                    yearFilter !== "all" ? "text-white/80" : "text-[#686a65]"
                  }`}
                />
              </div>
            )}
          </div>

          {/* Right: Create CTA + Share / Profile */}
          <div className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3">
            <button
              type="button"
              onClick={() => onOpenCreateLog()}
              className="inline-flex items-center gap-1 rounded-full bg-[#2d4239] px-3.5 py-1.5 text-[12px] font-bold text-white shadow-xs transition hover:bg-[#1e3028] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>추억 기록하기</span>
            </button>

            {profile && (
              <button
                type="button"
                onClick={handleShareProfile}
                title="내 지도 링크 복사"
                aria-label="내 지도 링크 복사"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#171816]/[0.09] bg-[#fdfcfa] text-[#686a65] transition hover:border-[#2d4239]/35 hover:text-[#171816]"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-[#2d4239]" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            {isMe ? (
              <button
                type="button"
                onClick={onOpenEditProfile}
                title={`${profile?.display_name || "프로필"} 수정`}
                aria-label="프로필 수정"
                className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-[#171816]/[0.09] bg-[#eceae3] text-[#171816] transition hover:border-[#2d4239]/40"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Pencil className="h-3.5 w-3.5" />
                )}
              </button>
            ) : !currentUser ? (
              <button
                type="button"
                onClick={onOpenLogin}
                title="로그인"
                aria-label="로그인"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#171816]/[0.09] bg-[#fdfcfa] text-[#171816] transition hover:bg-[#eceae3]"
              >
                <User className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* =====================================================================
          3. RIGHT FLOATING MEMORY CARD (Option 1 Signature + Full-Bleed Photos)
      ===================================================================== */}
      {activeLog && cardOpen && (
        <aside className="fixed right-3 bottom-[84px] left-3 z-[450] max-h-[54dvh] overflow-y-auto rounded-[22px] border border-[#171816]/[0.09] bg-[#fdfcfa]/96 p-4 shadow-[0_18px_50px_rgba(23,24,22,0.18)] backdrop-blur-md sm:top-[84px] sm:right-5 sm:bottom-auto sm:left-auto sm:max-h-[calc(100dvh-176px)] sm:w-[364px]">
          {(() => {
            const kindMeta = ENTRY_KIND_META[activeLog.entry_kind];
            const actMeta = ACTIVITY_META[activeLog.activity_type];
            const photos = activeLog.photos || [];
            const activePhoto = photos[activePhotoIdx] || photos[0] || null;
            const gradient =
              THEME_GRADIENT[activeLog.cover_theme] || THEME_GRADIENT.forest;
            const placeText = [activeLog.region, activeLog.city || activeLog.place_name]
              .filter(Boolean)
              .join(" ");

            return (
              <div className="space-y-3.5">
                {/* Full-Bleed Natural-Ratio Photo (Zero Sidebars) */}
                <div className="relative overflow-hidden rounded-[16px] bg-[#eceae3]">
                  {activePhoto ? (
                    <img
                      src={activePhoto}
                      alt={activeLog.title}
                      className="block max-h-[300px] w-full h-auto object-cover object-[center_25%]"
                    />
                  ) : (
                    <div
                      className={`btr-contour-bg-dark flex aspect-[16/10] w-full flex-col justify-between bg-gradient-to-br ${gradient} p-4 text-white`}
                    >
                      <span className="w-fit rounded-full bg-white/15 px-2.5 py-0.5 text-[10.5px] font-bold backdrop-blur-xs">
                        {kindMeta.label} · {actMeta.shortLabel}
                      </span>
                      <div className="text-right text-[22px] font-extrabold tabular-nums">
                        {activeLog.distance_km ? `${activeLog.distance_km} km` : activeLog.region}
                      </div>
                    </div>
                  )}

                  {/* Top-Right Close + Expand Controls over Photo */}
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    {activeLog.visibility === "private" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                        <Lock className="h-3 w-3" />
                        비공개
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectLog(activeLog)}
                      title="전체 상세 열기"
                      aria-label="전체 상세 열기"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/75"
                    >
                      <Expand className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCardOpen(false);
                        setIsPlaying(false);
                      }}
                      title="카드 닫기"
                      aria-label="카드 닫기"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/75"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Step Badge Top-Left when chronological line is active */}
                  {chronologicalLogs.length >= 2 && activeIdx >= 0 && (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-[#2d4239]/90 px-2.5 py-0.5 text-[10.5px] font-extrabold text-white backdrop-blur-xs tabular-nums">
                      #{activeIdx + 1} / {chronologicalLogs.length}
                    </span>
                  )}
                </div>

                {/* Date & Kind Pills */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
                  <span className="rounded-full bg-[#eceae3] px-2.5 py-0.5 text-[#171816] tabular-nums">
                    {formatDotDate(activeLog.activity_date)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 ${kindMeta.badgeBg} ${kindMeta.badgeText}`}
                  >
                    {kindMeta.label}
                  </span>
                </div>

                {/* Title */}
                <h2 className="text-[19px] font-extrabold leading-snug tracking-[-0.025em] text-[#171816]">
                  {activeLog.title}
                </h2>

                {/* Metric Pills */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-semibold text-[#171816] tabular-nums">
                  {activeLog.distance_km && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#f6f5f1] px-2.5 py-1 ring-1 ring-[#171816]/[0.07]">
                      <Route className="h-3 w-3 text-[#2d4239]" />
                      {activeLog.distance_km} km
                    </span>
                  )}
                  {activeLog.elevation_gain_m && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#efe8dc] px-2.5 py-1 text-[#7c5225]">
                      <TrendingUp className="h-3 w-3" />
                      D+{activeLog.elevation_gain_m.toLocaleString()}m
                    </span>
                  )}
                  {placeText && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#f6f5f1] px-2.5 py-1 text-[#686a65] ring-1 ring-[#171816]/[0.07]">
                      <MapPin className="h-3 w-3" />
                      {placeText}
                    </span>
                  )}
                  {activeLog.finish_time_text && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#e6ece9] px-2.5 py-1 text-[#21382e]">
                      <Clock className="h-3 w-3" />
                      {activeLog.finish_time_text}
                    </span>
                  )}
                </div>

                {/* Memo */}
                {activeLog.memo && (
                  <p className="text-[13px] leading-[1.6] text-[#686a65] whitespace-pre-line">
                    {activeLog.memo}
                  </p>
                )}

                {/* Multi-Photo Thumbnail Strip (Option 1 Exact Bottom Strip) */}
                {photos.length > 1 && (
                  <div className="pt-1">
                    <div className="mb-1.5 text-[11px] font-bold text-[#686a65] tabular-nums">
                      사진 {photos.length}장
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {photos.map((url, idx) => (
                        <button
                          key={`${url}-${idx}`}
                          type="button"
                          onClick={() => setActivePhotoIdx(idx)}
                          className={`aspect-square overflow-hidden rounded-[10px] border-2 transition ${
                            idx === activePhotoIdx
                              ? "border-[#2d4239] shadow-xs"
                              : "border-transparent opacity-70 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={url}
                            alt=""
                            className="h-full w-full object-cover object-[center_25%]"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2 border-t border-[#171816]/[0.08] pt-3">
                  <div className="flex items-center gap-1.5">
                    {onOpenShareCard && (
                      <button
                        type="button"
                        onClick={() => onOpenShareCard(activeLog)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#2d4239] px-3 py-1.5 text-[11.5px] font-bold text-white transition hover:bg-[#1e3028]"
                      >
                        <Instagram className="h-3 w-3" />
                        <span>카드 저장</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectLog(activeLog)}
                      className="rounded-full bg-[#eceae3] px-3 py-1.5 text-[11.5px] font-bold text-[#171816] transition hover:bg-[#e1ded4]"
                    >
                      전체 상세
                    </button>
                  </div>

                  {chronologicalLogs.length >= 2 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStep(-1)}
                        aria-label="이전 발자취"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[#eceae3] text-[#171816] transition hover:bg-[#e1ded4]"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStep(1)}
                        aria-label="다음 발자취"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-[#eceae3] text-[#171816] transition hover:bg-[#e1ded4]"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </aside>
      )}

      {/* =====================================================================
          4. BOTTOM CHRONOLOGICAL FOOTPRINT REPLAY LINE DOCK (Option 2 Feature!)
      ===================================================================== */}
      {chronologicalLogs.length > 0 && (
        <div className="pointer-events-none fixed right-3 bottom-4 left-16 z-[440] flex justify-center sm:right-5 sm:bottom-5 sm:left-20">
          <div className="pointer-events-auto flex w-full max-w-[660px] items-center gap-2.5 rounded-full border border-[#171816]/[0.09] bg-[#fdfcfa]/94 px-3 py-2 shadow-[0_12px_32px_rgba(23,24,22,0.14)] backdrop-blur-md sm:gap-3 sm:px-4">
            {/* Play / Pause Chronological Replay */}
            {chronologicalLogs.length >= 2 && (
              <button
                type="button"
                onClick={handleTogglePlay}
                title={isPlaying ? "발자취 재생 일시정지" : "시간순 발자취 재생"}
                aria-label={isPlaying ? "일시정지" : "시간순 재생"}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
                  isPlaying
                    ? "bg-[#c85a32] text-white shadow-xs"
                    : "bg-[#2d4239] text-white hover:bg-[#1e3028]"
                }`}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
              </button>
            )}

            {/* Prev / Next Step */}
            {chronologicalLogs.length >= 2 && (
              <div className="hidden items-center gap-0.5 sm:flex">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label="이전 날짜 기록"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#686a65] transition hover:bg-[#eceae3] hover:text-[#171816]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label="다음 날짜 기록"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#686a65] transition hover:bg-[#eceae3] hover:text-[#171816]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Interactive Chronological Step Line */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="truncate text-[#171816]">
                  {activeLog ? (
                    <>
                      <span className="text-[#c85a32] tabular-nums">
                        {formatDotDate(activeLog.activity_date)}
                      </span>
                      <span className="mx-1.5 text-[#171816]/25">·</span>
                      <span>{getShortPlace(activeLog)}</span>
                    </>
                  ) : (
                    "시간순 발자취"
                  )}
                </span>
                <span className="shrink-0 text-[10.5px] font-semibold text-[#686a65] tabular-nums">
                  {activeIdx >= 0 ? activeIdx + 1 : 0} / {chronologicalLogs.length}
                </span>
              </div>

              {/* Clickable Progress Track + Step Nodes */}
              <div className="relative mt-1.5 flex h-3.5 items-center">
                <div className="h-[3px] w-full rounded-full bg-[#e3e0d7]" />
                <div
                  className="absolute left-0 h-[3px] rounded-full bg-[#c85a32] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
                {chronologicalLogs.length <= 24 ? (
                  <div className="absolute inset-0 flex items-center justify-between">
                    {chronologicalLogs.map((log, idx) => {
                      const isReached = idx <= activeIdx;
                      const isCurrent = idx === activeIdx;
                      return (
                        <button
                          key={log.id}
                          type="button"
                          onClick={() => handleSelectPin(log)}
                          onMouseEnter={() => setHoveredLogId(log.id)}
                          onMouseLeave={() => setHoveredLogId(null)}
                          title={`${formatDotDate(log.activity_date)} · ${log.title}`}
                          aria-label={`${formatDotDate(log.activity_date)} ${log.title}`}
                          className={`rounded-full transition-all ${
                            isCurrent
                              ? "h-3.5 w-3.5 border-2 border-white bg-[#c85a32] shadow-sm scale-110"
                              : isReached
                              ? "h-2.5 w-2.5 border border-white bg-[#2d4239] hover:scale-125"
                              : "h-2 w-2 bg-[#b7b4aa] hover:scale-125 hover:bg-[#2d4239]"
                          }`}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <input
                    type="range"
                    min={0}
                    max={chronologicalLogs.length - 1}
                    value={Math.max(0, activeIdx)}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      const target = chronologicalLogs[idx];
                      if (target) handleSelectPin(target);
                    }}
                    aria-label="시간순 발자취 탐색"
                    className="absolute inset-0 w-full cursor-pointer opacity-0"
                  />
                )}
              </div>
            </div>

            {/* Footprint Line ON/OFF Toggle */}
            {chronologicalLogs.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowArcs((v) => !v)}
                title={showArcs ? "발자취 선 숨기기" : "발자취 선 보이기"}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition ${
                  showArcs
                    ? "bg-[#e6ece9] text-[#21382e]"
                    : "bg-[#eceae3] text-[#686a65] hover:text-[#171816]"
                }`}
              >
                <Route className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">발자취 선</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          5. FLOATING EMPTY STATE OVER LIVE MAP (Logged-out / 0 Records / Filter Empty)
      ===================================================================== */}
      {(!profile || ownerLogs.length === 0 || filteredLogs.length === 0) && (
        <div className="pointer-events-none fixed inset-0 z-[430] flex items-center justify-center p-5">
          <div className="pointer-events-auto w-full max-w-[420px] rounded-[22px] border border-[#171816]/[0.09] bg-[#fdfcfa]/95 p-7 text-center shadow-[0_20px_60px_rgba(23,24,22,0.16)] backdrop-blur-md">
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#2d4239] text-white shadow-xs">
              <Camera className="h-5.5 w-5.5" />
            </div>

            {!profile ? (
              <>
                <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#171816]">
                  지도 위에 나의 아웃도어 추억을 남겨보세요
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#686a65]">
                  완주한 대회, 100대 명산, 러닝과 트래킹 사진을 위치별로 기록하면 한국 지도 위에
                  나만의 사진 핀과 시간순 발자취 선이 그려집니다.
                </p>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#2d4239] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1e3028] active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>로그인하고 첫 추억 남기기</span>
                </button>
              </>
            ) : ownerLogs.length === 0 ? (
              <>
                <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[#171816]">
                  {isMe ? "첫 아웃도어 추억 사진을 꽂아보세요" : "아직 공개된 기록이 없습니다"}
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#686a65]">
                  {isMe
                    ? "사진과 날짜, 장소를 남기면 지도 위에 추억 사진 핀과 시간순 발자취 라인이 바로 연결됩니다."
                    : "공개 아웃도어 기록이 등록되면 지도 위에 표시됩니다."}
                </p>
                {isMe && (
                  <div className="mt-5 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCreateLog({ entry_kind: "race", activity_type: "running" })
                      }
                      className="flex flex-col items-center gap-1.5 rounded-[13px] border border-[#171816]/[0.09] bg-[#f6f5f1] px-2.5 py-3 text-[11.5px] font-bold text-[#171816] transition hover:border-[#2d4239]/40 hover:bg-[#e6ece9]"
                    >
                      <Medal className="h-4 w-4 text-[#2d4239]" />
                      <span>완주 대회</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCreateLog({ entry_kind: "mountain", activity_type: "hiking" })
                      }
                      className="flex flex-col items-center gap-1.5 rounded-[13px] border border-[#171816]/[0.09] bg-[#f6f5f1] px-2.5 py-3 text-[11.5px] font-bold text-[#171816] transition hover:border-[#7c5225]/40 hover:bg-[#efe8dc]"
                    >
                      <Mountain className="h-4 w-4 text-[#7c5225]" />
                      <span>명산·트래킹</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCreateLog({ entry_kind: "daily", activity_type: "running" })
                      }
                      className="flex flex-col items-center gap-1.5 rounded-[13px] border border-[#171816]/[0.09] bg-[#f6f5f1] px-2.5 py-3 text-[11.5px] font-bold text-[#171816] transition hover:border-[#2d4239]/40 hover:bg-white"
                    >
                      <Plus className="h-4 w-4 text-[#2d4239]" />
                      <span>러닝·일상</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 className="text-[16px] font-bold text-[#171816]">
                  선택한 조건에 맞는 추억이 없습니다
                </h2>
                <p className="mt-1 text-xs text-[#686a65]">
                  필터를 초기화하면 전체 발자취를 다시 볼 수 있습니다.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setKindTab("all");
                      setYearFilter("all");
                    }}
                    className="mt-4 inline-flex items-center gap-1 rounded-full bg-[#2d4239] px-4 py-2 text-xs font-bold text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>필터 초기화</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
