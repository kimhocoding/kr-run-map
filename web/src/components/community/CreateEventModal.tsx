import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Compass,
  Footprints,
  Gauge,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  MapPin,
  Mountain,
  Ruler,
  ShieldCheck,
  SlidersHorizontal,
  Trees,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  ACTIVITY_META,
  COVER_THEMES,
  QUICK_SPOT_PRESETS,
  type ActivityType,
  type CommunityEvent,
  type CreateCommunityEventInput,
  type UserProfile,
} from "../../types/community";
import {
  REGION_DEFAULT_COORDS,
  createCommunityEvent,
} from "../../services/communityService";
import { uploadOutdoorPhoto } from "../../services/socialService";
import { EventPoster } from "./EventPoster";
import { MiniLocationMap } from "../common/MiniLocationMap";
import { QUICK_SESSION_TEMPLATES, type SessionTemplatePreset } from "../DashboardHome";

interface CreateEventModalProps {
  open: boolean;
  user: UserProfile | null;
  initialPreset?: SessionTemplatePreset | null;
  onRequireLogin: () => void;
  onClose: () => void;
  onCreated: (event: CommunityEvent) => void;
}

const REGIONS = [
  "서울",
  "경기",
  "인천",
  "강원",
  "충북",
  "충남",
  "대전",
  "세종",
  "전북",
  "전남",
  "광주",
  "경북",
  "경남",
  "대구",
  "울산",
  "부산",
  "제주",
];

const QUICK_CHIPS = [
  { label: "한강 이지런", idx: 0 },
  { label: "북한산 트레일", idx: 1 },
  { label: "일출 하이킹", idx: 2 },
];

