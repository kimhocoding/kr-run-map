import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  Camera,
  Check,
  Clock,
  Compass,
  Footprints,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Medal,
  Mountain,
  Plus,
  Ruler,
  Search,
  Sparkles,
  Trash2,
  Trees,
  TrendingUp,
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
import { extractPhotoExif } from "../../utils/exifReader";
import { MiniLocationMap } from "../common/MiniLocationMap";

interface CreateLogModalProps {
  open: boolean;
  user: UserProfile | null;
  events: CommunityEvent[];
  initialPreset?: LogPresetInput | null;
  onRequireLogin: () => void;
  onClose: () => void;
  onCreated: (log: OutdoorLog) => void;
}

type ActivePanel = "none" | "location" | "link" | "metrics" | "activity";
type LinkTab = "mountain" | "race" | "session";

interface PlaceSearchResult {
  id: string;
  name: string;
  sub: string;
  lat: number;
  lng: number;
  region: string;
  city: string;
  source: "local" | "map";
}

const REGIONS = Object.keys(REGION_DEFAULT_COORDS);

const KOREAN_PROVINCE_MAP: [string, string][] = [
  ["서울", "서울"],
  ["부산", "부산"],
  ["대구", "대구"],
  ["인천", "인천"],
  ["광주", "광주"],
  ["대전", "대전"],
  ["울산", "울산"],
  ["세종", "세종"],
  ["경기", "경기"],
  ["강원", "강원"],
  ["충청북", "충북"],
  ["충북", "충북"],
  ["충청남", "충남"],
  ["충남", "충남"],
  ["전라북", "전북"],
  ["전북", "전북"],
  ["전라남", "전남"],
  ["전남", "전남"],
  ["경상북", "경북"],
  ["경북", "경북"],
  ["경상남", "경남"],
  ["경남", "경남"],
  ["제주", "제주"],
];

function inferRegionFromNominatim(
  address: Record<string, string> | undefined,
  lat: number,
  lng: number
): { region: string; city: string } {
  const candidates = [
    address?.province,
    address?.state,
    address?.city,
    address?.county,
  ].filter(Boolean) as string[];

  for (const raw of candidates) {
    for (const [prefix, mapped] of KOREAN_PROVINCE_MAP) {
      if (raw.includes(prefix) && REGIONS.includes(mapped)) {
        const cityPart =
          address?.borough ||
          address?.suburb ||
          address?.town ||
          address?.county ||
          address?.city ||
          "";
        const cleanCity = cityPart.includes(prefix) ? "" : cityPart;
        return { region: mapped, city: cleanCity };
      }
    }
  }

  // Korea rough bounding box fallback
  if (lat >= 33.0 && lat <= 38.8 && lng >= 124.5 && lng <= 131.2) {
    return findNearestRegion(lat, lng);
  }
  const overseasCity = address?.city || address?.town || address?.state || address?.country || "";
  return { region: REGIONS.includes("해외") ? "해외" : "서울", city: overseasCity };
}

