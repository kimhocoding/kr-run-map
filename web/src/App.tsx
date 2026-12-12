import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Heart,
  List,
  LogOut,
  Map as MapIcon,
  Mountain,
  Plus,
  Search,
  Settings,
  User,
  Users,
} from "lucide-react";
import type {
  CourseData,
  FilterState,
  MapBounds,
  RaceEdition,
  ScheduleTab,
  SyncMeta,
} from "./types/race";
import type { CommunityEvent, UserProfile } from "./types/community";
import type { FollowRelation, LogPresetInput, OutdoorLog } from "./types/social";
import {
  daysUntil,
  haversineKm,
  isStrictlyOpenNow,
  matchesDistanceBucket,
  matchesPeriod,
  matchesRegion,
} from "./utils/raceUtils";
import {
  getCurrentUserProfile,
  listCommunityEvents,
  signOutUser,
} from "./services/communityService";
import {
  addLogComment,
  deleteLogComment,
  deleteOutdoorLog,
  listAllFollows,
  listOutdoorLogs,
  listPublicProfiles,
  toggleLogLike,
  toggleUserFollow,
  updateOutdoorLogVisibility,
} from "./services/socialService";
import { consumeOAuthErrorFromUrl } from "./lib/supabase";
import { LumaTimeline, type TabCounts } from "./components/LumaTimeline";
import { MapCanvas } from "./components/MapCanvas";
import { RaceDetail } from "./components/RaceDetail";
import { NaverGuideModal, ReportModal } from "./components/Modals";
import { CommunitySection } from "./components/community/CommunitySection";
import { CommunityDetail } from "./components/community/CommunityDetail";
import { CreateEventModal } from "./components/community/CreateEventModal";
import { AuthModal } from "./components/community/AuthModal";
import { DashboardHome, type SessionTemplatePreset } from "./components/DashboardHome";
import { HikingHub } from "./components/hiking/HikingHub";
import { OutdoorFeedHub } from "./components/social/OutdoorFeedHub";
import { ProfileLogbook } from "./components/social/ProfileLogbook";
import { CreateLogModal } from "./components/social/CreateLogModal";
import { LogDetailSheet } from "./components/social/LogDetailSheet";
import { ShareCardModal } from "./components/social/ShareCardModal";
import { ProfileEditModal } from "./components/social/ProfileEditModal";

const DEFAULT_FILTERS: FilterState = {
  query: "",
  scheduleTab: "all",
  category: "all",
  region: "all",
  statuses: [],
  includePredicted: true,
  includeClosed: true,
  includeFinished: false,
  distanceBucket: "all",
  period: "all",
  onlyGpx: false,
  onlyCertified: false,
  sortBy: "date_asc",
};

const BOOKMARK_STORAGE_KEY = "kr-run-map:bookmarks:v1";
type AppViewMode = "discover" | "map";
type AppSection = "dashboard" | "sessions" | "road" | "trail" | "hiking" | "feed" | "profile";
type MobileSheetSnap = "peek" | "half" | "full";

