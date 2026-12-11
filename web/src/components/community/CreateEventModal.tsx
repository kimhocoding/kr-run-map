import React, { useEffect, useState } from "react";
import {
  Calendar,
  Compass,
  Footprints,
  Image as ImageIcon,
  Link as LinkIcon,
  MapPin,
  Mountain,
  ShieldCheck,
  Trees,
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
import { EventPoster } from "./EventPoster";
import type { SessionTemplatePreset } from "../DashboardHome";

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
  const [showImageInput, setShowImageInput] = useState(false);

  const [dateStr, setDateStr] = useState(() => defaultDateStr(3));
  const [startTime, setStartTime] = useState("07:30");
  const [endTime, setEndTime] = useState("09:30");

  const [region, setRegion] = useState("서울");
  const [city, setCity] = useState("서초구");
  const [venue, setVenue] = useState("");
  const [lat, setLat] = useState(37.5103);
  const [lng, setLng] = useState(126.996);

  const [distanceKm, setDistanceKm] = useState("10");
  const [elevationGain, setElevationGain] = useState("");
  const [paceOrLevel, setPaceOrLevel] = useState("");
  const [capacity, setCapacity] = useState("12");
  const [requireApproval, setRequireApproval] = useState(false);
  const [feeKrw, setFeeKrw] = useState("0");
  const [openChatUrl, setOpenChatUrl] = useState("");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !initialPreset) return;
    setTitle(initialPreset.title);
    setActivityType(initialPreset.activity_type);
    setCoverTheme(initialPreset.cover_theme);
    setCoverImageUrl("");
    setRegion(initialPreset.region);
    setCity(initialPreset.city);
    setVenue(initialPreset.venue);
    setLat(initialPreset.lat);
    setLng(initialPreset.lng);
    setDistanceKm(String(initialPreset.distance_km));
    setElevationGain(initialPreset.elevation_gain_m ? String(initialPreset.elevation_gain_m) : "");
    setPaceOrLevel(initialPreset.pace_or_level);
    setDescription(initialPreset.description);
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

  const handleApplyPreset = (preset: (typeof QUICK_SPOT_PRESETS)[number]) => {
    setRegion(preset.region);
    setCity(preset.city);
    setVenue(preset.venue);
    setLat(preset.lat);
    setLng(preset.lng);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    if (title.trim().length < 2) {
      setError("모임 이름을 2글자 이상 입력해 주세요.");
      return;
    }
    if (!venue.trim()) {
      setError("집결 장소(출발지)를 입력하거나 아래 인기 코스에서 선택해 주세요.");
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
          `${region} ${venue.trim()}에서 함께하는 ${ACTIVITY_META[activityType].label} 모임입니다.`,
        open_chat_url: openChatUrl.trim() || null,
        cover_theme: coverTheme,
        cover_image_url: coverImageUrl.trim() || null,
      };
      const created = await createCommunityEvent(payload, user);
      onCreated(created);
      onClose();
      // Reset basic fields for next time
      setTitle("");
      setVenue("");
      setDescription("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "모임 생성 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[950] flex items-center justify-center bg-black/45 p-3 sm:p-5 backdrop-blur-[2px]">
      <div className="relative flex max-h-[92dvh] w-full max-w-[880px] flex-col overflow-hidden rounded-[22px] border border-black/[0.08] bg-[#f7f8f9] shadow-2xl">
        {/* Top Studio Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-black/[0.07] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-bold tracking-[-0.02em] text-[#131517]">
              새 모임 만들기
            </span>
            <span className="rounded-full bg-[#eceef1] px-2 py-0.5 text-[11px] font-semibold text-[#5f6570]">
              러닝 · 트레일 · 하이킹 · 트래킹
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-full p-1.5 text-[#7d828c] transition hover:bg-[#f0f1f4] hover:text-[#131517]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Luma 2-Column Event Studio Body */}
        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[270px_1fr]">
            {/* Left Column: Live Cover Poster Preview + Theme Swatches */}
            <div className="space-y-3.5">
              <EventPoster
                title={title}
                activityType={activityType}
                coverTheme={coverTheme}
                coverImageUrl={coverImageUrl.trim() || null}
                startAt={startIso}
                distanceKm={parsedDist}
                region={region}
                size="studio"
              />

              {/* Theme Picker */}
              <div className="rounded-[14px] border border-black/[0.07] bg-white p-3">
                <div className="mb-2 flex items-center justify-between text-[11.5px] font-bold text-[#3c4149]">
                  <span>포스터 테마</span>
                  <button
                    type="button"
                    onClick={() => setShowImageInput((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1d63dc] hover:underline"
                  >
                    <ImageIcon className="h-3 w-3" />
                    <span>이미지 URL</span>
                  </button>
                </div>

                <div className="grid grid-cols-6 gap-1.5">
                  {COVER_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      title={t.name}
                      onClick={() => {
                        setCoverTheme(t.id);
                        setCoverImageUrl("");
                      }}
                      className={`h-8 w-full rounded-[8px] transition ${
                        coverTheme === t.id && !coverImageUrl
                          ? "ring-2 ring-[#131517] ring-offset-2"
                          : "opacity-85 hover:opacity-100"
                      }`}
                      style={{ background: t.bg }}
                    />
                  ))}
                </div>

                {showImageInput && (
                  <input
                    type="url"
                    value={coverImageUrl}
                    onChange={(e) => setCoverImageUrl(e.target.value)}
                    placeholder="https://... (선택 커버 이미지 URL)"
                    className="mt-2.5 w-full rounded-[8px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-1.5 text-xs text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                  />
                )}
              </div>

              {/* Host Card */}
              <div className="rounded-[14px] border border-black/[0.07] bg-white p-3 text-xs">
                <div className="text-[11px] font-semibold text-[#8a9099]">호스트</div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="font-bold text-[#131517]">
                    {user ? user.display_name : "로그인이 필요합니다"}
                  </span>
                  {!user && (
                    <button
                      type="button"
                      onClick={onRequireLogin}
                      className="rounded-[7px] bg-[#131517] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      로그인
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Luma Clean Stacked Event Editor */}
            <div className="space-y-4">
              {/* Activity Type Selector */}
              <div className="grid grid-cols-4 gap-1.5 rounded-[12px] border border-black/[0.07] bg-white p-1">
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
                      className={`flex items-center justify-center gap-1 rounded-[9px] py-2 text-xs font-bold transition ${
                        active
                          ? "bg-[#131517] text-white shadow-xs"
                          : "text-[#5f6570] hover:bg-[#f7f8f9] hover:text-[#131517]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Large Luma Inline Event Title */}
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="모임 이름 (예: 토요일 새벽 반포한강 10K 이지런)"
                className="w-full rounded-[14px] border border-black/[0.08] bg-white px-4 py-3.5 text-[20px] font-bold tracking-[-0.02em] text-[#131517] placeholder:text-[#a6acb6] focus:border-[#131517] focus:outline-none"
              />

              {/* Date & Time Card */}
              <div className="rounded-[14px] border border-black/[0.07] bg-white p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#3c4149]">
                  <Calendar className="h-3.5 w-3.5 text-[#7d828c]" />
                  <span>일정 및 시간</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#7d828c]">
                      날짜
                    </label>
                    <input
                      type="date"
                      required
                      value={dateStr}
                      onChange={(e) => setDateStr(e.target.value)}
                      className="w-full rounded-[9px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-2 text-xs font-semibold text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#7d828c]">
                      시작 시간
                    </label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full rounded-[9px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-2 text-xs font-semibold text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#7d828c]">
                      종료 예상
                    </label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full rounded-[9px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-2 text-xs font-semibold text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Location Card with Quick Spot Presets */}
              <div className="rounded-[14px] border border-black/[0.07] bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#3c4149]">
                    <MapPin className="h-3.5 w-3.5 text-[#7d828c]" />
                    <span>집결 위치</span>
                  </div>
                  <span className="text-[10.5px] font-medium text-[#8a9099] tabular-nums">
                    지도 좌표 {lat.toFixed(3)}, {lng.toFixed(3)}
                  </span>
                </div>

                <div className="grid grid-cols-[100px_1fr] gap-2">
                  <select
                    value={region}
                    onChange={(e) => handleRegionChange(e.target.value)}
                    className="rounded-[9px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-2 text-xs font-semibold text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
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
                    placeholder="집결 장소 (예: 반포한강공원 달빛광장 편의점 앞)"
                    className="w-full rounded-[9px] border border-black/[0.1] bg-[#f7f8f9] px-3 py-2 text-xs font-semibold text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1 pt-0.5">
                  <span className="mr-1 self-center text-[10.5px] font-semibold text-[#8a9099]">
                    인기 코스:
                  </span>
                  {QUICK_SPOT_PRESETS.slice(0, 8).map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => handleApplyPreset(p)}
                      className="rounded-full border border-black/[0.07] bg-[#f7f8f9] px-2 py-0.5 text-[11px] font-semibold text-[#4b525c] transition hover:border-black/20 hover:bg-[#eceef1] hover:text-[#131517]"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Course Specs (Distance / Elevation / Pace) */}
              <div className="grid grid-cols-3 gap-2 rounded-[14px] border border-black/[0.07] bg-white p-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#7d828c]">
                    예상 거리 (km)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="200"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    placeholder="10"
                    className="w-full rounded-[9px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-2 text-xs font-semibold text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#7d828c]">
                    획득 고도 (m)
                  </label>
                  <input
                    type="number"
                    step="50"
                    min="0"
                    max="10000"
                    value={elevationGain}
                    onChange={(e) => setElevationGain(e.target.value)}
                    placeholder="선택 (예: 650)"
                    className="w-full rounded-[9px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-2 text-xs font-semibold text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#7d828c]">
                    페이스 · 난이도
                  </label>
                  <input
                    type="text"
                    value={paceOrLevel}
                    onChange={(e) => setPaceOrLevel(e.target.value)}
                    placeholder={ACTIVITY_META[activityType].pacePlaceholder}
                    className="w-full rounded-[9px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-2 text-xs font-semibold text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Event Options (Luma Iconic Settings Rows: Capacity, Approval, Fee) */}
              <div className="divide-y divide-black/[0.06] rounded-[14px] border border-black/[0.07] bg-white text-xs">
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-2 font-semibold text-[#3c4149]">
                    <Users className="h-3.5 w-3.5 text-[#7d828c]" />
                    모집 정원 (명)
                  </span>
                  <input
                    type="number"
                    min="2"
                    max="500"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-20 rounded-[8px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-1 text-right text-xs font-bold text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <div>
                    <div className="inline-flex items-center gap-2 font-semibold text-[#3c4149]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#7d828c]" />
                      호스트 승인제
                    </div>
                    <p className="pl-5.5 text-[11px] text-[#8a9099]">
                      켜면 호스트가 신청자를 직접 승인해야 참가가 확정됩니다.
                    </p>
                  </div>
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
                    참가비 (원 · 무료는 0)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={feeKrw}
                    onChange={(e) => setFeeKrw(e.target.value)}
                    className="w-24 rounded-[8px] border border-black/[0.1] bg-[#f7f8f9] px-2.5 py-1 text-right text-xs font-bold text-[#131517] focus:border-[#131517] focus:bg-white focus:outline-none"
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

              {/* Description */}
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="코스 설명, 준비물(헤드랜턴·트레일화·식수), 짐 보관 여부, 뒤풀이 안내 등을 적어주세요."
                className="w-full rounded-[14px] border border-black/[0.08] bg-white px-3.5 py-3 text-xs leading-relaxed text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517] focus:outline-none"
              />

              {error && (
                <div className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-[12px] bg-[#131517] py-3 text-[14px] font-bold text-white shadow-sm transition hover:bg-black active:scale-[0.99] disabled:opacity-60"
              >
                {submitting
                  ? "모임 게시 중..."
                  : user
                  ? "모임 개설하기"
                  : "로그인 후 모임 개설하기"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