function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function findNearestRegion(lat: number, lng: number): { region: string; city: string } {
  let bestRegion = "서울";
  let bestCity = "";
  let bestDist = Infinity;
  for (const [r, coord] of Object.entries(REGION_DEFAULT_COORDS)) {
    const d = Math.hypot(coord.lat - lat, coord.lng - lng);
    if (d < bestDist) {
      bestDist = d;
      bestRegion = r;
      bestCity = coord.city;
    }
  }
  return { region: bestRegion, city: bestCity };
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
  const [coverTheme, setCoverTheme] = useState("alpine");
  const [photos, setPhotos] = useState<string[]>([]);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [exifAutoLocated, setExifAutoLocated] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [region, setRegion] = useState("서울");
  const [city, setCity] = useState("서초구");
  const [placeName, setPlaceName] = useState("");
  const [lat, setLat] = useState<number>(37.5103);
  const [lng, setLng] = useState<number>(126.996);

  // Linked entities
  const [linkedTrailId, setLinkedTrailId] = useState<string | null>(null);
  const [linkedRaceId, setLinkedRaceId] = useState<string | null>(null);
  const [linkedRaceSeriesId, setLinkedRaceSeriesId] = useState<string | null>(null);
  const [linkedRaceName, setLinkedRaceName] = useState("");
  const [linkedRaceCategory, setLinkedRaceCategory] = useState<"road" | "trail">("road");
  const [linkedEventId, setLinkedEventId] = useState<string | null>(null);

  // Active lightweight popover drawer
  const [activePanel, setActivePanel] = useState<ActivePanel>("none");
  const [linkTab, setLinkTab] = useState<LinkTab>("mountain");

  // Search catalogs
  const [raceCatalog, setRaceCatalog] = useState<RaceCatalogItem[]>([]);
  const [raceSearch, setRaceSearch] = useState("");
  const [trailSearch, setTrailSearch] = useState("");

  // Real-world map place search (local spots/trails + OpenStreetMap Nominatim)
  const [placeQuery, setPlaceQuery] = useState("");
  const [remotePlaceResults, setRemotePlaceResults] = useState<PlaceSearchResult[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [placeSearchError, setPlaceSearchError] = useState<string | null>(null);
  const placeAbortRef = useRef<AbortController | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dateInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    loadRaceCatalog().then(setRaceCatalog);
  }, [open]);

  // Apply preset when opening
  useEffect(() => {
    if (!open) return;
    setError(null);
    setExifAutoLocated(false);
    setActivePhotoIdx(0);
    setActivePanel("none");

    if (initialPreset) {
      const kind = initialPreset.entry_kind || "daily";
      setEntryKind(kind);
      setActivityType(initialPreset.activity_type || "running");
      setActivityDate(initialPreset.activity_date || todayIso());
      setTitle(initialPreset.title || "");
      setMemo("");
      setPhotos([]);
      setRegion(initialPreset.region || "서울");
      setCity(initialPreset.city || "");
      setPlaceName(initialPreset.place_name || "");
      setLat(initialPreset.lat ?? 37.5665);
      setLng(initialPreset.lng ?? 126.978);
      setDistanceKm(initialPreset.distance_km ? String(initialPreset.distance_km) : "");
      setElevationGainM(initialPreset.elevation_gain_m ? String(initialPreset.elevation_gain_m) : "");
      setFinishTimeText("");
      setPaceText("");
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
      if (kind === "race" && !initialPreset.linked_race_name) {
        setLinkTab("race");
        setActivePanel("link");
      } else if (kind === "mountain" && !initialPreset.linked_trail_id) {
        setLinkTab("mountain");
        setActivePanel("link");
      }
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
      setRegion("서울");
      setCity("서초구");
      setPlaceName("");
      setLat(37.5103);
      setLng(126.996);
      setLinkedTrailId(null);
      setLinkedRaceId(null);
      setLinkedRaceSeriesId(null);
      setLinkedRaceName("");
      setLinkedEventId(null);
      setRaceSearch("");
      setTrailSearch("");
      setCoverTheme("alpine");
    }
  }, [open, initialPreset]);

  const matchedRaces = useMemo(() => {
    const q = raceSearch.trim().toLowerCase();
    if (!q) return raceCatalog.slice(0, 6);
    return raceCatalog
      .filter((r) => `${r.name} ${r.region} ${r.city} ${r.venue}`.toLowerCase().includes(q))
      .slice(0, 10);
  }, [raceCatalog, raceSearch]);

  const matchedTrails = useMemo(() => {
    const q = trailSearch.trim().toLowerCase();
    if (!q) return HIKING_TRAILS.slice(0, 8);
    return HIKING_TRAILS.filter((t) =>
      `${t.name} ${t.mountain_name} ${t.region} ${t.city}`.toLowerCase().includes(q)
    ).slice(0, 10);
  }, [trailSearch]);

  const myRecentEvents = useMemo(() => {
    if (!user) return events.slice(0, 6);
    const mine = events.filter(
      (e) => e.host_id === user.id || e.rsvps.some((r) => r.user_id === user.id)
    );
    return mine.length > 0 ? mine.slice(0, 8) : events.slice(0, 6);
  }, [events, user]);

  const linkedTrail = useMemo(
    () => (linkedTrailId ? HIKING_TRAILS.find((t) => t.id === linkedTrailId) ?? null : null),
    [linkedTrailId]
  );

  const linkedEvent = useMemo(
    () => (linkedEventId ? events.find((e) => e.id === linkedEventId) ?? null : null),
    [linkedEventId, events]
  );

  const localPlaceMatches = useMemo<PlaceSearchResult[]>(() => {
    const q = placeQuery.trim().toLowerCase();
    if (!q) return [];
    const results: PlaceSearchResult[] = [];
    for (const p of QUICK_SPOT_PRESETS) {
      if (`${p.label} ${p.region} ${p.city} ${p.venue}`.toLowerCase().includes(q)) {
        results.push({
          id: `spot-${p.label}`,
          name: p.label,
          sub: `${p.region} ${p.city} · ${p.venue}`,
          lat: p.lat,
          lng: p.lng,
          region: p.region,
          city: p.city,
          source: "local",
        });
      }
    }
    for (const t of HIKING_TRAILS) {
      if (results.length >= 6) break;
      if (`${t.name} ${t.mountain_name} ${t.region} ${t.city} ${t.trailhead}`.toLowerCase().includes(q)) {
        results.push({
          id: `trail-${t.id}`,
          name: t.mountain_name || t.name,
          sub: `${t.region} ${t.city} · ${t.trailhead || t.name}`,
          lat: t.lat,
          lng: t.lng,
          region: t.region,
          city: t.city,
          source: "local",
        });
      }
    }
    return results.slice(0, 5);
  }, [placeQuery]);

  const runPlaceSearch = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (q.length < 2) {
      setRemotePlaceResults([]);
      setPlaceSearchError(null);
      setSearchingPlace(false);
      return;
    }

    placeAbortRef.current?.abort();
    const controller = new AbortController();
    placeAbortRef.current = controller;

    setSearchingPlace(true);
    setPlaceSearchError(null);

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&accept-language=ko&limit=6&q=${encodeURIComponent(
        q
      )}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("검색 응답 오류");
      const data = (await res.json()) as Array<{
        place_id: number;
        name?: string;
        display_name: string;
        lat: string;
        lon: string;
        address?: Record<string, string>;
      }>;

      const mapped: PlaceSearchResult[] = data
        .map<PlaceSearchResult | null>((item) => {
          const parsedLat = Number(item.lat);
          const parsedLng = Number(item.lon);
          if (Number.isNaN(parsedLat) || Number.isNaN(parsedLng)) return null;
          const inferred = inferRegionFromNominatim(item.address, parsedLat, parsedLng);
          const primaryName =
            item.name?.trim() || item.display_name.split(",")[0]?.trim() || q;
          return {
            id: `osm-${item.place_id}`,
            name: primaryName,
            sub: item.display_name,
            lat: Number(parsedLat.toFixed(5)),
            lng: Number(parsedLng.toFixed(5)),
            region: inferred.region,
            city: inferred.city,
            source: "map",
          };
        })
        .filter((x): x is PlaceSearchResult => x !== null);

      setRemotePlaceResults(mapped);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setPlaceSearchError("실제 지도 검색에 잠시 실패했습니다. 지도를 직접 클릭해 지정할 수 있어요.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setSearchingPlace(false);
      }
    }
  };

  useEffect(() => {
    if (!open || activePanel !== "location") return;
    const q = placeQuery.trim();
    if (q.length < 2) {
      setRemotePlaceResults([]);
      setPlaceSearchError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void runPlaceSearch(q);
    }, 420);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, placeQuery, activePanel]);

  const combinedPlaceResults = useMemo(() => {
    const out: PlaceSearchResult[] = [...localPlaceMatches];
    for (const r of remotePlaceResults) {
      const dup = out.some(
        (existing) =>
          Math.hypot(existing.lat - r.lat, existing.lng - r.lng) < 0.004 &&
          existing.name === r.name
      );
      if (!dup) out.push(r);
    }
    return out.slice(0, 7);
  }, [localPlaceMatches, remotePlaceResults]);

  if (!open) return null;

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((prev) => (prev === panel ? "none" : panel));
  };

  const handleFilesSelected = async (fileList: File[]) => {
    if (!user) {
      onRequireLogin();
      return;
    }
    const files = fileList.filter((f) => f.type.startsWith("image/")).slice(0, 4 - photos.length);
    if (files.length === 0) return;

    setUploadingPhoto(true);
    setError(null);
    try {
      // Try client-side EXIF date + GPS extraction on the first photo
      if (photos.length === 0 && files[0]) {
        const exif = await extractPhotoExif(files[0]);
        if (exif) {
          if (exif.dateIso && !initialPreset?.activity_date) {
            setActivityDate(exif.dateIso);
          }
          if (exif.lat !== undefined && exif.lng !== undefined && !linkedTrailId && !linkedRaceId) {
            setLat(exif.lat);
            setLng(exif.lng);
            const nearest = findNearestRegion(exif.lat, exif.lng);
            setRegion(nearest.region);
            setCity(nearest.city);
            setExifAutoLocated(true);
          }
        }
      }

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
    }
  };

  const handlePhotoInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    e.target.value = "";
    await handleFilesSelected(list);
  };

  const handleDropFiles = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const list = Array.from(e.dataTransfer.files || []);
    await handleFilesSelected(list);
  };

  const handlePickCatalogRace = (item: RaceCatalogItem) => {
    setEntryKind("race");
    setLinkedRaceId(item.id);
    setLinkedRaceSeriesId(item.series_id);
    setLinkedRaceName(item.name);
    setLinkedRaceCategory(item.category);
    setLinkedTrailId(null);
    setLinkedEventId(null);
    setActivityType(item.category === "trail" ? "trail" : "running");
    setCoverTheme(item.category === "trail" ? "forest" : "midnight");
    if (item.event_date) setActivityDate(item.event_date);
    setRegion(item.region || "서울");
    setCity(item.city || "");
    setPlaceName(item.venue || item.name);
    setLat(item.lat);
    setLng(item.lng);
    setExifAutoLocated(false);
    if (item.top_km) setDistanceKm(String(item.top_km));
    if (item.top_gain) setElevationGainM(String(item.top_gain));
    if (!title.trim()) setTitle(`${item.name} 완주`);
    setRaceSearch("");
    setActivePanel("none");
  };

  const handlePickTrail = (trailId: string) => {
    const t = HIKING_TRAILS.find((x) => x.id === trailId);
    if (!t) return;
    setEntryKind("mountain");
    setLinkedTrailId(t.id);
    setLinkedRaceId(null);
    setLinkedRaceSeriesId(null);
    setLinkedRaceName("");
    setLinkedEventId(null);
    setActivityType(t.type === "trekking" ? "trekking" : "hiking");
    setCoverTheme(t.cover_theme);
    setRegion(t.region);
    setCity(t.city);
    setPlaceName(t.mountain_name);
    setLat(t.lat);
    setLng(t.lng);
    setExifAutoLocated(false);
    setDistanceKm(String(t.distance_km));
    setElevationGainM(String(t.elevation_gain_m));
    if (!title.trim()) {
      setTitle(t.type === "trekking" ? `${t.name}` : `${t.mountain_name} 산행`);
    }
    setTrailSearch("");
    setActivePanel("none");
  };

  const handlePickEvent = (ev: CommunityEvent) => {
    setEntryKind("session");
    setLinkedEventId(ev.id);
    setLinkedRaceId(null);
    setLinkedRaceName("");
    setLinkedTrailId(null);
    setActivityType(ev.activity_type);
    setCoverTheme(ev.cover_theme);
    setActivityDate(ev.start_at.slice(0, 10));
    setRegion(ev.region);
    setCity(ev.city);
    setPlaceName(ev.venue);
    setLat(ev.lat);
    setLng(ev.lng);
    setExifAutoLocated(false);
    if (ev.distance_km) setDistanceKm(String(ev.distance_km));
    if (ev.elevation_gain_m) setElevationGainM(String(ev.elevation_gain_m));
    if (!title.trim()) setTitle(`${ev.title} 함께 달렸어요`);
    setActivePanel("none");
  };

  const handleClearLink = () => {
    setEntryKind("daily");
    setLinkedTrailId(null);
    setLinkedRaceId(null);
    setLinkedRaceSeriesId(null);
    setLinkedRaceName("");
    setLinkedEventId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    const finalTitle =
      title.trim() ||
      (entryKind === "race" && linkedRaceName.trim() ? `${linkedRaceName.trim()} 완주` : "") ||
      (linkedTrail ? `${linkedTrail.mountain_name} 산행` : "");
    if (!finalTitle) {
      setError("추억 제목을 입력해 주세요.");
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
          place_name: placeName.trim() || linkedRaceName.trim() || linkedTrail?.mountain_name || region,
          lat: lat ?? regCoords.lat,
          lng: lng ?? regCoords.lng,
          linked_trail_id: linkedTrailId,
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

  const activePhoto = photos[activePhotoIdx] || photos[0] || null;
  const themeObj = COVER_THEMES.find((t) => t.id === coverTheme) || COVER_THEMES[2];

  const handleSelectPlaceResult = (res: PlaceSearchResult) => {
    setLat(res.lat);
    setLng(res.lng);
    setRegion(res.region);
    setCity(res.city);
    setPlaceName(res.name);
    setExifAutoLocated(false);
    setPlaceQuery("");
    setRemotePlaceResults([]);
    setPlaceSearchError(null);
  };

  const shortPlace = [region, placeName.trim() || city.trim()].filter(Boolean).join(" · ");
  const actMeta = ACTIVITY_META[activityType];

  return (
    <div
      className="fixed inset-0 z-[980] flex items-center justify-center bg-black/42 p-3 sm:p-5 backdrop-blur-[4px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-[740px] flex-col overflow-hidden rounded-[22px] border border-[#171816]/[0.09] bg-[#fdfcfa] shadow-[0_24px_80px_rgba(23,24,22,0.22)]"
      >
        {/* Hidden Shared Photo Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          disabled={uploadingPhoto}
          onChange={handlePhotoInputChange}
        />

        {/* 1. Minimal Top Bar (Mockup 1 Exact Feel) */}
        <div className="flex shrink-0 items-center justify-between px-5 py-3.5 sm:px-6">
          <div className="inline-flex items-center gap-2 text-[13.5px] font-bold text-[#3c4149]">
            <Mountain className="h-4 w-4 text-[#131517]" />
            <span>새 아웃도어 추억</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibility((v) => (v === "public" ? "private" : "public"))}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#f7f8f9] px-3 py-1 text-[12px] font-semibold text-[#3c4149] transition hover:border-black/20 hover:text-[#131517]"
            >
              {visibility === "public" ? (
                <>
                  <Globe className="h-3.5 w-3.5 text-[#2d4239]" />
                  <span>전체 공개</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 text-[#5f6570]" />
                  <span>나만 보기</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="rounded-full p-1.5 text-[#7d828c] transition hover:bg-[#f2f4f7] hover:text-[#131517]"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* 2. Scrollable WYSIWYG Postcard Canvas */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6">
          {/* TOP PHOTO HERO (Full-Bleed Natural Ratio, Zero Sidebars) + BOTTOM-RIGHT INSET MINI-MAP */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDropFiles}
            className={`relative w-full overflow-hidden rounded-[18px] transition ${
              activePhoto ? "bg-[#eceef1]" : "aspect-[16/9]"
            } ${
              isDraggingFile ? "ring-2 ring-[#4f46e5] ring-offset-2" : "ring-1 ring-black/[0.07]"
            }`}
            style={!activePhoto ? { background: themeObj.bg } : undefined}
          >
            {activePhoto ? (
              <>
                <img
                  src={activePhoto}
                  alt="업로드된 추억 사진"
                  className="block max-h-[560px] w-full h-auto object-cover object-[center_25%]"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-20 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />

                {/* Top-Left Multi-Photo Switcher Strip */}
                {photos.length > 0 && (
                  <div className="absolute top-3 left-3 z-[3] flex items-center gap-1.5">
                    {photos.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className={`group relative h-10 w-10 overflow-hidden rounded-[9px] border-2 transition cursor-pointer ${
                          activePhotoIdx === idx
                            ? "border-white shadow-md scale-105"
                            : "border-white/60 opacity-85 hover:opacity-100"
                        }`}
                        onClick={() => setActivePhotoIdx(idx)}
                      >
                        <img src={url} alt="" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPhotos((prev) => prev.filter((_, i) => i !== idx));
                            setActivePhotoIdx(0);
                          }}
                          aria-label="사진 삭제"
                          className="absolute inset-0 flex items-center justify-center bg-black/55 text-white opacity-0 transition group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bottom-Left Photo Count + Add Pill */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto || photos.length >= 4}
                  className="absolute bottom-3 left-3 z-[3] inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[12px] font-bold text-white backdrop-blur-md transition hover:bg-black/75 disabled:opacity-60"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  <span>
                    사진 {photos.length}장{photos.length < 4 ? " · + 추가" : ""}
                  </span>
                </button>
              </>
            ) : (
              /* Inviting Photo Dropzone when no photo yet */
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex h-full w-full cursor-pointer flex-col items-center justify-center px-6 text-center text-white transition hover:bg-black/10"
              >
                <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/18 backdrop-blur-xs ring-1 ring-white/25">
                  {uploadingPhoto ? (
                    <Loader2 className="h-5.5 w-5.5 animate-spin" />
                  ) : (
                    <Camera className="h-5.5 w-5.5" />
                  )}
                </div>
                <div className="text-[15px] font-bold tracking-[-0.015em]">
                  {uploadingPhoto
                    ? "사진을 WebP로 최적화해 올리는 중..."
                    : "추억 사진을 클릭하거나 끌어다 놓으세요"}
                </div>
                <p className="mt-1 text-[12px] text-white/78">
                  최대 4장 · 촬영 날짜와 GPS 위치가 있으면 지도에 자동 표시됩니다
                </p>

                {/* Subtle Theme Swatches for Photo-less Entries */}
                <div
                  className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1.5 backdrop-blur-xs"
                  onClick={(e) => e.stopPropagation()}
                >
                  {COVER_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      title={t.name}
                      onClick={() => setCoverTheme(t.id)}
                      className={`h-4 w-4 rounded-full transition ${
                        coverTheme === t.id
                          ? "ring-2 ring-white scale-110"
                          : "opacity-75 hover:opacity-100"
                      }`}
                      style={{ background: t.bg }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Bottom-Right Inset Live Apple Mini-Map (Mockup 1 Signature!) */}
            <button
              type="button"
              onClick={() => togglePanel("location")}
              title="클릭하여 위치 수정"
              className="group absolute right-3 bottom-3 z-[3] hidden h-[112px] w-[178px] overflow-hidden rounded-[14px] border-2 border-white bg-[#f6f4ef] shadow-[0_8px_24px_rgba(19,21,23,0.28)] transition hover:scale-[1.02] sm:block"
            >
              <MiniLocationMap
                lat={lat}
                lng={lng}
                zoom={11}
                interactive={false}
                className="h-full w-full pointer-events-none"
              />
              <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex flex-col items-center gap-1">
                <span className="max-w-full truncate rounded-full bg-white/95 px-2.5 py-0.5 text-[10.5px] font-bold text-[#131517] shadow-xs">
                  {shortPlace || "위치 선택"}
                </span>
                {exifAutoLocated && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e4f5ec] px-2 py-0.5 text-[9.5px] font-bold text-[#0d7a48] shadow-xs">
                    <Sparkles className="h-2.5 w-2.5" />
                    사진 위치 자동 인식됨
                  </span>
                )}
              </div>
            </button>
          </div>

          {/* BORDERLESS EDITORIAL WRITING AREA (Day One / Notion Feel) */}
          <div className="mt-5 space-y-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="어떤 아웃도어 추억이었나요? (예: 설악산 대청봉 단풍 종주)"
              maxLength={120}
              className="w-full bg-transparent text-[22px] font-extrabold leading-tight tracking-[-0.025em] text-[#131517] placeholder:text-[#b4bac4] focus:outline-none sm:text-[24px]"
            />
            <textarea
              rows={2}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="그날의 공기, 코스 컨디션, 함께한 사람들, 기억에 남는 장면을 편하게 남겨보세요..."
              className="w-full resize-none bg-transparent text-[14px] leading-relaxed text-[#4b525c] placeholder:text-[#a6acb6] focus:outline-none"
            />
          </div>

          {/* LINEAR / POLARSTEPS METADATA PILL ROW */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {/* 1. Date Pill */}
            <label
              onClick={() => dateInputRef.current?.showPicker?.()}
              className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#f3f4f6] px-3 py-1.5 text-[12px] font-semibold text-[#131517] transition hover:bg-[#e7e9ee] tabular-nums"
            >
              <Calendar className="h-3.5 w-3.5 text-[#6b707a]" />
              <span>{activityDate.replaceAll("-", ".")}</span>
              <input
                ref={dateInputRef}
                type="date"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                required
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>

            {/* 2. Location Pill */}
            <button
              type="button"
              onClick={() => togglePanel("location")}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[12px] font-semibold transition ${
                activePanel === "location"
                  ? "bg-[#2d4239] text-white"
                  : "bg-[#eceae3] text-[#171816] hover:bg-[#e1ded4]"
              }`}
            >
              <MapPin className="h-3.5 w-3.5 opacity-80" />
              <span className="max-w-[170px] truncate">{shortPlace || "위치 검색 · 지정"}</span>
            </button>

            {/* 3. Linked Mountain / Race / Session Pill */}
            {linkedTrail ? (
              <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#e4f5ec] px-3 py-1.5 text-[12px] font-bold text-[#0d7a48]">
                <Mountain className="h-3.5 w-3.5" />
                <span>
                  {linkedTrail.kfs_number ? "100대 명산" : linkedTrail.type === "traverse" ? "종주" : "트래킹"} ·{" "}
                  {linkedTrail.mountain_name}
                </span>
                <button
                  type="button"
                  onClick={handleClearLink}
                  aria-label="연결 해제"
                  className="ml-0.5 rounded-full p-0.5 hover:bg-black/10"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ) : entryKind === "race" && linkedRaceName ? (
              <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#e8f1fd] px-3 py-1.5 text-[12px] font-bold text-[#1d63dc]">
                <Medal className="h-3.5 w-3.5" />
                <span className="max-w-[180px] truncate">{linkedRaceName}</span>
                <button
                  type="button"
                  onClick={handleClearLink}
                  aria-label="연결 해제"
                  className="ml-0.5 rounded-full p-0.5 hover:bg-black/10"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ) : linkedEvent ? (
              <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-indigo-50 px-3 py-1.5 text-[12px] font-bold text-indigo-700">
                <Users className="h-3.5 w-3.5" />
                <span className="max-w-[160px] truncate">{linkedEvent.title}</span>
                <button
                  type="button"
                  onClick={handleClearLink}
                  aria-label="연결 해제"
                  className="ml-0.5 rounded-full p-0.5 hover:bg-black/10"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ) : null}

            {/* 4. Activity Type Pill */}
            <button
              type="button"
              onClick={() => togglePanel("activity")}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[12px] font-semibold transition ${
                activePanel === "activity"
                  ? "bg-[#131517] text-white"
                  : "bg-[#f3f4f6] text-[#131517] hover:bg-[#e7e9ee]"
              }`}
            >
              <span>{actMeta.label}</span>
            </button>

            {/* 5. Metrics Pills (Distance / Gain / Time) */}
            <button
              type="button"
              onClick={() => togglePanel("metrics")}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[12px] font-semibold tabular-nums transition ${
                activePanel === "metrics"
                  ? "bg-[#131517] text-white"
                  : "bg-[#f3f4f6] text-[#131517] hover:bg-[#e7e9ee]"
              }`}
            >
              <Ruler className="h-3.5 w-3.5 opacity-75" />
              <span>{distanceKm ? `${distanceKm} km` : "거리"}</span>
            </button>

            {elevationGainM && (
              <button
                type="button"
                onClick={() => togglePanel("metrics")}
                className="inline-flex items-center gap-1 rounded-[10px] bg-[#f3f4f6] px-3 py-1.5 text-[12px] font-semibold text-[#131517] tabular-nums hover:bg-[#e7e9ee]"
              >
                <TrendingUp className="h-3.5 w-3.5 text-[#0d7a48]" />
                <span>D+{elevationGainM}m</span>
              </button>
            )}

            {(finishTimeText || paceText) && (
              <button
                type="button"
                onClick={() => togglePanel("metrics")}
                className="inline-flex items-center gap-1 rounded-[10px] bg-[#f3f4f6] px-3 py-1.5 text-[12px] font-semibold text-[#131517] tabular-nums hover:bg-[#e7e9ee]"
              >
                <Clock className="h-3.5 w-3.5 text-[#6b707a]" />
                <span>{finishTimeText || paceText}</span>
              </button>
            )}

            {/* 6. Dashed "+ 대회/코스 연결" Trigger Pill (Mockup 1 Signature) */}
            <button
              type="button"
              onClick={() => togglePanel("link")}
              className={`inline-flex items-center gap-1 rounded-[10px] border border-dashed px-3 py-1.5 text-[12px] font-semibold transition ${
                activePanel === "link"
                  ? "border-[#131517] bg-[#131517] text-white"
                  : "border-black/20 bg-white text-[#5f6570] hover:border-black/40 hover:text-[#131517]"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>대회 · 명산 · 세션 연결</span>
            </button>
          </div>

          {/* CONTEXTUAL INLINE EDITOR DRAWER (Only renders the active pill's compact controls!) */}
          {activePanel === "activity" && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-[14px] border border-black/[0.07] bg-[#f7f8f9] p-3">
              {(
                [
                  { id: "running" as const, label: "러닝", Icon: Footprints },
                  { id: "trail" as const, label: "트레일러닝", Icon: Mountain },
                  { id: "hiking" as const, label: "하이킹", Icon: Compass },
                  { id: "trekking" as const, label: "트래킹", Icon: Trees },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActivityType(id);
                    setCoverTheme(ACTIVITY_META[id].defaultTheme);
                    setActivePanel("none");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    activityType === id
                      ? "bg-[#131517] text-white"
                      : "bg-white text-[#3c4149] ring-1 ring-black/[0.08] hover:text-[#131517]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

          {activePanel === "metrics" && (
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-[14px] border border-black/[0.07] bg-[#f7f8f9] p-3 sm:grid-cols-4">
              <div className="rounded-[10px] bg-white px-3 py-2 ring-1 ring-black/[0.06]">
                <label className="block text-[10.5px] font-semibold text-[#7d828c]">거리 (km)</label>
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
              <div className="rounded-[10px] bg-white px-3 py-2 ring-1 ring-black/[0.06]">
                <label className="block text-[10.5px] font-semibold text-[#7d828c]">
                  상승고도 (m)
                </label>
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
              <div className="rounded-[10px] bg-white px-3 py-2 ring-1 ring-black/[0.06]">
                <label className="block text-[10.5px] font-semibold text-[#7d828c]">
                  완주/소요 시간
                </label>
                <input
                  type="text"
                  value={finishTimeText}
                  onChange={(e) => setFinishTimeText(e.target.value)}
                  placeholder="3:42:15"
                  className="mt-0.5 w-full text-sm font-bold tabular-nums text-[#131517] focus:outline-none"
                />
              </div>
              <div className="rounded-[10px] bg-white px-3 py-2 ring-1 ring-black/[0.06]">
                <label className="block text-[10.5px] font-semibold text-[#7d828c]">
                  페이스 · 강도
                </label>
                <input
                  type="text"
                  value={paceText}
                  onChange={(e) => setPaceText(e.target.value)}
                  placeholder="5:15/km"
                  className="mt-0.5 w-full text-sm font-bold tabular-nums text-[#131517] focus:outline-none"
                />
              </div>
            </div>
          )}

          {activePanel === "location" && (
            <div className="mt-3 space-y-2.5 rounded-[14px] border border-[#171816]/[0.09] bg-[#f6f5f1] p-3.5">
              {/* Real-World Place Search Input */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#686a65]" />
                    <input
                      type="text"
                      value={placeQuery}
                      onChange={(e) => setPlaceQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void runPlaceSearch(placeQuery);
                        }
                      }}
                      placeholder="실제 장소·산·공원·주소 검색 (예: 북한산 백운대, 여의도 한강공원, 고베)"
                      className="w-full rounded-[10px] border border-[#171816]/[0.1] bg-[#fdfcfa] py-2 pr-8 pl-8.5 text-xs font-medium text-[#171816] placeholder:text-[#686a65] focus:border-[#2d4239] focus:outline-none"
                    />
                    {placeQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlaceQuery("");
                          setRemotePlaceResults([]);
                          setPlaceSearchError(null);
                        }}
                        aria-label="검색어 지우기"
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-[#686a65] hover:text-[#171816]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void runPlaceSearch(placeQuery)}
                    disabled={searchingPlace || placeQuery.trim().length < 2}
                    className="inline-flex h-[34px] shrink-0 items-center gap-1 rounded-[10px] bg-[#2d4239] px-3 text-xs font-bold text-white transition hover:bg-[#1e3028] disabled:opacity-50"
                  >
                    {searchingPlace ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <span>검색</span>
                    )}
                  </button>
                </div>

                {/* Live Search Results Dropdown */}
                {placeQuery.trim().length >= 2 && (
                  <div className="max-h-44 overflow-y-auto rounded-[11px] border border-[#171816]/[0.09] bg-[#fdfcfa] shadow-sm">
                    {combinedPlaceResults.length > 0 ? (
                      <div className="divide-y divide-[#171816]/[0.06]">
                        {combinedPlaceResults.map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            onClick={() => handleSelectPlaceResult(res)}
                            className="flex w-full items-start gap-2 px-3 py-2 text-left transition hover:bg-[#f6f5f1]"
                          >
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2d4239]" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-bold text-[#171816]">
                                  {res.name}
                                </span>
                                <span className="shrink-0 rounded bg-[#eceae3] px-1.5 py-0.2 text-[10px] font-semibold text-[#686a65]">
                                  {res.region}
                                </span>
                              </div>
                              <div className="truncate text-[11px] text-[#686a65]">{res.sub}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : searchingPlace ? (
                      <div className="flex items-center justify-center gap-1.5 py-3 text-xs font-medium text-[#686a65]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>실제 지도 위치 검색 중...</span>
                      </div>
                    ) : (
                      <div className="px-3 py-2.5 text-xs text-[#686a65]">
                        {placeSearchError || "검색 결과가 없습니다. 다른 키워드나 지도를 클릭해 지정해 보세요."}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-[11.5px] font-bold text-[#171816]">
                <span>검색하거나 지도를 클릭해 정확한 핀 위치를 지정하세요</span>
                <span className="font-medium text-[#686a65] tabular-nums">
                  {lat.toFixed(4)}, {lng.toFixed(4)}
                </span>
              </div>

              <MiniLocationMap
                lat={lat}
                lng={lng}
                zoom={11}
                onPickLatLng={(nextLat, nextLng) => {
                  setLat(nextLat);
                  setLng(nextLng);
                  const near = findNearestRegion(nextLat, nextLng);
                  setRegion(near.region);
                  setExifAutoLocated(false);
                }}
                className="h-[180px] w-full rounded-[12px] ring-1 ring-[#171816]/[0.09]"
              />

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={region}
                  onChange={(e) => {
                    const nextR = e.target.value;
                    setRegion(nextR);
                    const def = REGION_DEFAULT_COORDS[nextR];
                    if (def) {
                      setCity(def.city);
                      setLat(def.lat);
                      setLng(def.lng);
                    }
                  }}
                  className="rounded-[9px] border border-[#171816]/[0.09] bg-[#fdfcfa] px-2.5 py-2 text-xs font-bold text-[#171816] focus:outline-none"
                >
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="시/구 (예: 속초시)"
                  className="rounded-[9px] border border-[#171816]/[0.09] bg-[#fdfcfa] px-2.5 py-2 text-xs font-medium text-[#171816] focus:outline-none"
                />
                <input
                  type="text"
                  value={placeName}
                  onChange={(e) => setPlaceName(e.target.value)}
                  placeholder="장소명 (예: 설악산)"
                  className="rounded-[9px] border border-[#171816]/[0.09] bg-[#fdfcfa] px-2.5 py-2 text-xs font-medium text-[#171816] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {QUICK_SPOT_PRESETS.slice(0, 6).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setRegion(p.region);
                      setCity(p.city);
                      setPlaceName(p.label);
                      setLat(p.lat);
                      setLng(p.lng);
                    }}
                    className="rounded-full bg-[#fdfcfa] px-2.5 py-1 text-[11px] font-semibold text-[#686a65] ring-1 ring-[#171816]/[0.08] hover:text-[#171816]"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activePanel === "link" && (
            <div className="mt-3 space-y-2.5 rounded-[14px] border border-black/[0.07] bg-[#f7f8f9] p-3.5">
              {/* Sub-tabs: 명산·트래킹 | 완주 대회 | 세션 후기 */}
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "mountain" as const, label: "명산 · 종주 · 트래킹 (221)", Icon: Mountain },
                    { id: "race" as const, label: "완주 대회 (1,297)", Icon: Medal },
                    { id: "session" as const, label: "세션 후기", Icon: Users },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLinkTab(id)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-bold transition ${
                      linkTab === id
                        ? "bg-[#131517] text-white"
                        : "bg-white text-[#5f6570] ring-1 ring-black/[0.07] hover:text-[#131517]"
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {linkTab === "mountain" && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
                    <input
                      type="text"
                      value={trailSearch}
                      onChange={(e) => setTrailSearch(e.target.value)}
                      placeholder="산·종주·둘레길 검색 (예: 설악산, 화대종주, 올레 1코스)..."
                      className="w-full rounded-[10px] border border-black/[0.08] bg-white py-2 pr-3 pl-8.5 text-xs font-medium text-[#131517] focus:border-[#131517] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {matchedTrails.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handlePickTrail(t.id)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          linkedTrailId === t.id
                            ? "bg-[#131517] text-white"
                            : "bg-white text-[#3c4149] ring-1 ring-black/[0.07] hover:ring-black/25"
                        }`}
                      >
                        {t.mountain_name} ({t.region})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {linkTab === "race" && (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
                    <input
                      type="text"
                      value={raceSearch}
                      onChange={(e) => setRaceSearch(e.target.value)}
                      placeholder="과거·현재 대회 검색 (예: JTBC, 춘천마라톤, 코리아50K)..."
                      className="w-full rounded-[10px] border border-black/[0.08] bg-white py-2 pr-3 pl-8.5 text-xs font-medium text-[#131517] focus:border-[#131517] focus:outline-none"
                    />
                  </div>
                  <div className="max-h-36 overflow-y-auto rounded-[10px] border border-black/[0.07] bg-white divide-y divide-black/[0.05]">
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
                            {r.event_date} · {r.region} {r.city}
                          </div>
                        </div>
                        {r.is_past && (
                          <span className="shrink-0 rounded bg-[#eceef1] px-1.5 py-0.5 text-[10px] font-bold text-[#5f6570]">
                            과거
                          </span>
                        )}
                      </button>
                    ))}
                    {raceSearch.trim() && matchedRaces.length === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setEntryKind("race");
                          setLinkedRaceName(raceSearch.trim());
                          setLinkedRaceId(null);
                          setLinkedRaceSeriesId(`custom:${raceSearch.trim()}`);
                          if (!title.trim()) setTitle(`${raceSearch.trim()} 완주`);
                          setRaceSearch("");
                          setActivePanel("none");
                        }}
                        className="flex w-full items-center gap-1.5 px-3 py-2.5 text-left text-xs font-bold text-[#1d63dc] hover:bg-[#e8f1fd]/50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>&quot;{raceSearch.trim()}&quot; 직접 대회명으로 연결</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {linkTab === "session" && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {myRecentEvents.length === 0 ? (
                    <p className="py-2 text-xs text-[#7d828c]">연결할 세션이 아직 없습니다.</p>
                  ) : (
                    myRecentEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => handlePickEvent(ev)}
                        className={`flex w-full items-center justify-between rounded-[10px] border px-3 py-2 text-left text-xs transition ${
                          linkedEventId === ev.id
                            ? "border-[#131517] bg-[#131517] text-white"
                            : "border-black/[0.07] bg-white text-[#131517] hover:bg-[#f2f4f7]"
                        }`}
                      >
                        <span className="truncate font-bold">{ev.title}</span>
                        <span className="ml-2 shrink-0 text-[10.5px] opacity-75 tabular-nums">
                          {ev.start_at.slice(0, 10)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}
        </div>

        {/* 3. Clean Footer Bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#171816]/[0.09] bg-[#fdfcfa] px-5 py-3.5 sm:px-6">
          <span className="hidden text-[11.5px] font-medium text-[#686a65] sm:inline">
            사진은 WebP로 자동 최적화되어 저장됩니다
          </span>
          <div className="ml-auto flex items-center gap-2">
            {photos.length === 0 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#171816]/[0.1] bg-[#fdfcfa] px-3.5 py-2 text-xs font-bold text-[#171816] transition hover:border-[#2d4239]/35"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>사진 추가</span>
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || uploadingPhoto}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2d4239] px-5 py-2.5 text-[13px] font-bold text-white shadow-sm transition hover:bg-[#1e3028] active:scale-95 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>저장 중...</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>{user ? "지도에 추억 저장하기" : "로그인 후 저장하기"}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