function loadBookmarks(): Set<string> {
  try {
    const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function formatKstClock(date: Date): string {
  const h = date.getHours();
  const m = String(date.getMinutes()).padStart(2, "0");
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${ampm} ${h12}:${m} GMT+9`;
}

export const App: React.FC = () => {
  const [races, setRaces] = useState<RaceEdition[]>([]);
  const [meta, setMeta] = useState<SyncMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<AppViewMode>("discover");
  const [activeSection, setActiveSection] = useState<AppSection>("dashboard");
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  // Community Meetups & Auth State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [communityEvents, setCommunityEvents] = useState<CommunityEvent[]>([]);
  const [communityLoading, setCommunityLoading] = useState(true);
  const [selectedMeetupId, setSelectedMeetupId] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createPreset, setCreatePreset] = useState<SessionTemplatePreset | null>(null);
  const [authModalState, setAuthModalState] = useState<{ open: boolean; reason?: string }>({
    open: false,
  });

  // Outdoor Social Logbook State (SNS Feed, Profiles, Follows, Share Card)
  const [outdoorLogs, setOutdoorLogs] = useState<OutdoorLog[]>([]);
  const [publicProfiles, setPublicProfiles] = useState<UserProfile[]>([]);
  const [follows, setFollows] = useState<FollowRelation[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [createLogOpen, setCreateLogOpen] = useState(false);
  const [createLogPreset, setCreateLogPreset] = useState<LogPresetInput | null>(null);
  const [shareCardLog, setShareCardLog] = useState<OutdoorLog | null>(null);
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => loadBookmarks());
  const [onlyBookmarks, setOnlyBookmarks] = useState(false);

  const [selectedRaceId, setSelectedRaceId] = useState<string | null>(null);
  const [selectedDistIndex, setSelectedDistIndex] = useState(0);
  const [hoveredRaceId, setHoveredRaceId] = useState<string | null>(null);

  const [activeCourse, setActiveCourse] = useState<CourseData | null>(null);
  const [courseLoading, setCourseLoading] = useState(false);
  const [hoverCoursePoint, setHoverCoursePoint] = useState<{
    lat: number;
    lng: number;
    ele: number;
    km: number;
  } | null>(null);

  const [mobileSnap, setMobileSnap] = useState<MobileSheetSnap>("half");
  const [reportModalState, setReportModalState] = useState<{
    open: boolean;
    race: RaceEdition | null;
  }>({ open: false, race: null });
  const [naverGuideOpen, setNaverGuideOpen] = useState(false);
  const [clockLabel, setClockLabel] = useState(() => formatKstClock(new Date()));

  const courseCacheRef = useRef<Map<string, CourseData>>(new Map());

  useEffect(() => {
    const id = setInterval(() => setClockLabel(formatKstClock(new Date())), 30_000);
    return () => clearInterval(id);
  }, []);

  // 1. Load races.json & meta.json
  useEffect(() => {
    let active = true;
    const baseUrl = import.meta.env.BASE_URL || "/";
    Promise.all([
      fetch(`${baseUrl}data/races.json`).then((r) => {
        if (!r.ok) throw new Error(`races.json HTTP ${r.status}`);
        return r.json() as Promise<RaceEdition[]>;
      }),
      fetch(`${baseUrl}data/meta.json`)
        .then((r) => (r.ok ? (r.json() as Promise<SyncMeta>) : null))
        .catch(() => null),
    ])
      .then(([raceList, metaObj]) => {
        if (!active) return;
        setRaces(raceList);
        setMeta(metaObj);
        const paramId = new URLSearchParams(window.location.search).get("race");
        if (paramId && raceList.some((r) => r.id === paramId)) {
          setSelectedRaceId(paramId);
          setViewMode("map");
        }
      })
      .catch((err) => {
        if (active) setError(String(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // 1b. Load Auth Profile & Community Events (+ handle ?meetup=<id> deep-link)
  const refreshCommunity = useCallback(async () => {
    try {
      const [list, logs, profs, flws] = await Promise.all([
        listCommunityEvents(),
        listOutdoorLogs().catch(() => [] as OutdoorLog[]),
        listPublicProfiles().catch(() => [] as UserProfile[]),
        listAllFollows().catch(() => [] as FollowRelation[]),
      ]);
      setCommunityEvents(list);
      setOutdoorLogs(logs);
      setPublicProfiles(profs);
      setFollows(flws);
    } catch {
      // ignore
    } finally {
      setCommunityLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const oauthErr = consumeOAuthErrorFromUrl();
    if (oauthErr) {
      setAuthModalState({ open: true, reason: oauthErr });
    }
    Promise.all([
      getCurrentUserProfile(),
      listCommunityEvents(),
      listOutdoorLogs().catch(() => [] as OutdoorLog[]),
      listPublicProfiles().catch(() => [] as UserProfile[]),
      listAllFollows().catch(() => [] as FollowRelation[]),
    ])
      .then(([profile, events, logs, profs, flws]) => {
        if (!mounted) return;
        setCurrentUser(profile);
        setCommunityEvents(events);
        setOutdoorLogs(logs);
        setPublicProfiles(profs);
        setFollows(flws);
        const sp = new URLSearchParams(window.location.search);
        const meetupParam = sp.get("meetup");
        const trailParam = sp.get("trail");
        const userParam = sp.get("user");
        if (userParam) {
          setActiveProfileId(userParam);
          setActiveSection("profile");
        } else if (meetupParam && events.some((e) => e.id === meetupParam)) {
          setActiveSection("sessions");
          setSelectedMeetupId(meetupParam);
        } else if (trailParam) {
          setActiveSection("hiking");
        }
      })
      .finally(() => {
        if (mounted) setCommunityLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const selectedLog = useMemo(
    () => outdoorLogs.find((l) => l.id === selectedLogId) ?? null,
    [outdoorLogs, selectedLogId]
  );

  const activeProfile = useMemo<UserProfile | null>(() => {
    if (!activeProfileId) return currentUser;
    if (currentUser && currentUser.id === activeProfileId) return currentUser;
    const fromProfiles = publicProfiles.find((p) => p.id === activeProfileId);
    if (fromProfiles) return fromProfiles;
    const fromLog = outdoorLogs.find((l) => l.user_id === activeProfileId)?.user;
    if (fromLog) return fromLog;
    const fromEvent = communityEvents.find((e) => e.host_id === activeProfileId)?.host;
    if (fromEvent) return fromEvent;
    for (const ev of communityEvents) {
      const rsvpUser = ev.rsvps.find((r) => r.user_id === activeProfileId)?.user;
      if (rsvpUser) return rsvpUser;
    }
    return { id: activeProfileId, display_name: "러너" };
  }, [activeProfileId, currentUser, publicProfiles, outdoorLogs, communityEvents]);

  const handleOpenProfile = useCallback((userId: string) => {
    setSelectedRaceId(null);
    setSelectedMeetupId(null);
    setSelectedLogId(null);
    setViewMode("discover");
    setActiveProfileId(userId);
    setActiveSection("profile");
    const url = new URL(window.location.href);
    url.searchParams.delete("race");
    url.searchParams.delete("meetup");
    url.searchParams.delete("trail");
    url.searchParams.set("user", userId);
    window.history.replaceState({}, "", url.toString());
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenMyLogbook = useCallback(() => {
    if (!currentUser) {
      setAuthModalState({
        open: true,
        reason: "내 아웃도어 캘린더와 족적 지도를 열려면 먼저 로그인해 주세요.",
      });
      return;
    }
    handleOpenProfile(currentUser.id);
  }, [currentUser, handleOpenProfile]);

  const handleOpenCreateLog = useCallback(
    (preset?: LogPresetInput) => {
      setCreateLogPreset(preset ?? null);
      if (!currentUser) {
        setAuthModalState({
          open: true,
          reason: "아웃도어 추억과 완주 기록을 저장하려면 먼저 로그인해 주세요.",
        });
        return;
      }
      setCreateLogOpen(true);
    },
    [currentUser]
  );

  const handleToggleLogLike = useCallback(
    async (log: OutdoorLog) => {
      if (!currentUser) {
        setAuthModalState({
          open: true,
          reason: "기록에 응원(좋아요)을 남기려면 로그인해 주세요.",
        });
        return;
      }
      const liked = log.likes_user_ids.includes(currentUser.id);
      // Optimistic update
      setOutdoorLogs((prev) =>
        prev.map((item) => {
          if (item.id !== log.id) return item;
          const set = new Set(item.likes_user_ids);
          if (liked) set.delete(currentUser.id);
          else set.add(currentUser.id);
          return { ...item, likes_user_ids: Array.from(set) };
        })
      );
      try {
        await toggleLogLike(log.id, currentUser, liked);
      } catch {
        refreshCommunity();
      }
    },
    [currentUser, refreshCommunity]
  );

  const handleAddLogComment = useCallback(
    async (log: OutdoorLog, body: string) => {
      if (!currentUser) {
        setAuthModalState({
          open: true,
          reason: "댓글을 남기려면 로그인해 주세요.",
        });
        return;
      }
      const created = await addLogComment(log.id, currentUser, body);
      setOutdoorLogs((prev) =>
        prev.map((item) =>
          item.id === log.id ? { ...item, comments: [...item.comments, created] } : item
        )
      );
    },
    [currentUser]
  );

  const handleDeleteLogComment = useCallback(async (commentId: string) => {
    await deleteLogComment(commentId);
    setOutdoorLogs((prev) =>
      prev.map((item) => ({
        ...item,
        comments: item.comments.filter((c) => c.id !== commentId),
      }))
    );
  }, []);

  const handleToggleFollow = useCallback(
    async (targetUserId: string) => {
      if (!currentUser) {
        setAuthModalState({
          open: true,
          reason: "러너·호스트를 팔로우하려면 로그인해 주세요.",
        });
        return;
      }
      if (currentUser.id === targetUserId) return;
      const already = follows.some(
        (f) => f.follower_id === currentUser.id && f.following_id === targetUserId
      );
      setFollows((prev) =>
        already
          ? prev.filter(
              (f) => !(f.follower_id === currentUser.id && f.following_id === targetUserId)
            )
          : [
              ...prev,
              {
                follower_id: currentUser.id,
                following_id: targetUserId,
                created_at: new Date().toISOString(),
              },
            ]
      );
      try {
        await toggleUserFollow(currentUser.id, targetUserId, already);
      } catch {
        refreshCommunity();
      }
    },
    [currentUser, follows, refreshCommunity]
  );

  const handleToggleLogVisibility = useCallback(
    async (log: OutdoorLog) => {
      if (!currentUser || currentUser.id !== log.user_id) return;
      const nextVis = log.visibility === "public" ? "private" : "public";
      await updateOutdoorLogVisibility(log.id, nextVis, currentUser);
      setOutdoorLogs((prev) =>
        prev.map((item) => (item.id === log.id ? { ...item, visibility: nextVis } : item))
      );
    },
    [currentUser]
  );

  const handleDeleteLog = useCallback(
    async (log: OutdoorLog) => {
      if (!currentUser || currentUser.id !== log.user_id) return;
      await deleteOutdoorLog(log.id, currentUser);
      setOutdoorLogs((prev) => prev.filter((item) => item.id !== log.id));
      setSelectedLogId(null);
    },
    [currentUser]
  );

  const selectedMeetup = useMemo(
    () => communityEvents.find((e) => e.id === selectedMeetupId) ?? null,
    [communityEvents, selectedMeetupId]
  );

  const handleSelectMeetup = useCallback((ev: CommunityEvent) => {
    setSelectedMeetupId(ev.id);
    const url = new URL(window.location.href);
    url.searchParams.delete("race");
    url.searchParams.set("meetup", ev.id);
    window.history.replaceState({}, "", url.toString());
  }, []);

  const handleCloseMeetup = useCallback(() => {
    setSelectedMeetupId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("meetup");
    window.history.replaceState({}, "", url.toString());
  }, []);

  const handleOpenCreateMeetup = useCallback(
    (template?: SessionTemplatePreset) => {
      setCreatePreset(template ?? null);
      if (!currentUser) {
        setAuthModalState({
          open: true,
          reason: "러닝·트레일·하이킹·트래킹 세션을 개설하려면 먼저 로그인해 주세요.",
        });
        return;
      }
      setCreateModalOpen(true);
    },
    [currentUser]
  );

  const handleNavigateSection = useCallback(
    (section: AppSection, regionOverride?: string) => {
      setActiveSection(section);
      setViewMode("discover");
      setSelectedRaceId(null);
      setSelectedMeetupId(null);
      setSelectedLogId(null);
      if (section !== "profile") {
        const url = new URL(window.location.href);
        if (url.searchParams.has("user")) {
          url.searchParams.delete("user");
          window.history.replaceState({}, "", url.toString());
        }
      }
      if (section === "road") {
        setFilters((prev) => ({
          ...prev,
          category: "road",
          region: regionOverride ?? prev.region,
        }));
      } else if (section === "trail") {
        setFilters((prev) => ({
          ...prev,
          category: "trail",
          region: regionOverride ?? prev.region,
        }));
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    []
  );

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setCurrentUser(null);
  }, []);

  const handleToggleBookmark = useCallback((id: string) => {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleFiltersChange = useCallback((next: FilterState) => {
    setFilters(next);
  }, []);

  const handleSelectScheduleTab = useCallback((tab: ScheduleTab) => {
    setFilters((prev) => ({
      ...prev,
      scheduleTab: tab,
      includePredicted: tab === "all" || tab === "predicted",
      statuses: tab === "open" ? [] : prev.statuses.filter((s) => s !== "open"),
    }));
  }, []);

  const hasActiveFilters = useMemo(() => {
    return (
      filters.query.trim() !== "" ||
      filters.scheduleTab !== "all" ||
      filters.category !== "all" ||
      filters.region !== "all" ||
      filters.statuses.length > 0 ||
      !filters.includeClosed ||
      filters.distanceBucket !== "all" ||
      filters.period !== "all" ||
      filters.onlyGpx ||
      filters.onlyCertified ||
      onlyBookmarks ||
      Boolean(mapBounds)
    );
  }, [filters, onlyBookmarks, mapBounds]);

  // 2a. Base filter (common criteria before scheduleTab / status split) -> accurate tab counts
  const baseFiltered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return races.filter((r) => {
      if (onlyBookmarks && !bookmarkedIds.has(r.id)) return false;
      if (r.status === "finished" && !filters.includeFinished) return false;
      if (r.status === "unconfirmed_expired") return false;
      if (r.status === "closed" && !filters.includeClosed && !filters.statuses.includes("closed")) {
        return false;
      }
      if (filters.category !== "all" && r.category !== filters.category) return false;
      if (!matchesRegion(r, filters.region)) return false;
      if (!matchesDistanceBucket(r, filters.distanceBucket)) return false;
      if (!matchesPeriod(r, filters.period)) return false;
      if (filters.onlyGpx && !r.has_gpx) return false;
      if (filters.onlyCertified && r.certifications.length === 0) return false;

      if (q) {
        const hay = `${r.name} ${r.location.region} ${r.location.city} ${r.location.venue} ${
          r.organizer ?? ""
        } ${r.certifications.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (mapBounds && viewMode === "map") {
        const { lat, lng } = r.location;
        if (
          lat > mapBounds.north ||
          lat < mapBounds.south ||
          lng > mapBounds.east ||
          lng < mapBounds.west
        ) {
          return false;
        }
      }

      return true;
    });
  }, [races, filters, mapBounds, viewMode, onlyBookmarks, bookmarkedIds]);

  const tabCounts = useMemo<TabCounts>(() => {
    let open = 0;
    let confirmed = 0;
    let predicted = 0;
    for (const r of baseFiltered) {
      if (r.is_predicted) {
        predicted++;
      } else {
        confirmed++;
        if (isStrictlyOpenNow(r)) open++;
      }
    }
    return {
      all: baseFiltered.length,
      confirmed,
      open,
      predicted,
    };
  }, [baseFiltered]);

  // 2b. Apply strict scheduleTab & status filtering + sort
  const filteredRaces = useMemo(() => {
    const list = baseFiltered.filter((r) => {
      if (filters.scheduleTab === "open") {
        return isStrictlyOpenNow(r);
      }
      if (filters.scheduleTab === "confirmed") {
        if (r.is_predicted) return false;
      } else if (filters.scheduleTab === "predicted") {
        return r.is_predicted;
      } else {
        // scheduleTab === "all"
        if (r.is_predicted && !filters.includePredicted) return false;
      }

      // Secondary status filter (e.g. "신청 예정" in 상세 필터) — strictly confirmed races only
      if (filters.statuses.length > 0) {
        if (r.is_predicted) return false;
        if (filters.statuses.includes("open") && !isStrictlyOpenNow(r)) {
          if (!filters.statuses.some((s) => s !== "open" && s === r.status)) return false;
        } else if (!filters.statuses.includes(r.status)) {
          return false;
        }
      }

      return true;
    });

    const sorted = [...list];
    if (filters.sortBy === "date_asc") {
      sorted.sort((a, b) => a.event_date.localeCompare(b.event_date));
    } else if (filters.sortBy === "reg_urgent") {
      const score = (r: RaceEdition) => {
        if (isStrictlyOpenNow(r)) return daysUntil(r.reg_end) ?? 60;
        if (!r.is_predicted && r.status === "upcoming") return 100 + (daysUntil(r.reg_start) ?? 90);
        if (!r.is_predicted && r.status === "announced") return 400;
        if (r.is_predicted) return 500;
        return 900;
      };
      sorted.sort((a, b) => score(a) - score(b));
    } else if (filters.sortBy === "nearest") {
      const ref = userLocation ?? { lat: 37.5665, lng: 126.978 };
      sorted.sort(
        (a, b) =>
          haversineKm(ref.lat, ref.lng, a.location.lat, a.location.lng) -
          haversineKm(ref.lat, ref.lng, b.location.lat, b.location.lng)
      );
    }

    return sorted;
  }, [baseFiltered, filters, userLocation]);

  const selectedRace = useMemo(
    () => races.find((r) => r.id === selectedRaceId) ?? null,
    [races, selectedRaceId]
  );

  const handleSelectRace = useCallback((race: RaceEdition) => {
    setSelectedRaceId(race.id);
    setHoverCoursePoint(null);
    const gpxIdx = race.distances.findIndex((d) => Boolean(d.course_file));
    setSelectedDistIndex(gpxIdx >= 0 ? gpxIdx : 0);
    setMobileSnap("half");

    const url = new URL(window.location.href);
    url.searchParams.set("race", race.id);
    window.history.replaceState({}, "", url.toString());
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedRaceId(null);
    setActiveCourse(null);
    setHoverCoursePoint(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("race");
    window.history.replaceState({}, "", url.toString());
  }, []);

  // 3. Lazy-load GPX course JSON
  useEffect(() => {
    setHoverCoursePoint(null);
    if (!selectedRace) {
      setActiveCourse(null);
      return;
    }
    const dist = selectedRace.distances[selectedDistIndex] ?? selectedRace.distances[0];
    const courseFile = dist?.course_file;
    if (!courseFile) {
      setActiveCourse(null);
      return;
    }

    const cached = courseCacheRef.current.get(courseFile);
    if (cached) {
      setActiveCourse(cached);
      return;
    }

    let cancelled = false;
    setCourseLoading(true);
    const baseUrl = import.meta.env.BASE_URL || "/";
    fetch(`${baseUrl}data/${courseFile}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<CourseData>;
      })
      .then((data) => {
        if (cancelled) return;
        courseCacheRef.current.set(courseFile, data);
        setActiveCourse(data);
      })
      .catch(() => {
        if (!cancelled) setActiveCourse(null);
      })
      .finally(() => {
        if (!cancelled) setCourseLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRace, selectedDistIndex]);

  const handleRequestLocate = useCallback(() => {
    if (!navigator.geolocation) {
      setUserLocation({ lat: 37.5665, lng: 126.978 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setUserLocation({ lat: 37.5665, lng: 126.978 }),
      { timeout: 6000 }
    );
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setMapBounds(null);
    setOnlyBookmarks(false);
  }, []);

  const sheetHeightClass =
    mobileSnap === "peek" ? "h-14" : mobileSnap === "half" ? "h-[50dvh]" : "h-[85dvh]";

  // =========================================================================
  // VIEW A: Luma Main Dashboard (Sessions Main + Road / Trail / Hiking Subs)
  // =========================================================================
  if (viewMode === "discover") {
    const activeSessionCount = communityEvents.filter((e) => e.status !== "cancelled").length;
    const isRaceSection = activeSection === "road" || activeSection === "trail";
    const isDarkHeader =
      activeSection !== "dashboard" && activeSection !== "profile";
    const isSharedHeroSection =
      activeSection === "sessions" || activeSection === "road" || activeSection === "trail";

    return (
      <div className="min-h-dvh w-full bg-[#f7f8f9] text-[#131517]">
        {/* Luma Ultra-Minimal Top Bar (No Cluttered Nav Tabs!) */}
        <header
          className={`sticky top-0 z-[500] backdrop-blur-md transition ${
            isDarkHeader
              ? "border-b border-white/10 bg-[#2d455b]/85 text-white"
              : "bg-[#e9ecf5]/70 text-[#131517]"
          }`}
        >
          <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-2 px-5 py-3.5 sm:px-7">
            {/* Left: Brand Wordmark + Back to Dashboard when inside a sub-page */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleNavigateSection("dashboard")}
                className={`shrink-0 text-[17px] font-bold tracking-[-0.03em] transition ${
                  isDarkHeader ? "text-white hover:text-white/90" : "text-[#131517] hover:opacity-75"
                }`}
              >
                runmap
                <span className={isDarkHeader ? "text-white/60" : "text-[#8a9099]"}>✦</span>
              </button>

              {activeSection !== "dashboard" && (
                <button
                  type="button"
                  onClick={() => handleNavigateSection("dashboard")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    isDarkHeader
                      ? "bg-white/14 text-white/90 hover:bg-white/24"
                      : "bg-black/[0.06] text-[#3c4149] hover:bg-black/[0.1]"
                  }`}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>홈으로</span>
                </button>
              )}
            </div>

            {/* Right: Minimal Luma Actions (Clock + Login / User Profile) */}
            <div className="flex shrink-0 items-center gap-2.5 text-[12.5px] font-medium">
              <span
                className={`hidden tabular-nums sm:inline ${
                  isDarkHeader ? "text-white/75" : "text-[#7d828c]"
                }`}
              >
                {clockLabel}
              </span>

              {activeSection !== "dashboard" && (
                <button
                  type="button"
                  onClick={() => handleOpenCreateMeetup()}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold shadow-xs transition active:scale-95 ${
                    isDarkHeader
                      ? "bg-white text-[#131517] hover:bg-neutral-100"
                      : "bg-[#131517] text-white hover:bg-black"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>세션 만들기</span>
                </button>
              )}

              {currentUser ? (
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full py-1 pr-2 pl-2.5 text-xs font-semibold ${
                    isDarkHeader
                      ? "bg-white/18 text-white ring-1 ring-white/20"
                      : "bg-white/90 text-[#131517] ring-1 ring-black/[0.08]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={handleOpenMyLogbook}
                    title="내 아웃도어 로그북 · 캘린더 열기"
                    className="inline-flex items-center gap-1.5 hover:opacity-80"
                  >
                    {currentUser.avatar_url ? (
                      <img
                        src={currentUser.avatar_url}
                        alt={currentUser.display_name}
                        referrerPolicy="no-referrer"
                        className="h-4.5 w-4.5 rounded-full object-cover"
                      />
                    ) : (
                      <User className="h-3.5 w-3.5 opacity-80" />
                    )}
                    <span className="max-w-[90px] truncate">{currentUser.display_name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title="로그아웃"
                    className="rounded-full p-0.5 opacity-75 transition hover:opacity-100"
                  >
                    <LogOut className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalState({ open: true })}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    isDarkHeader
                      ? "bg-white/18 text-white hover:bg-white/28"
                      : "bg-white/85 text-[#3c4149] ring-1 ring-black/[0.07] hover:bg-white hover:text-[#131517]"
                  }`}
                >
                  로그인
                </button>
              )}
            </div>
          </div>
        </header>

        {/* SECTION 1: MAIN DASHBOARD (Pure Luma Home: Hero + 추천 세션 + 카테고리 허브 + 아웃도어 로그북) */}
        {activeSection === "dashboard" && (
          <DashboardHome
            events={communityEvents}
            races={races}
            outdoorLogs={outdoorLogs}
            onNavigateSessions={() => handleNavigateSection("sessions")}
            onNavigateRoadRaces={() => handleNavigateSection("road")}
            onNavigateTrailRaces={() => handleNavigateSection("trail")}
            onNavigateHiking={() => handleNavigateSection("hiking")}
            onNavigateFeed={() => handleNavigateSection("feed")}
            onOpenMyLogbook={handleOpenMyLogbook}
            onSelectSession={handleSelectMeetup}
            onSelectLog={(log) => setSelectedLogId(log.id)}
            onOpenCreateSession={(tpl) => handleOpenCreateMeetup(tpl)}
            onOpenCreateLog={(preset) => handleOpenCreateLog(preset)}
          />
        )}

        {/* SECTION 1b: OUTDOOR SOCIAL FEED HUB */}
        {activeSection === "feed" && (
          <OutdoorFeedHub
            clockLabel={clockLabel}
            logs={outdoorLogs}
            events={communityEvents}
            profiles={publicProfiles}
            follows={follows}
            currentUser={currentUser}
            onSelectLog={(log) => setSelectedLogId(log.id)}
            onSelectUser={handleOpenProfile}
            onOpenCreateLog={(preset) => handleOpenCreateLog(preset)}
            onOpenMyLogbook={handleOpenMyLogbook}
            onToggleLike={handleToggleLogLike}
            onToggleFollow={handleToggleFollow}
            onOpenShareCard={(log) => setShareCardLog(log)}
          />
        )}

        {/* SECTION 1c: PUBLIC PROFILE & DATE-BASED LOGBOOK (Calendar + Footprint Map + Stamps) */}
        {activeSection === "profile" && activeProfile && (
          <ProfileLogbook
            profile={activeProfile}
            currentUser={currentUser}
            allLogs={outdoorLogs}
            allEvents={communityEvents}
            follows={follows}
            onOpenCreateLog={(preset) => handleOpenCreateLog(preset)}
            onSelectLog={(log) => setSelectedLogId(log.id)}
            onSelectEvent={(ev) => {
              setActiveSection("sessions");
              handleSelectMeetup(ev);
            }}
            onToggleLike={handleToggleLogLike}
            onToggleFollow={handleToggleFollow}
            onOpenEditProfile={() => setProfileEditOpen(true)}
            onOpenShareCard={(log) => setShareCardLog(log)}
            onBackToFeed={() => handleNavigateSection("feed")}
          />
        )}

        {/* SECTION 2: HIKING & TREKKING HUB (Full Korean 100대 명산 · 둘레길 Hub) */}
        {activeSection === "hiking" && (
          <HikingHub
            clockLabel={clockLabel}
            hikingSessions={communityEvents.filter(
              (e) =>
                e.status !== "cancelled" &&
                (e.activity_type === "hiking" || e.activity_type === "trekking")
            )}
            outdoorLogs={outdoorLogs}
            onOpenCreateSession={(tpl) => handleOpenCreateMeetup(tpl)}
            onSelectSession={(ev) => {
              setActiveSection("sessions");
              handleSelectMeetup(ev);
            }}
            onSelectLog={(log) => setSelectedLogId(log.id)}
            onOpenCreateLog={(preset) => handleOpenCreateLog(preset)}
          />
        )}

        {/* SECTION 3/4/5: SESSIONS / ROAD RACES / TRAIL RACES (Atmospheric Hero + 2-Col Editorial) */}
        {isSharedHeroSection && (
          <>
            <section className="luma-hero-bg relative overflow-hidden">
              <svg
                aria-hidden="true"
                viewBox="0 0 1440 460"
                preserveAspectRatio="xMidYMid slice"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient id="ridgeFar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6c87a6" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#4f6c8c" stopOpacity="0.88" />
                  </linearGradient>
                  <linearGradient id="ridgeMid" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4c6b82" stopOpacity="0.82" />
                    <stop offset="100%" stopColor="#2e4a5e" stopOpacity="0.95" />
                  </linearGradient>
                  <linearGradient id="ridgeNear" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#27474e" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#162d36" stopOpacity="0.98" />
                  </linearGradient>
                  <linearGradient id="sunGlow" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#e6f0fa" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#8ea8c3" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <circle cx="1120" cy="110" r="240" fill="url(#sunGlow)" />
                <g fill="none" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.2">
                  <path d="M720 460 Q 910 220, 1100 250 T 1460 120" />
                  <path d="M770 460 Q 950 255, 1140 280 T 1460 165" />
                  <path d="M820 460 Q 990 290, 1180 310 T 1460 210" />
                </g>
                <path
                  d="M520 460 L690 270 L795 310 L935 168 L1045 232 L1175 112 L1315 215 L1440 155 L1440 460 Z"
                  fill="url(#ridgeFar)"
                />
                <path
                  d="M620 460 L785 298 L890 335 L1035 198 L1155 268 L1285 170 L1440 245 L1440 460 Z"
                  fill="url(#ridgeMid)"
                />
                <path
                  d="M740 460 L895 340 L1020 368 L1165 256 L1290 318 L1440 242 L1440 460 Z"
                  fill="url(#ridgeNear)"
                />
                <path
                  d="M895 458 C 940 398, 995 372, 1052 332 C 1108 294, 1138 272, 1175 248 C 1222 218, 1270 194, 1320 178"
                  fill="none"
                  stroke="#dbeafe"
                  strokeWidth="2.4"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                <circle cx="1175" cy="248" r="5" fill="#ffffff" />
                <circle cx="1175" cy="248" r="12" fill="#ffffff" fillOpacity="0.22" />
              </svg>
              <div className="luma-hero-mask pointer-events-none absolute inset-0" />

              <div className="relative z-10 mx-auto max-w-[1040px] px-5 pt-10 pb-14 sm:pt-12 sm:pb-16">
                {activeSection === "sessions" ? (
                  <div className="max-w-[540px]">
                    <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-xs ring-1 ring-white/25">
                      <Users className="h-5 w-5" />
                    </div>
                    <p className="text-[18px] font-medium tracking-[-0.02em] text-white/78">
                      누구나 열고 함께 달리는
                    </p>
                    <h1 className="mt-0.5 text-[36px] font-bold leading-[1.12] tracking-[-0.03em] text-white sm:text-[44px]">
                      러닝 · 아웃도어 세션
                    </h1>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-white/85 tabular-nums">
                      <Clock className="h-4 w-4 text-white/75" />
                      <span>{clockLabel}</span>
                      <span className="text-white/40">·</span>
                      <span>
                        모집 중인 세션 {activeSessionCount}개 · 러닝 · 트레일러닝 · 하이킹 · 트래킹
                      </span>
                    </div>
                    <p className="mt-3.5 text-[14.5px] leading-[1.6] text-white/90">
                      한강 새벽 이지런부터 북한산·설악산 트레일러닝, 주말 일출 하이킹, 제주 숲길
                      트래킹까지 직접 세션을 만들고 참여자를 모아보세요.
                    </p>
                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleOpenCreateMeetup()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-[#131517] shadow-sm transition hover:bg-neutral-100 active:scale-95"
                      >
                        <Plus className="h-4 w-4" />
                        <span>새 세션 만들기</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="max-w-[540px]">
                    <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/18 text-white backdrop-blur-xs ring-1 ring-white/25">
                      <Mountain className="h-5 w-5" />
                    </div>
                    <p className="text-[18px] font-medium tracking-[-0.02em] text-white/78">
                      {activeSection === "trail"
                        ? "전국 산악 · 능선 · 울트라 트레일"
                        : "전국 마라톤 · 하프 · 10K · 소규모 지역 대회"}
                    </p>
                    <h1 className="mt-0.5 text-[36px] font-bold leading-[1.12] tracking-[-0.03em] text-white sm:text-[44px]">
                      {activeSection === "trail" ? "트레일러닝 대회" : "로드러닝 대회"}
                    </h1>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px] font-medium text-white/85 tabular-nums">
                      <Clock className="h-4 w-4 text-white/75" />
                      <span>{clockLabel}</span>
                      <span className="text-white/40">·</span>
                      <span>
                        공식 확정 {tabCounts.confirmed}개 (신청 가능 {tabCounts.open}개) · 발표 전
                        예상 {tabCounts.predicted}개
                      </span>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setViewMode("map");
                      }}
                      className="mt-5 flex flex-wrap items-center gap-2"
                    >
                      <div className="relative flex-1 min-w-[210px] max-w-[300px]">
                        <input
                          type="text"
                          value={filters.query}
                          onChange={(e) =>
                            setFilters((prev) => ({ ...prev, query: e.target.value }))
                          }
                          placeholder="대회명, 지역(제주·춘천·강원) 검색"
                          className="w-full rounded-[10px] bg-white/22 px-3.5 py-2.5 text-[13.5px] font-medium text-white placeholder:text-white/70 backdrop-blur-xs ring-1 ring-white/15 transition focus:bg-white/28 focus:ring-white/40 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        className="rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-[#131517] shadow-sm transition hover:bg-neutral-100 active:scale-95"
                      >
                        지도에서 찾기
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </section>

            {/* Luma 2-Column Editorial Content Body */}
            <main className="mx-auto max-w-[1040px] px-5 py-9 sm:py-11">
              {activeSection === "sessions" ? (
                <CommunitySection
                  events={communityEvents}
                  loading={communityLoading}
                  user={currentUser}
                  selectedEventId={selectedMeetupId}
                  onSelectEvent={handleSelectMeetup}
                  onOpenCreate={() => handleOpenCreateMeetup()}
                  onOpenAuth={(reason) => setAuthModalState({ open: true, reason })}
                />
              ) : isRaceSection && loading ? (
                <div className="py-20 text-center text-sm font-medium text-[#7d828c]">
                  국내 모든 대회 데이터를 불러오는 중...
                </div>
              ) : isRaceSection && error ? (
                <div className="rounded-[14px] border border-rose-200 bg-rose-50 p-5 text-xs text-rose-700">
                  데이터 로드 오류: {error}
                </div>
              ) : (
                <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
                  {/* Left Main Column: Luma Vertical Dashed Timeline */}
                  <div className="min-w-0 flex-1">
                    <LumaTimeline
                      races={filteredRaces}
                      tabCounts={tabCounts}
                      selectedRaceId={selectedRaceId}
                      bookmarkedIds={bookmarkedIds}
                      onToggleBookmark={handleToggleBookmark}
                      onSelectRace={handleSelectRace}
                      onHoverRace={setHoveredRaceId}
                      filters={filters}
                      onFiltersChange={handleFiltersChange}
                      hasActiveFilters={hasActiveFilters}
                      onResetFilters={handleResetFilters}
                      userLocation={userLocation}
                      onlyBookmarks={onlyBookmarks}
                      onToggleOnlyBookmarks={() => setOnlyBookmarks((v) => !v)}
                      onOpenReportModal={() => setReportModalState({ open: true, race: null })}
                      onOpenFullMap={() => setViewMode("map")}
                    />
                  </div>

              {/* Right Sticky Sidebar (Luma Exact Profile + Interactive Map Card!) */}
              <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-6 lg:w-[320px]">
                {/* Sidebar Summary Card (Luma's blue icon + title + desc + dark button) */}
                <div>
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#7e9ab8] text-white shadow-xs">
                    <Mountain className="h-5 w-5" />
                  </div>
                  <h3 className="text-[18px] font-bold tracking-[-0.02em] text-[#131517]">
                    대한민국 러닝 아카이브
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6b707a]">
                    공식 일정이 확정된 대회와 아직 발표 전인 작년 기준 예상 일정을 구분해 지도와
                    고도표로 한눈에 확인하세요.
                  </p>

                  {/* Clickable 4-metric Strip: Strictly Open / Official Confirmed / Predicted / All */}
                  <div className="mt-4 grid grid-cols-4 gap-1 rounded-[12px] border border-black/[0.06] bg-white p-1.5 text-center tabular-nums">
                    {(
                      [
                        {
                          id: "open" as const,
                          label: "신청 가능",
                          count: tabCounts.open,
                          color: "text-[#0d7a48]",
                        },
                        {
                          id: "confirmed" as const,
                          label: "공식 확정",
                          count: tabCounts.confirmed,
                          color: "text-[#1d63dc]",
                        },
                        {
                          id: "predicted" as const,
                          label: "발표 전 예상",
                          count: tabCounts.predicted,
                          color: "text-[#6b707a]",
                        },
                        {
                          id: "all" as const,
                          label: "전체",
                          count: tabCounts.all,
                          color: "text-[#131517]",
                        },
                      ] as const
                    ).map((m) => {
                      const active = filters.scheduleTab === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectScheduleTab(m.id)}
                          className={`rounded-[9px] px-1 py-1.5 transition ${
                            active
                              ? "bg-[#f2f4f7] ring-1 ring-black/[0.12]"
                              : "hover:bg-[#f7f8f9]"
                          }`}
                        >
                          <div className={`text-[15px] font-bold ${m.color}`}>{m.count}</div>
                          <div className="text-[10px] font-semibold text-[#7d828c]">{m.label}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Full-Width Luma Dark CTA Button */}
                  <button
                    type="button"
                    onClick={() => setViewMode("map")}
                    className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#24272c] py-2.5 text-[13.5px] font-bold text-white transition hover:bg-[#131517]"
                  >
                    <MapIcon className="h-4 w-4" />
                    <span>전체 지도 크게 보기</span>
                  </button>
                </div>

                {/* Live Interactive Map Card (Luma Right Sidebar Apple Map Position!) */}
                <div className="overflow-hidden rounded-[14px] border border-black/[0.08] bg-white shadow-[0_1px_4px_rgba(19,21,23,0.04)]">
                  <div className="h-[300px] w-full">
                    <MapCanvas
                      races={filteredRaces}
                      selectedRace={selectedRace}
                      hoveredRaceId={hoveredRaceId}
                      activeCourse={activeCourse}
                      hoverCoursePoint={hoverCoursePoint}
                      onSelectRace={handleSelectRace}
                      onSearchInBounds={(b) => setMapBounds(b)}
                      boundsActive={Boolean(mapBounds)}
                      onClearBounds={() => setMapBounds(null)}
                      userLocation={userLocation}
                      onRequestLocate={handleRequestLocate}
                      compact
                      onExpandFullMap={() => setViewMode("map")}
                    />
                  </div>
                </div>

                {/* Subtle Sync & Naver Map Setup Footer */}
                <div className="flex items-center justify-between text-[11.5px] text-[#8a9099]">
                  <span className="tabular-nums">
                    {meta
                      ? `최근 동기화 ${meta.updated_at.slice(5, 16).replace("T", " ")}`
                      : "매일 04:00 자동 업데이트"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setNaverGuideOpen(true)}
                    className="inline-flex items-center gap-1 font-semibold text-[#5f6570] hover:text-[#131517]"
                  >
                    <Settings className="h-3 w-3" />
                    <span>네이버 지도 연동</span>
                  </button>
                </div>
              </aside>
            </div>
              )}
            </main>
          </>
        )}

        {/* Luma Signature Slide-Over Event Detail Sheet */}
        {selectedRace && (
          <div className="fixed inset-0 z-[800] flex justify-end">
            <div
              className="fixed inset-0 bg-black/28 backdrop-blur-[1.5px] transition-opacity"
              onClick={handleCloseDetail}
            />
            <div className="relative z-10 h-full w-full max-w-[500px] shadow-2xl">
              <RaceDetail
                race={selectedRace}
                selectedDistIndex={selectedDistIndex}
                onSelectDistIndex={setSelectedDistIndex}
                activeCourse={activeCourse}
                courseLoading={courseLoading}
                isBookmarked={bookmarkedIds.has(selectedRace.id)}
                relatedLogs={outdoorLogs.filter(
                  (l) =>
                    l.visibility === "public" &&
                    (l.linked_race_id === selectedRace.id ||
                      (l.linked_race_series_id &&
                        l.linked_race_series_id === selectedRace.series_id))
                )}
                onToggleBookmark={handleToggleBookmark}
                onHoverCoursePoint={setHoverCoursePoint}
                onClose={handleCloseDetail}
                onOpenReportModal={(r) => setReportModalState({ open: true, race: r })}
                onJumpToMap={() => setViewMode("map")}
                onSelectLog={(log) => {
                  handleCloseDetail();
                  setSelectedLogId(log.id);
                }}
                onCreateLogFromRace={(preset) => {
                  handleCloseDetail();
                  handleOpenCreateLog(preset);
                }}
              />
            </div>
          </div>
        )}

        {/* Community Meetup Slide-Over Detail Sheet */}
        {selectedMeetup && (
          <div className="fixed inset-0 z-[820] flex justify-end">
            <div
              className="fixed inset-0 bg-black/28 backdrop-blur-[1.5px] transition-opacity"
              onClick={handleCloseMeetup}
            />
            <div className="relative z-10 h-full w-full max-w-[500px] shadow-2xl">
              <CommunityDetail
                event={selectedMeetup}
                user={currentUser}
                allEvents={communityEvents}
                allLogs={outdoorLogs}
                onRequireLogin={(reason) => setAuthModalState({ open: true, reason })}
                onRefresh={refreshCommunity}
                onClose={handleCloseMeetup}
                onSelectUser={handleOpenProfile}
                onSelectLog={(log) => {
                  handleCloseMeetup();
                  setSelectedLogId(log.id);
                }}
                onOpenCreateLog={(preset) => {
                  handleCloseMeetup();
                  handleOpenCreateLog(preset);
                }}
              />
            </div>
          </div>
        )}

        {/* Outdoor Log Slide-Over Detail Sheet */}
        {selectedLog && (
          <div className="fixed inset-0 z-[840] flex justify-end">
            <div
              className="fixed inset-0 bg-black/28 backdrop-blur-[1.5px] transition-opacity"
              onClick={() => setSelectedLogId(null)}
            />
            <div className="relative z-10 h-full w-full max-w-[520px] shadow-2xl">
              <LogDetailSheet
                log={selectedLog}
                currentUser={currentUser}
                isFollowingAuthor={Boolean(
                  currentUser &&
                    follows.some(
                      (f) => f.follower_id === currentUser.id && f.following_id === selectedLog.user_id
                    )
                )}
                onClose={() => setSelectedLogId(null)}
                onSelectUser={handleOpenProfile}
                onToggleLike={handleToggleLogLike}
                onAddComment={handleAddLogComment}
                onDeleteComment={handleDeleteLogComment}
                onToggleFollow={handleToggleFollow}
                onToggleVisibility={handleToggleLogVisibility}
                onDeleteLog={handleDeleteLog}
                onOpenShareCard={(l) => setShareCardLog(l)}
                onOpenLinkedTrail={(trailId) => {
                  setSelectedLogId(null);
                  const url = new URL(window.location.href);
                  url.searchParams.set("trail", trailId);
                  window.history.replaceState({}, "", url.toString());
                  setActiveSection("hiking");
                }}
                onOpenLinkedEvent={(evId) => {
                  const ev = communityEvents.find((e) => e.id === evId);
                  setSelectedLogId(null);
                  if (ev) {
                    setActiveSection("sessions");
                    handleSelectMeetup(ev);
                  }
                }}
              />
            </div>
          </div>
        )}

        <CreateLogModal
          open={createLogOpen}
          user={currentUser}
          events={communityEvents}
          initialPreset={createLogPreset}
          onRequireLogin={() =>
            setAuthModalState({
              open: true,
              reason: "아웃도어 기록을 남기려면 먼저 로그인해 주세요.",
            })
          }
          onClose={() => {
            setCreateLogOpen(false);
            setCreateLogPreset(null);
          }}
          onCreated={(created) => {
            setOutdoorLogs((prev) => [created, ...prev.filter((l) => l.id !== created.id)]);
            setSelectedLogId(created.id);
          }}
        />

        <ShareCardModal log={shareCardLog} onClose={() => setShareCardLog(null)} />

        <ProfileEditModal
          open={profileEditOpen}
          user={currentUser}
          onClose={() => setProfileEditOpen(false)}
          onSaved={(updated) => {
            setCurrentUser(updated);
            setPublicProfiles((prev) => [
              ...prev.filter((p) => p.id !== updated.id),
              updated,
            ]);
            setOutdoorLogs((prev) =>
              prev.map((l) => (l.user_id === updated.id ? { ...l, user: updated } : l))
            );
          }}
        />

        <CreateEventModal
          open={createModalOpen}
          user={currentUser}
          initialPreset={createPreset}
          onRequireLogin={() =>
            setAuthModalState({
              open: true,
              reason: "세션을 개설하려면 Google 또는 이메일로 로그인해 주세요.",
            })
          }
          onClose={() => {
            setCreateModalOpen(false);
            setCreatePreset(null);
          }}
          onCreated={(created) => {
            setCommunityEvents((prev) =>
              [...prev.filter((e) => e.id !== created.id), created].sort((a, b) =>
                a.start_at.localeCompare(b.start_at)
              )
            );
            setActiveSection("sessions");
            handleSelectMeetup(created);
          }}
        />

        <AuthModal
          open={authModalState.open}
          reason={authModalState.reason}
          onClose={() => setAuthModalState({ open: false })}
          onAuthenticated={(u) => {
            setCurrentUser(u);
            refreshCommunity();
          }}
        />

        <ReportModal
          open={reportModalState.open}
          targetRace={reportModalState.race}
          onClose={() => setReportModalState({ open: false, race: null })}
        />
        <NaverGuideModal open={naverGuideOpen} onClose={() => setNaverGuideOpen(false)} />
      </div>
    );
  }

  // =========================================================================
  // VIEW B: Fullscreen Interactive Map + Luma Left Timeline/Detail Split Mode
  // =========================================================================
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#f7f8f9] text-[#131517]">
      {/* Slim Luma White Top Bar */}
      <header className="z-30 flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-black/[0.07] bg-white px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setViewMode("discover")}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#eceef1] px-2.5 py-1.5 text-xs font-bold text-[#131517] transition hover:bg-[#e2e5ea]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>타임라인 홈</span>
          </button>

          <span className="hidden text-[15px] font-bold tracking-[-0.03em] text-[#131517] sm:inline">
            runmap<span className="text-[#7e9ab8]">✦</span>
          </span>
        </div>

        {/* Center Compact Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8a9099]" />
          <input
            type="text"
            value={filters.query}
            onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
            placeholder="대회명, 지역(제주·춘천·영남알프스) 검색..."
            className="w-full rounded-[9px] border border-black/[0.08] bg-[#f7f8f9] py-1.5 pr-3 pl-8.5 text-xs font-medium text-[#131517] placeholder:text-[#9aa0a8] focus:border-[#131517]/30 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOnlyBookmarks((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded-[8px] px-2.5 text-xs font-semibold transition ${
              onlyBookmarks
                ? "bg-[#131517] text-white"
                : "bg-[#eceef1] text-[#3c4149] hover:bg-[#e2e5ea]"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                onlyBookmarks ? "fill-white" : bookmarkedIds.size > 0 ? "fill-rose-500 text-rose-500" : ""
              }`}
            />
            <span className="tabular-nums">{bookmarkedIds.size}</span>
          </button>

          <button
            type="button"
            onClick={() => setNaverGuideOpen(true)}
            title="네이버 지도 연동"
            className="hidden h-8 w-8 items-center justify-center rounded-[8px] bg-[#eceef1] text-[#3c4149] hover:bg-[#e2e5ea] sm:inline-flex"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setReportModalState({ open: true, race: null })}
            className="inline-flex h-8 items-center gap-1 rounded-[8px] bg-[#24272c] px-3 text-xs font-bold text-white hover:bg-[#131517]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">제보</span>
          </button>
        </div>
      </header>

      {/* Split Map Workspace */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Luma Panel (450px) */}
        <aside className="z-20 hidden h-full min-h-0 w-[450px] shrink-0 border-r border-black/[0.07] bg-[#f7f8f9] md:block">
          {selectedRace ? (
            <RaceDetail
              race={selectedRace}
              selectedDistIndex={selectedDistIndex}
              onSelectDistIndex={setSelectedDistIndex}
              activeCourse={activeCourse}
              courseLoading={courseLoading}
              isBookmarked={bookmarkedIds.has(selectedRace.id)}
              onToggleBookmark={handleToggleBookmark}
              onHoverCoursePoint={setHoverCoursePoint}
              onClose={handleCloseDetail}
              onOpenReportModal={(r) => setReportModalState({ open: true, race: r })}
            />
          ) : (
            <div className="h-full overflow-y-auto px-4 py-4">
              <LumaTimeline
                races={filteredRaces}
                tabCounts={tabCounts}
                selectedRaceId={selectedRaceId}
                bookmarkedIds={bookmarkedIds}
                onToggleBookmark={handleToggleBookmark}
                onSelectRace={handleSelectRace}
                onHoverRace={setHoveredRaceId}
                filters={filters}
                onFiltersChange={handleFiltersChange}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={handleResetFilters}
                userLocation={userLocation}
                onlyBookmarks={onlyBookmarks}
                onToggleOnlyBookmarks={() => setOnlyBookmarks((v) => !v)}
                onOpenReportModal={() => setReportModalState({ open: true, race: null })}
                compactMode
              />
            </div>
          )}
        </aside>

        {/* Fullscreen Right Map */}
        <section className="relative min-h-0 flex-1">
          <MapCanvas
            races={filteredRaces}
            selectedRace={selectedRace}
            hoveredRaceId={hoveredRaceId}
            activeCourse={activeCourse}
            hoverCoursePoint={hoverCoursePoint}
            onSelectRace={handleSelectRace}
            onSearchInBounds={(b) => setMapBounds(b)}
            boundsActive={Boolean(mapBounds)}
            onClearBounds={() => setMapBounds(null)}
            userLocation={userLocation}
            onRequestLocate={handleRequestLocate}
          />
        </section>

        {/* Mobile Bottom Sheet */}
        <div
          className={`fixed right-0 bottom-0 left-0 z-[500] flex flex-col rounded-t-[20px] border-t border-black/10 bg-[#f7f8f9] shadow-2xl transition-all duration-200 md:hidden ${sheetHeightClass}`}
        >
          <button
            type="button"
            onClick={() =>
              setMobileSnap((s) => (s === "peek" ? "half" : s === "half" ? "full" : "peek"))
            }
            className="flex shrink-0 flex-col items-center border-b border-black/[0.06] bg-white px-4 pt-2 pb-2 rounded-t-[20px]"
          >
            <span className="mb-1.5 h-1 w-9 rounded-full bg-neutral-300" />
            <div className="flex w-full items-center justify-between text-xs font-bold text-[#131517]">
              <span className="inline-flex items-center gap-1.5 truncate">
                <List className="h-3.5 w-3.5 text-[#7d828c]" />
                {selectedRace ? selectedRace.name : `국내 대회 ${filteredRaces.length}개`}
              </span>
              {mobileSnap === "full" ? (
                <ChevronDown className="h-4 w-4 text-[#7d828c]" />
              ) : (
                <ChevronUp className="h-4 w-4 text-[#7d828c]" />
              )}
            </div>
          </button>

          {mobileSnap !== "peek" && (
            <div className="min-h-0 flex-1 overflow-y-auto">
              {selectedRace ? (
                <RaceDetail
                  race={selectedRace}
                  selectedDistIndex={selectedDistIndex}
                  onSelectDistIndex={setSelectedDistIndex}
                  activeCourse={activeCourse}
                  courseLoading={courseLoading}
                  isBookmarked={bookmarkedIds.has(selectedRace.id)}
                  onToggleBookmark={handleToggleBookmark}
                  onHoverCoursePoint={setHoverCoursePoint}
                  onClose={handleCloseDetail}
                  onOpenReportModal={(r) => setReportModalState({ open: true, race: r })}
                />
              ) : (
                <div className="px-4 py-4">
                  <LumaTimeline
                    races={filteredRaces}
                    tabCounts={tabCounts}
                    selectedRaceId={selectedRaceId}
                    bookmarkedIds={bookmarkedIds}
                    onToggleBookmark={handleToggleBookmark}
                    onSelectRace={handleSelectRace}
                    onHoverRace={setHoveredRaceId}
                    filters={filters}
                    onFiltersChange={handleFiltersChange}
                    hasActiveFilters={hasActiveFilters}
                    onResetFilters={handleResetFilters}
                    userLocation={userLocation}
                    onlyBookmarks={onlyBookmarks}
                    onToggleOnlyBookmarks={() => setOnlyBookmarks((v) => !v)}
                    onOpenReportModal={() => setReportModalState({ open: true, race: null })}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <ReportModal
        open={reportModalState.open}
        targetRace={reportModalState.race}
        onClose={() => setReportModalState({ open: false, race: null })}
      />
      <NaverGuideModal open={naverGuideOpen} onClose={() => setNaverGuideOpen(false)} />
    </div>
  );
};

export default App;
