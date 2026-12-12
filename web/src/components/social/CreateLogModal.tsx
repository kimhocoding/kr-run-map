import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Camera,
  Check,
  Compass,
  Footprints,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Medal,
  Mountain,
  Plus,
  Search,
  Trash2,
  Trees,
  Users,
  X,
} from "lucide-react";
import {
  ACTIVITY_META,
  COVER_THEMES,
  QUICK_SPOT_PRESETS,
  type ActivityType,
  type CommunityEvent,
  type UserProfile,
} from "../../types/community";
import type {
  LogEntryKind,
  LogPresetInput,
  LogVisibility,
  OutdoorLog,
  RaceCatalogItem,
} from "../../types/social";
import { HIKING_TRAILS } from "../../data/hikingTrails";
import { REGION_DEFAULT_COORDS } from "../../services/communityService";
import {
  createOutdoorLog,
  loadRaceCatalog,
  uploadOutdoorPhoto,
} from "../../services/socialService";
import { EventPoster } from "../community/EventPoster";

interface CreateLogModalProps {
  open: boolean;
  user: UserProfile | null;
  events: CommunityEvent[];
  initialPreset?: LogPresetInput | null;
  onRequireLogin: () => void;
  onClose: () => void;
  onCreated: (log: OutdoorLog) => void;
}