function defaultDateStr(daysAhead = 3): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const CreateEventModal: React.FC<CreateEventModalProps> = ({
  open,
  user,
  initialPreset,
  onRequireLogin,
  onClose,
  onCreated,
}) => {
  const [title, setTitle] = useState("");
  const [activityType, setActivityType] = useState<ActivityType>("running");
  const [coverTheme, setCoverTheme] = useState("midnight");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  const [dateStr, setDateStr] = useState(() => defaultDateStr(3));
  const [startTime, setStartTime] = useState("07:30");
  const [endTime, setEndTime] = useState("09:30");

  const [region, setRegion] = useState("서울");
  const [city, setCity] = useState("서초구");
  const [venue, setVenue] = useState("");
  const [lat, setLat] = useState(37.5103);
  const [lng, setLng] = useState(126.996);
  const [showSpotPresets, setShowSpotPresets] = useState(false);

  const [distanceKm, setDistanceKm] = useState("10");
  const [elevationGain, setElevationGain] = useState("");
  const [paceOrLevel, setPaceOrLevel] = useState("");
  const [capacity, setCapacity] = useState("12");

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [requireApproval, setRequireApproval] = useState(false);
  const [feeKrw, setFeeKrw] = useState("0");
  const [openChatUrl, setOpenChatUrl] = useState("");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const coverFileRef = useRef<HTMLInputElement | null>(null);

  const applyTemplatePreset = (tpl: SessionTemplatePreset) => {
    setTitle(tpl.title);
    setActivityType(tpl.activity_type);
    setCoverTheme(tpl.cover_theme);
    setCoverImageUrl("");
    setRegion(tpl.region);
    setCity(tpl.city);
    setVenue(tpl.venue);
    setLat(tpl.lat);
    setLng(tpl.lng);
    setDistanceKm(String(tpl.distance_km));
    setElevationGain(tpl.elevation_gain_m ? String(tpl.elevation_gain_m) : "");
    setPaceOrLevel(tpl.pace_or_level);
    setDescription(tpl.description);
    setError(null);
  };

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialPreset) {
      applyTemplatePreset(initialPreset);
    }
  }, [open, initialPreset]);

  if (!open) return null;

  const startIso = `${dateStr}T${startTime}:00+09:00`;
  const endIso = `${dateStr}T${endTime}:00+09:00`;
  const parsedDist = distanceKm.trim() ? Number(distanceKm) : null;
  const parsedEle = elevationGain.trim() ? Number(elevationGain) : null;

  const handleSelectActivity = (next: ActivityType) => {
    setActivityType(next);
    setCoverTheme(ACTIVITY_META[next].defaultTheme);
  };

  const handleRegionChange = (nextRegion: string) => {
    setRegion(nextRegion);
    const def = REGION_DEFAULT_COORDS[nextRegion];
    if (def) {
      setCity(def.city);
      setLat(def.lat);
      setLng(def.lng);
    }
  };

  const handleApplySpotPreset = (preset: (typeof QUICK_SPOT_PRESETS)[number]) => {
    setRegion(preset.region);
    setCity(preset.city);
    setVenue(preset.venue);
    setLat(preset.lat);
    setLng(preset.lng);
    setShowSpotPresets(false);
  };

  const handleUploadCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!user) {
      onRequireLogin();
      return;
    }
    setUploadingCover(true);
    setError(null);
    try {
      const url = await uploadOutdoorPhoto(file, user.id, "sessions");
      setCoverImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "커버 이미지 업로드 중 오류가 발생했습니다.");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    if (title.trim().length < 2) {
      setError("세션 이름을 2글자 이상 입력해 주세요.");
      return;
    }
    if (!venue.trim()) {
      setError("집결지(출발지)를 입력하거나 인기 코스에서 선택해 주세요.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload: CreateCommunityEventInput = {
        title: title.trim(),
        activity_type: activityType,
        start_at: startIso,
        end_at: endIso,
        region,
        city: city.trim() || REGION_DEFAULT_COORDS[region]?.city || "",
        venue: venue.trim(),
        lat,
        lng,
        distance_km: parsedDist && !Number.isNaN(parsedDist) ? parsedDist : null,
        elevation_gain_m: parsedEle && !Number.isNaN(parsedEle) ? Math.round(parsedEle) : null,
        pace_or_level: paceOrLevel.trim() || null,
        capacity: Math.max(2, Math.min(500, Number(capacity) || 12)),
        require_approval: requireApproval,
        fee_krw: Math.max(0, Number(feeKrw) || 0),
        description:
          description.trim() ||
          `${region} ${venue.trim()}에서 함께하는 ${ACTIVITY_META[activityType].label} 세션입니다.`,
        open_chat_url: openChatUrl.trim() || null,
        cover_theme: coverTheme,
        cover_image_url: coverImageUrl.trim() || null,
      };
      const created = await createCommunityEvent(payload, user);
      onCreated(created);
      onClose();
      setTitle("");
      setVenue("");
      setDescription("");
      setCoverImageUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "세션 생성 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const hasAdvancedValues = requireApproval || Number(feeKrw) > 0 || Boolean(openChatUrl.trim());

  return (
    <div
      className="fixed inset-0 z-[950] flex items-center justify-center bg-black/42 p-3 sm:p-5 backdrop-blur-[4px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-[24px] border border-black/[0.08] bg-white shadow-[0_24px_80px_rgba(19,21,23,0.22)]"
      >
        <input
          ref={coverFileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleUploadCoverFile}
        />

        {/* 1. Minimal Studio Top Bar with Quick Templates (Mockup 2 Signature) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] px-5 py-3.5 sm:px-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#f5f6f8] px-3 py-1 text-[12.5px] font-bold text-[#131517]">
            <span className="h-2 w-2 rounded-full bg-[#0d7a48]" />
            <span>새 세션 만들기</span>
          </div>

          {/* Center Quick 1-Click Template Chips */}
          <div className="hidden items-center gap-1.5 md:flex">
            {QUICK_CHIPS.map((c) => {
              const tpl = QUICK_SESSION_TEMPLATES[c.idx];
              if (!tpl) return null;
              return (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => applyTemplatePreset(tpl)}
                  className="rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#4b525c] transition hover:border-black/25 hover:bg-[#f7f8f9] hover:text-[#131517]"
                >
                  {c.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-full p-1.5 text-[#7d828c] transition hover:bg-[#f2f4f7] hover:text-[#131517]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* 2. Luma + Heylo 2-Column Studio Body */}
        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[310px_1fr] md:gap-7">
            {/* LEFT COLUMN: LIVE POSTER PREVIEW + SWATCHES + LIVE MINI-MAP */}
            <div className="space-y-3.5">
              {/* Live Square Event Poster with Floating Cover Action */}
              <div className="relative">
                <EventPoster
                  title={title || "세션 이름이 여기에 표시됩니다"}
                  activityType={activityType}
                  coverTheme={coverTheme}
                  coverImageUrl={coverImageUrl.trim() || null}
                  startAt={startIso}
                  distanceKm={parsedDist}
                  region={region}
                  footerLabel={parsedEle ? `D+${parsedEle}m` : undefined}
                  size="studio"
                />
                <button
                  type="button"
                  onClick={() => coverFileRef.current?.click()}
                  disabled={uploadingCover}
                  className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[11.5px] font-bold text-white backdrop-blur-md transition hover:bg-black/80"
                >
                  {uploadingCover ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageIcon className="h-3.5 w-3.5" />
                  )}
                  <span>{uploadingCover ? "업로드 중..." : "커버 변경"}</span>
                </button>
              </div>

              {/* Clean Theme Swatches + Image URL Toggle */}
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2">
                  {COVER_THEMES.map((t) => {
                    const active = coverTheme === t.id && !coverImageUrl;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        title={t.name}
                        onClick={() => {
                          setCoverTheme(t.id);
                          setCoverImageUrl("");
                        }}
                        className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
                          active
                            ? "ring-2 ring-[#131517] ring-offset-2 scale-105"
                            : "opacity-85 hover:opacity-100"
                        }`}
                        style={{ background: t.bg }}
                      >
                        {active && <Check className="h-3.5 w-3.5 text-white" />}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowUrlInput((v) => !v)}
                  title="이미지 주소로 커버 설정"
                  className={`flex h-7 w-7 items-center justify-center rounded-[8px] border transition ${
                    showUrlInput || coverImageUrl
                      ? "border-[#131517] bg-[#131517] text-white"
                      : "border-black/[0.1] bg-[#f7f8f9] text-[#5f6570] hover:text-[#131517]"
                  }`}
                >
                  <LinkIcon className="h-3.5 w-3.5" />
                </button>
              </div>

              {showUrlInput && (
                <input
                  type="url"
                  value={coverImageUrl}
                  onChange={(e) => setCoverImageUrl(e.target.value)}
                  placeholder="https://... 커버 이미지 URL"
                  className="w-full rounded-[10px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                />
              )}

              {/* Live Clickable Meeting Point Mini-Map (Mockup 2 Signature) */}
              <div className="relative overflow-hidden rounded-[16px] ring-1 ring-black/[0.08]">
                <MiniLocationMap
                  lat={lat}
                  lng={lng}
                  zoom={12}
                  pinColor="#e11d48"
                  onPickLatLng={(nextLat, nextLng) => {
                    setLat(nextLat);
                    setLng(nextLng);
                  }}
                  className="h-[155px] w-full"
                />
                <div className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10.5px] font-bold text-[#131517] shadow-xs backdrop-blur-xs">
                  <MapPin className="h-3 w-3 text-[#e11d48]" />
                  <span>지도 클릭으로 핀 조정</span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: BORDERLESS LUMA + HEYLO INLINE COMPOSER */}
            <div className="flex flex-col space-y-4">
              {/* 1. Activity Type Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "running" as const, label: "러닝", Icon: Footprints },
                    { id: "trail" as const, label: "트레일러닝", Icon: Mountain },
                    { id: "hiking" as const, label: "하이킹", Icon: Compass },
                    { id: "trekking" as const, label: "트래킹", Icon: Trees },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = activityType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectActivity(id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition ${
                        active
                          ? "bg-[#2d4239] text-white shadow-xs"
                          : "bg-[#eceae3] text-[#686a65] hover:bg-[#e1ded4] hover:text-[#171816]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 2. Large Borderless Inline Event Title */}
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="세션 이름 (예: 북한산성 ~ 백운대 14K 트레일)"
                className="w-full bg-transparent text-[22px] font-extrabold leading-tight tracking-[-0.025em] text-[#171816] placeholder:text-[#9c9e98] focus:outline-none sm:text-[25px]"
              />

              {/* 3. Grouped Start Time & Location Card */}
              <div className="divide-y divide-[#171816]/[0.08] rounded-[16px] border border-[#171816]/[0.08] bg-[#f6f5f1]">
                {/* Row 1: Date & Time */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="h-4 w-4 shrink-0 text-[#6b707a]" />
                    <div>
                      <div className="text-[10.5px] font-semibold text-[#7d828c]">시작</div>
                      <input
                        type="date"
                        required
                        value={dateStr}
                        onChange={(e) => setDateStr(e.target.value)}
                        className="bg-transparent text-[13.5px] font-bold tabular-nums text-[#131517] focus:outline-none cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 tabular-nums">
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      aria-label="시작 시간"
                      className="rounded-[9px] bg-white px-2.5 py-1.5 text-[12.5px] font-bold text-[#131517] ring-1 ring-black/[0.06] focus:ring-[#131517] focus:outline-none"
                    />
                    <span className="text-xs font-semibold text-[#9aa0a8]">~</span>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      aria-label="종료 예상 시간"
                      className="rounded-[9px] bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-[#5f6570] ring-1 ring-black/[0.06] focus:ring-[#131517] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Row 2: Meeting Location */}
                <div className="px-4 py-3 space-y-2">
                  <div className="flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 shrink-0 text-[#6b707a]" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-semibold text-[#7d828c]">집결지</span>
                        <button
                          type="button"
                          onClick={() => setShowSpotPresets((v) => !v)}
                          className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#4f46e5] hover:underline"
                        >
                          <span>인기 코스 선택</span>
                          <ChevronDown
                            className={`h-3 w-3 transition-transform ${
                              showSpotPresets ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <select
                          value={region}
                          onChange={(e) => handleRegionChange(e.target.value)}
                          aria-label="지역"
                          className="shrink-0 rounded-[7px] bg-white px-2 py-1 text-xs font-bold text-[#131517] ring-1 ring-black/[0.07] focus:outline-none"
                        >
                          {REGIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={venue}
                          onChange={(e) => setVenue(e.target.value)}
                          placeholder="출발지 입력 (예: 반포한강공원 달빛광장 편의점 앞)"
                          className="min-w-0 flex-1 bg-transparent text-[13.5px] font-bold text-[#131517] placeholder:font-medium placeholder:text-[#9aa0a8] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {showSpotPresets && (
                    <div className="flex flex-wrap gap-1.5 pt-1 pl-6.5">
                      {QUICK_SPOT_PRESETS.slice(0, 8).map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => handleApplySpotPreset(p)}
                          className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3c4149] ring-1 ring-black/[0.08] transition hover:bg-[#131517] hover:text-white"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 4. Heylo 4-Card Runner Specs Strip (Mockup 2 Exact Look) */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-[12px] bg-[#f5f6f8] px-3 py-2.5">
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#7d828c]">
                    <Ruler className="h-3 w-3" />
                    <span>거리 (km)</span>
                  </div>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="200"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    placeholder="10"
                    className="mt-1 w-full bg-transparent text-[14px] font-bold tabular-nums text-[#131517] focus:outline-none"
                  />
                </div>

                <div className="rounded-[12px] bg-[#f5f6f8] px-3 py-2.5">
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#7d828c]">
                    <TrendingUp className="h-3 w-3" />
                    <span>고도 (m)</span>
                  </div>
                  <input
                    type="number"
                    step="50"
                    min="0"
                    max="10000"
                    value={elevationGain}
                    onChange={(e) => setElevationGain(e.target.value)}
                    placeholder="선택"
                    className="mt-1 w-full bg-transparent text-[14px] font-bold tabular-nums text-[#131517] placeholder:font-medium placeholder:text-[#a6acb6] focus:outline-none"
                  />
                </div>

                <div className="rounded-[12px] bg-[#f5f6f8] px-3 py-2.5">
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#7d828c]">
                    <Gauge className="h-3 w-3" />
                    <span>페이스/난이도</span>
                  </div>
                  <input
                    type="text"
                    value={paceOrLevel}
                    onChange={(e) => setPaceOrLevel(e.target.value)}
                    placeholder="예: 5:30 · 중급"
                    className="mt-1 w-full bg-transparent text-[13px] font-bold text-[#131517] placeholder:font-medium placeholder:text-[#a6acb6] focus:outline-none"
                  />
                </div>

                <div className="rounded-[12px] bg-[#f5f6f8] px-3 py-2.5">
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#7d828c]">
                    <Users className="h-3 w-3" />
                    <span>정원 (명)</span>
                  </div>
                  <input
                    type="number"
                    min="2"
                    max="500"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="mt-1 w-full bg-transparent text-[14px] font-bold tabular-nums text-[#131517] focus:outline-none"
                  />
                </div>
              </div>

              {/* 5. Borderless Clean Description Area */}
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="코스 설명, 준비물(트레일화·식수·윈드브레이커), 짐 보관 여부, 뒤풀이 안내 등을 편하게 적어주세요."
                className="w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-[#3c4149] placeholder:text-[#a6acb6] focus:outline-none"
              />

              {/* 6. Collapsible Additional Host Options (Approval / Fee / Open Chat) */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#5f6570] transition hover:border-black/20 hover:text-[#131517]"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  <span>
                    추가 옵션 (승인제 · 참가비 · 오픈채팅)
                    {hasAdvancedValues ? " · 설정됨" : ""}
                  </span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                  />
                </button>

                {showAdvanced && (
                  <div className="mt-2.5 divide-y divide-black/[0.06] rounded-[14px] bg-[#f5f6f8] text-xs">
                    <div className="flex items-center justify-between px-3.5 py-2.5">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#3c4149]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#7d828c]" />
                        호스트 승인제
                      </span>
                      <button
                        type="button"
                        onClick={() => setRequireApproval((v) => !v)}
                        className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition ${
                          requireApproval ? "bg-[#131517]" : "bg-[#d4d8df]"
                        }`}
                      >
                        <span
                          className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                            requireApproval ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-between px-3.5 py-2.5">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#3c4149]">
                        <Wallet className="h-3.5 w-3.5 text-[#7d828c]" />
                        참가비 (원 · 무료 0)
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={feeKrw}
                        onChange={(e) => setFeeKrw(e.target.value)}
                        className="w-24 rounded-[8px] bg-white px-2.5 py-1 text-right text-xs font-bold tabular-nums text-[#131517] ring-1 ring-black/[0.08] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-2 px-3.5 py-2.5">
                      <LinkIcon className="h-3.5 w-3.5 shrink-0 text-[#7d828c]" />
                      <input
                        type="url"
                        value={openChatUrl}
                        onChange={(e) => setOpenChatUrl(e.target.value)}
                        placeholder="오픈채팅 / 인스타 연락 링크 (확정 참가자에게만 공개)"
                        className="w-full bg-transparent text-xs font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              {/* 7. Full-Width Deep Moss Primary CTA */}
              <button
                type="submit"
                disabled={submitting || uploadingCover}
                className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#2d4239] py-3.5 text-[14px] font-bold text-white shadow-sm transition hover:bg-[#1e3028] active:scale-[0.99] disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? "세션 게시 중..."
                    : user
                    ? "세션 바로 열기"
                    : "로그인 후 세션 열기"}
                </span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