const REGIONS = Object.keys(REGION_DEFAULT_COORDS);

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const CreateLogModal: React.FC<CreateLogModalProps> = ({
  open,
  user,
  events,
  initialPreset,
  onRequireLogin,
  onClose,
  onCreated,
}) => {
  const [entryKind, setEntryKind] = useState<LogEntryKind>("daily");
  const [activityType, setActivityType] = useState<ActivityType>("running");
  const [activityDate, setActivityDate] = useState(todayIso);
  const [title, setTitle] = useState("");
  const [memo, setMemo] = useState("");
  const [distanceKm, setDistanceKm] = useState("");
  const [elevationGainM, setElevationGainM] = useState("");
  const [finishTimeText, setFinishTimeText] = useState("");
  const [paceText, setPaceText] = useState("");
  const [visibility, setVisibility] = useState<LogVisibility>("public");
  const [coverTheme, setCoverTheme] = useState("midnight");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [region, setRegion] = useState("서울");
  const [city, setCity] = useState("서초구");
  const [placeName, setPlaceName] = useState("");
  const [lat, setLat] = useState<number | null>(37.5103);
  const [lng, setLng] = useState<number | null>(126.996);

  // Linked entities
  const [linkedTrailId, setLinkedTrailId] = useState<string | null>(null);
  const [linkedRaceId, setLinkedRaceId] = useState<string | null>(null);
  const [linkedRaceSeriesId, setLinkedRaceSeriesId] = useState<string | null>(null);
  const [linkedRaceName, setLinkedRaceName] = useState("");
  const [linkedRaceCategory, setLinkedRaceCategory] = useState<"road" | "trail">("road");
  const [linkedEventId, setLinkedEventId] = useState<string | null>(null);

  // Search helpers for past+current races & 100대 명산
  const [raceCatalog, setRaceCatalog] = useState<RaceCatalogItem[]>([]);
  const [raceSearch, setRaceSearch] = useState("");
  const [trailSearch, setTrailSearch] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load 1,297 current + past races lazily when modal opens
  useEffect(() => {
    if (!open) return;
    loadRaceCatalog().then(setRaceCatalog);
  }, [open]);

  // Apply preset when opening
  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialPreset) {
      setEntryKind(initialPreset.entry_kind || "daily");
      setActivityType(initialPreset.activity_type || "running");
      setActivityDate(initialPreset.activity_date || todayIso());
      setTitle(initialPreset.title || "");
      setRegion(initialPreset.region || "서울");
      setCity(initialPreset.city || "");
      setPlaceName(initialPreset.place_name || "");
      setLat(initialPreset.lat ?? 37.5665);
      setLng(initialPreset.lng ?? 126.978);
      setDistanceKm(initialPreset.distance_km ? String(initialPreset.distance_km) : "");
      setElevationGainM(initialPreset.elevation_gain_m ? String(initialPreset.elevation_gain_m) : "");
      setLinkedTrailId(initialPreset.linked_trail_id || null);
      setLinkedRaceId(initialPreset.linked_race_id || null);
      setLinkedRaceSeriesId(initialPreset.linked_race_series_id || null);
      setLinkedRaceName(initialPreset.linked_race_name || "");
      setLinkedRaceCategory(initialPreset.linked_race_category || "road");
      setLinkedEventId(initialPreset.linked_event_id || null);
      setCoverTheme(
        initialPreset.cover_theme ||
          ACTIVITY_META[initialPreset.activity_type || "running"].defaultTheme
      );
    } else {
      setEntryKind("daily");
      setActivityType("running");
      setActivityDate(todayIso());
      setTitle("");
      setMemo("");
      setDistanceKm("");
      setElevationGainM("");
      setFinishTimeText("");
      setPaceText("");
      setPhotos([]);
      setVisibility("public");
      setLinkedTrailId(null);
      setLinkedRaceId(null);
      setLinkedRaceSeriesId(null);
      setLinkedRaceName("");
      setLinkedEventId(null);
      setRaceSearch("");
      setTrailSearch("");
    }
  }, [open, initialPreset]);

  const matchedRaces = useMemo(() => {
    const q = raceSearch.trim().toLowerCase();
    if (!q) return raceCatalog.slice(0, 8);
    return raceCatalog
      .filter((r) => `${r.name} ${r.region} ${r.city} ${r.venue}`.toLowerCase().includes(q))
      .slice(0, 12);
  }, [raceCatalog, raceSearch]);

  const matchedTrails = useMemo(() => {
    const q = trailSearch.trim().toLowerCase();
    if (!q) return HIKING_TRAILS.slice(0, 8);
    return HIKING_TRAILS.filter((t) =>
      `${t.name} ${t.mountain_name} ${t.region} ${t.city}`.toLowerCase().includes(q)
    ).slice(0, 10);
  }, [trailSearch]);

  const myRecentEvents = useMemo(() => {
    if (!user) return events.slice(0, 8);
    const mine = events.filter(
      (e) => e.host_id === user.id || e.rsvps.some((r) => r.user_id === user.id)
    );
    return mine.length > 0 ? mine.slice(0, 10) : events.slice(0, 8);
  }, [events, user]);

  if (!open) return null;

  const handleSelectKind = (kind: LogEntryKind) => {
    setEntryKind(kind);
    if (kind === "mountain") {
      setActivityType("hiking");
      setCoverTheme("sunrise");
    } else if (kind === "race") {
      setActivityType(linkedRaceCategory === "trail" ? "trail" : "running");
      setCoverTheme(linkedRaceCategory === "trail" ? "forest" : "midnight");
    } else if (kind === "daily") {
      setLinkedRaceId(null);
      setLinkedRaceSeriesId(null);
      setLinkedRaceName("");
      setLinkedTrailId(null);
      setLinkedEventId(null);
    }
  };

  const handlePickCatalogRace = (item: RaceCatalogItem) => {
    setLinkedRaceId(item.id);
    setLinkedRaceSeriesId(item.series_id);
    setLinkedRaceName(item.name);
    setLinkedRaceCategory(item.category);
    setActivityType(item.category === "trail" ? "trail" : "running");
    setCoverTheme(item.category === "trail" ? "forest" : "midnight");
    if (item.event_date) setActivityDate(item.event_date);
    setRegion(item.region || "서울");
    setCity(item.city || "");
    setPlaceName(item.venue || item.name);
    setLat(item.lat);
    setLng(item.lng);
    if (item.top_km) setDistanceKm(String(item.top_km));
    if (item.top_gain) setElevationGainM(String(item.top_gain));
    if (!title.trim()) setTitle(`${item.name} 완주`);
    setRaceSearch("");
  };

  const handlePickTrail = (trailId: string) => {
    const t = HIKING_TRAILS.find((x) => x.id === trailId);
    if (!t) return;
    setLinkedTrailId(t.id);
    setActivityType(t.type === "trekking" ? "trekking" : "hiking");
    setCoverTheme(t.cover_theme);
    setRegion(t.region);
    setCity(t.city);
    setPlaceName(t.name);
    setLat(t.lat);
    setLng(t.lng);
    setDistanceKm(String(t.distance_km));
    setElevationGainM(String(t.elevation_gain_m));
    if (!title.trim()) setTitle(`${t.name} 산행 완등`);
    setTrailSearch("");
  };

  const handlePickEvent = (ev: CommunityEvent) => {
    setLinkedEventId(ev.id);
    setActivityType(ev.activity_type);
    setCoverTheme(ev.cover_theme);
    setActivityDate(ev.start_at.slice(0, 10));
    setRegion(ev.region);
    setCity(ev.city);
    setPlaceName(ev.venue);
    setLat(ev.lat);
    setLng(ev.lng);
    if (ev.distance_km) setDistanceKm(String(ev.distance_km));
    if (ev.elevation_gain_m) setElevationGainM(String(ev.elevation_gain_m));
    if (!title.trim()) setTitle(`${ev.title} 함께 달렸어요`);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!user) {
      onRequireLogin();
      return;
    }
    const files = Array.from(e.target.files || []).slice(0, 4 - photos.length);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const url = await uploadOutdoorPhoto(file, user.id, "logs");
        uploaded.push(url);
      }
      setPhotos((prev) => [...prev, ...uploaded].slice(0, 4));
    } catch (err) {
      setError(err instanceof Error ? err.message : "사진 업로드 중 오류가 발생했습니다.");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    const finalTitle =
      title.trim() ||
      (entryKind === "race" && linkedRaceName.trim() ? `${linkedRaceName.trim()} 완주` : "");
    if (!finalTitle) {
      setError("기록 제목을 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const regCoords = REGION_DEFAULT_COORDS[region] || { lat: 37.5665, lng: 126.978, city: "" };
      const parsedDist = distanceKm.trim() ? Number(distanceKm) : null;
      const parsedEle = elevationGainM.trim() ? Math.round(Number(elevationGainM)) : null;

      const created = await createOutdoorLog(
        {
          activity_date: activityDate,
          activity_type: activityType,
          entry_kind: entryKind,
          title: finalTitle,
          memo,
          distance_km: parsedDist !== null && !Number.isNaN(parsedDist) ? parsedDist : null,
          elevation_gain_m: parsedEle !== null && !Number.isNaN(parsedEle) ? parsedEle : null,
          pace_text: paceText.trim() || null,
          finish_time_text: finishTimeText.trim() || null,
          photos,
          cover_theme: coverTheme,
          visibility,
          region,
          city: city.trim() || regCoords.city,
          place_name: placeName.trim() || linkedRaceName.trim() || region,
          lat: lat ?? regCoords.lat,
          lng: lng ?? regCoords.lng,
          linked_trail_id: entryKind === "mountain" ? linkedTrailId : linkedTrailId,
          linked_race_id: entryKind === "race" ? linkedRaceId : null,
          linked_race_series_id:
            entryKind === "race"
              ? linkedRaceSeriesId || (linkedRaceName.trim() ? `custom:${linkedRaceName.trim()}` : null)
              : null,
          linked_race_name: entryKind === "race" ? linkedRaceName.trim() || finalTitle : null,
          linked_race_category: entryKind === "race" ? linkedRaceCategory : null,
          linked_event_id: entryKind === "session" ? linkedEventId : null,
        },
        user
      );
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "기록 저장 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const parsedDistNum = distanceKm ? Number(distanceKm) : null;

  return (
    <div className="fixed inset-0 z-[980] flex items-center justify-center bg-black/45 p-3 sm:p-5 backdrop-blur-[2px]">
      <div className="relative flex max-h-[92dvh] w-full max-w-[900px] flex-col overflow-hidden rounded-[22px] border border-black/[0.08] bg-[#f7f8f9] shadow-2xl">
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-black/[0.07] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-bold tracking-[-0.02em] text-[#131517]">
              아웃도어 기록 남기기
            </span>
            <span className="rounded-full bg-[#eceef1] px-2 py-0.5 text-[11px] font-semibold text-[#5f6570]">
              날짜별 추억 · 족적 지도 자동 저장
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

        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-[270px_1fr]">
            {/* LEFT COLUMN: Photo Upload (up to 4) + Poster Preview */}
            <div className="space-y-3.5">
              <EventPoster
                activityType={activityType}
                coverTheme={coverTheme}
                coverImageUrl={photos[0] || null}
                footerLabel={activityDate.replaceAll("-", ".")}
                distanceKm={parsedDistNum && !Number.isNaN(parsedDistNum) ? parsedDistNum : null}
                region={placeName.trim() || region}
                size="studio"
              />

              {/* Photo Upload Grid (max 4, auto WebP compressed) */}
              <div className="rounded-[14px] border border-black/[0.07] bg-white p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-bold text-[#3c4149]">
                    사진 첨부 ({photos.length}/4)
                  </span>
                  <span className="text-[10px] font-medium text-[#8a9099]">WebP 자동 압축</span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {photos.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="group relative aspect-square overflow-hidden rounded-[8px] bg-[#eceef1]"
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/65 text-white opacity-90 hover:bg-black"
                        aria-label="사진 삭제"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                  {photos.length < 4 && (
                    <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-[8px] border border-dashed border-black/20 bg-[#f7f8f9] text-[#6b707a] transition hover:border-[#131517] hover:text-[#131517]">
                      {uploadingPhoto ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Camera className="h-4 w-4" />
                          <span className="mt-0.5 text-[9.5px] font-bold">추가</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        disabled={uploadingPhoto}
                        onChange={handlePhotoUpload}
                      />
                    </label>
                  )}
                </div>

                {/* Cover Theme Swatches when no photos */}
                {photos.length === 0 && (
                  <div className="pt-1">
                    <div className="mb-1.5 text-[10.5px] font-semibold text-[#7d828c]">
                      사진 없을 때 기본 카드 테마
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {COVER_THEMES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          title={t.name}
                          onClick={() => setCoverTheme(t.id)}
                          className={`h-7 w-full rounded-[7px] transition ${
                            coverTheme === t.id
                              ? "ring-2 ring-[#131517] ring-offset-2"
                              : "opacity-85 hover:opacity-100"
                          }`}
                          style={{ background: t.bg }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Visibility Toggle */}
              <div className="grid grid-cols-2 gap-1 rounded-[12px] border border-black/[0.07] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setVisibility("public")}
                  className={`flex items-center justify-center gap-1 rounded-[8px] py-2 text-xs font-bold transition ${
                    visibility === "public"
                      ? "bg-[#131517] text-white"
                      : "text-[#6b707a] hover:text-[#131517]"
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>전체 공개</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility("private")}
                  className={`flex items-center justify-center gap-1 rounded-[8px] py-2 text-xs font-bold transition ${
                    visibility === "private"
                      ? "bg-[#131517] text-white"
                      : "text-[#6b707a] hover:text-[#131517]"
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>나만 보기</span>
                </button>
              </div>
            </div>

            {/* RIGHT COLUMN: Structured Outdoor Log Form */}
            <div className="space-y-4">
              {/* 1. Entry Kind Selector (Daily / Race / 100 Mountains / Session) */}
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {(
                  [
                    { id: "daily" as const, label: "일상 기록", Icon: Footprints },
                    { id: "race" as const, label: "대회 완주", Icon: Medal },
                    { id: "mountain" as const, label: "100대 명산", Icon: Mountain },
                    { id: "session" as const, label: "세션 후기", Icon: Users },
                  ] as const
                ).map((item) => {
                  const active = entryKind === item.id;
                  const Icon = item.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectKind(item.id)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-[11px] border py-2 text-xs font-bold transition ${
                        active
                          ? "border-[#131517] bg-[#131517] text-white shadow-xs"
                          : "border-black/[0.08] bg-white text-[#5f6570] hover:border-black/20 hover:text-[#131517]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 2. Contextual Entity Linker */}
              {entryKind === "race" && (
                <div className="rounded-[14px] border border-[#1d63dc]/20 bg-white p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#131517]">
                      🏅 완주한 마라톤 · 트레일 대회 선택 (과거·현재 1,297개 검색 + 직접 입력)
                    </span>
                    <div className="inline-flex rounded-[8px] bg-[#f2f4f7] p-0.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setLinkedRaceCategory("road");
                          setActivityType("running");
                        }}
                        className={`rounded-[6px] px-2 py-0.5 ${
                          linkedRaceCategory === "road" ? "bg-white text-[#1d63dc] shadow-xs" : "text-[#6b707a]"
                        }`}
                      >
                        로드 마라톤
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLinkedRaceCategory("trail");
                          setActivityType("trail");
                        }}
                        className={`rounded-[6px] px-2 py-0.5 ${
                          linkedRaceCategory === "trail" ? "bg-white text-[#0d7a48] shadow-xs" : "text-[#6b707a]"
                        }`}
                      >
                        트레일 대회
                      </button>
                    </div>
                  </div>

                  {/* Direct input or search */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
                    <input
                      type="text"
                      value={raceSearch}
                      onChange={(e) => setRaceSearch(e.target.value)}
                      placeholder="대회 검색 (예: JTBC, 춘천마라톤, 코리아50K, 트랜스제주)..."
                      className="w-full rounded-[9px] border border-black/[0.08] bg-[#f7f8f9] py-2 pr-3 pl-8 text-xs font-medium text-[#131517] focus:border-[#131517]/30 focus:bg-white focus:outline-none"
                    />
                  </div>

                  {raceSearch.trim() && (
                    <div className="max-h-40 overflow-y-auto rounded-[10px] border border-black/[0.07] divide-y divide-black/[0.05]">
                      {matchedRaces.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => handlePickCatalogRace(r)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[#f7f8f9]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold text-[#131517]">{r.name}</div>
                            <div className="text-[11px] text-[#7d828c] tabular-nums">
                              {r.event_date} · {r.region} {r.city} ·{" "}
                              {r.category === "trail" ? "트레일" : "로드"}
                            </div>
                          </div>
                          {r.is_past && (
                            <span className="shrink-0 rounded bg-[#eceef1] px-1.5 py-0.5 text-[10px] font-bold text-[#5f6570]">
                              과거 대회
                            </span>
                          )}
                        </button>
                      ))}
                      {matchedRaces.length === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setLinkedRaceName(raceSearch.trim());
                            setLinkedRaceId(null);
                            setLinkedRaceSeriesId(`custom:${raceSearch.trim()}`);
                            if (!title.trim()) setTitle(`${raceSearch.trim()} 완주`);
                            setRaceSearch("");
                          }}
                          className="flex w-full items-center gap-1.5 px-3 py-2.5 text-left text-xs font-bold text-[#1d63dc] hover:bg-[#e8f1fd]/50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>&quot;{raceSearch.trim()}&quot; 직접 대회명으로 등록하기</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Selected / Editable Race Name */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={linkedRaceName}
                      onChange={(e) => setLinkedRaceName(e.target.value)}
                      placeholder="직접 입력도 가능 (예: 2026 고베마라톤, 2024 동아마라톤)"
                      className="flex-1 rounded-[9px] border border-black/[0.08] bg-[#f7f8f9] px-3 py-1.5 text-xs font-bold text-[#131517] focus:border-[#131517]/30 focus:bg-white focus:outline-none"
                    />
                    {linkedRaceName && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e4f5ec] px-2 py-1 text-[10.5px] font-bold text-[#0d7a48]">
                        <Check className="h-3 w-3" />
                        족적 연결됨
                      </span>
                    )}
                  </div>
                </div>
              )}

              {entryKind === "mountain" && (
                <div className="rounded-[14px] border border-amber-500/25 bg-white p-3.5 space-y-2">
                  <div className="text-xs font-bold text-[#131517]">
                    ⛰️ 산림청 100대 명산 · 둘레길 태그 (스탬프 자동 집계)
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
                    <input
                      type="text"
                      value={trailSearch}
                      onChange={(e) => setTrailSearch(e.target.value)}
                      placeholder="산 이름 검색 (예: 북한산, 설악산, 한라산, 지리산)..."
                      className="w-full rounded-[9px] border border-black/[0.08] bg-[#f7f8f9] py-2 pr-3 pl-8 text-xs font-medium text-[#131517] focus:border-[#131517]/30 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {matchedTrails.map((t) => {
                      const active = linkedTrailId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handlePickTrail(t.id)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                              ? "bg-[#131517] text-white"
                              : "bg-[#f2f4f7] text-[#3c4149] hover:bg-[#e2e5ea]"
                          }`}
                        >
                          {t.mountain_name} ({t.region})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {entryKind === "session" && (
                <div className="rounded-[14px] border border-indigo-500/20 bg-white p-3.5 space-y-2">
                  <div className="text-xs font-bold text-[#131517]">
                    👥 함께한 런맵 세션 연결 (세션 후기로 자동 묶임)
                  </div>
                  {myRecentEvents.length === 0 ? (
                    <p className="text-xs text-[#7d828c]">연결할 세션이 아직 없습니다.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-1.5 max-h-36 overflow-y-auto">
                      {myRecentEvents.map((ev) => {
                        const active = linkedEventId === ev.id;
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => handlePickEvent(ev)}
                            className={`flex items-center justify-between rounded-[9px] border px-3 py-2 text-left text-xs transition ${
                              active
                                ? "border-[#131517] bg-[#131517] text-white"
                                : "border-black/[0.07] bg-[#f7f8f9] text-[#131517] hover:bg-[#eceef1]"
                            }`}
                          >
                            <span className="truncate font-bold">{ev.title}</span>
                            <span className="ml-2 shrink-0 text-[10.5px] opacity-75 tabular-nums">
                              {ev.start_at.slice(0, 10)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 3. Title + Activity Date */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_160px]">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="오늘의 아웃도어 제목 (예: 반포한강 새벽 10K 이지런)"
                  maxLength={120}
                  className="w-full rounded-[12px] border border-black/[0.09] bg-white px-3.5 py-2.5 text-[15px] font-bold text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517]/40 focus:outline-none"
                />
                <div className="relative">
                  <Calendar className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7d828c]" />
                  <input
                    type="date"
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                    required
                    className="w-full rounded-[12px] border border-black/[0.09] bg-white py-2.5 pr-2.5 pl-8.5 text-xs font-bold tabular-nums text-[#131517] focus:border-[#131517]/40 focus:outline-none"
                  />
                </div>
              </div>

              {/* 4. Activity Type Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "running" as const, label: "러닝", Icon: Footprints },
                    { id: "trail" as const, label: "트레일러닝", Icon: Mountain },
                    { id: "hiking" as const, label: "하이킹", Icon: Compass },
                    { id: "trekking" as const, label: "트래킹", Icon: Trees },
                  ] as const
                ).map((a) => {
                  const Icon = a.Icon;
                  const active = activityType === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setActivityType(a.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition ${
                        active
                          ? "bg-[#131517] text-white"
                          : "bg-white text-[#5f6570] ring-1 ring-black/[0.08] hover:text-[#131517]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{a.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 5. Metrics Row */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-[11px] border border-black/[0.07] bg-white px-3 py-2">
                  <label className="block text-[10px] font-bold text-[#7d828c]">거리 (km)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    placeholder="10.0"
                    className="mt-0.5 w-full text-sm font-bold tabular-nums text-[#131517] focus:outline-none"
                  />
                </div>
                <div className="rounded-[11px] border border-black/[0.07] bg-white px-3 py-2">
                  <label className="block text-[10px] font-bold text-[#7d828c]">상승고도 (m)</label>
                  <input
                    type="number"
                    step="10"
                    min="0"
                    value={elevationGainM}
                    onChange={(e) => setElevationGainM(e.target.value)}
                    placeholder="350"
                    className="mt-0.5 w-full text-sm font-bold tabular-nums text-[#131517] focus:outline-none"
                  />
                </div>
                <div className="rounded-[11px] border border-black/[0.07] bg-white px-3 py-2">
                  <label className="block text-[10px] font-bold text-[#7d828c]">완주/소요 시간</label>
                  <input
                    type="text"
                    value={finishTimeText}
                    onChange={(e) => setFinishTimeText(e.target.value)}
                    placeholder="예: 3:42:10"
                    className="mt-0.5 w-full text-sm font-bold tabular-nums text-[#131517] focus:outline-none"
                  />
                </div>
                <div className="rounded-[11px] border border-black/[0.07] bg-white px-3 py-2">
                  <label className="block text-[10px] font-bold text-[#7d828c]">페이스 / 강도</label>
                  <input
                    type="text"
                    value={paceText}
                    onChange={(e) => setPaceText(e.target.value)}
                    placeholder="5:15/km"
                    className="mt-0.5 w-full text-sm font-bold tabular-nums text-[#131517] focus:outline-none"
                  />
                </div>
              </div>

              {/* 6. Location (for Footprint Map) */}
              <div className="rounded-[13px] border border-black/[0.07] bg-white p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#3c4149]">
                  <MapPin className="h-3.5 w-3.5 text-[#7d828c]" />
                  <span>위치 (내 족적 지도에 표시됨)</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={region}
                    onChange={(e) => {
                      const nextReg = e.target.value;
                      setRegion(nextReg);
                      const def = REGION_DEFAULT_COORDS[nextReg];
                      if (def) {
                        setCity(def.city);
                        setLat(def.lat);
                        setLng(def.lng);
                      }
                    }}
                    className="rounded-[9px] border border-black/[0.08] bg-[#f7f8f9] px-2.5 py-1.5 text-xs font-semibold text-[#131517] focus:outline-none"
                  >
                    {REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                    <option value="해외">해외</option>
                  </select>
                  <input
                    type="text"
                    value={placeName}
                    onChange={(e) => setPlaceName(e.target.value)}
                    placeholder="장소명 (예: 반포한강공원, 고베시)"
                    className="col-span-2 rounded-[9px] border border-black/[0.08] bg-[#f7f8f9] px-2.5 py-1.5 text-xs font-medium text-[#131517] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {QUICK_SPOT_PRESETS.slice(0, 6).map((sp) => (
                    <button
                      key={sp.label}
                      type="button"
                      onClick={() => {
                        setRegion(sp.region);
                        setCity(sp.city);
                        setPlaceName(sp.label);
                        setLat(sp.lat);
                        setLng(sp.lng);
                      }}
                      className="rounded-full bg-[#f2f4f7] px-2 py-0.5 text-[10.5px] font-semibold text-[#5f6570] hover:bg-[#e2e5ea] hover:text-[#131517]"
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 7. Memo */}
              <textarea
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder="그날의 날씨, 코스 컨디션, 함께 달린 추억을 남겨보세요..."
                className="w-full resize-none rounded-[12px] border border-black/[0.08] bg-white p-3 text-xs leading-relaxed font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517]/35 focus:outline-none"
              />

              {error && (
                <div className="rounded-[10px] bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#131517] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-black disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                <span>아웃도어 기록 저장하기</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
