import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import {
  Compass,
  LocateFixed,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import type { CourseData, MapBounds, RaceEdition } from "../types/race";
import {
  formatShortDate,
  isClosingSoon,
  isEarlyClosed,
  isPartialClosed,
  isStrictlyOpenNow,
} from "../utils/raceUtils";

declare global {
  interface Window {
    naver?: {
      maps: any;
    };
  }
}

export interface MapCanvasProps {
  races: RaceEdition[];
  selectedRace: RaceEdition | null;
  hoveredRaceId: string | null;
  activeCourse: CourseData | null;
  hoverCoursePoint: { lat: number; lng: number; ele: number; km: number } | null;
  onSelectRace: (race: RaceEdition) => void;
  onSearchInBounds: (bounds: MapBounds) => void;
  boundsActive: boolean;
  onClearBounds: () => void;
  userLocation: { lat: number; lng: number } | null;
  onRequestLocate: () => void;
  compact?: boolean;
  onExpandFullMap?: () => void;
}

interface ClusterItem {
  id: string;
  lat: number;
  lng: number;
  races: RaceEdition[];
  isSameSpot: boolean;
}

const KOREA_CENTER: [number, number] = [127.82, 36.38]; // [lng, lat] for MapLibre

function clusterRaces(races: RaceEdition[], zoom: number, selectedId?: string): ClusterItem[] {
  // Even at max zoom, group races sharing the exact/near-identical start point (~250m)
  // so stacked races never block each other from being clicked.
  const cellSize =
    zoom >= 10.5
      ? 0.0025
      : zoom <= 5.8
      ? 0.95
      : zoom <= 6.8
      ? 0.65
      : zoom <= 8.0
      ? 0.35
      : zoom <= 9.2
      ? 0.17
      : 0.08;

  const buckets = new Map<string, RaceEdition[]>();
  for (const r of races) {
    const gx = Math.floor(r.location.lat / cellSize);
    const gy = Math.floor(r.location.lng / cellSize);
    const key = `${gx}:${gy}`;
    const arr = buckets.get(key) ?? [];
    arr.push(r);
    buckets.set(key, arr);
  }

  const out: ClusterItem[] = [];
  buckets.forEach((group, key) => {
    if (group.length === 1) {
      const r = group[0];
      out.push({ id: r.id, lat: r.location.lat, lng: r.location.lng, races: [r], isSameSpot: false });
      return;
    }

    const lats = group.map((r) => r.location.lat);
    const lngs = group.map((r) => r.location.lng);
    const spread = Math.max(
      Math.max(...lats) - Math.min(...lats),
      Math.max(...lngs) - Math.min(...lngs)
    );
    const isSameSpot = spread <= 0.004 || zoom >= 10.5;

    // Sort group so open/upcoming confirmed races come first, then chronological
    const sorted = [...group].sort((a, b) => {
      const rank = (r: RaceEdition) =>
        r.id === selectedId
          ? 0
          : r.status === "open"
          ? 1
          : r.status === "upcoming"
          ? 2
          : r.status === "announced"
          ? 3
          : 4;
      const diff = rank(a) - rank(b);
      return diff !== 0 ? diff : a.event_date.localeCompare(b.event_date);
    });

    const avgLat = lats.reduce((s, v) => s + v, 0) / lats.length;
    const avgLng = lngs.reduce((s, v) => s + v, 0) / lngs.length;
    out.push({
      id: `cluster-${key}`,
      lat: avgLat,
      lng: avgLng,
      races: sorted,
      isSameSpot,
    });
  });

  return out;
}

function buildStackPinHtml(item: ClusterItem, hasSelected: boolean): string {
  const first = item.races[0];
  const hasOpen = item.races.some((r) => r.status === "open");
  const dotColor = hasOpen ? "#0d7a48" : "#1d63dc";
  const label = (first.location.venue || first.location.city || first.location.region)
    .replace(/일원|일대|종합운동장|체육공원/g, "")
    .trim()
    .slice(0, 7) || first.location.city;

  return `<div class="rm-stack-pin${hasSelected ? " is-active" : ""}">
    <span class="rm-luma-dot" style="background:${dotColor};"></span>
    <span>${label}</span>
    <span class="rm-stack-count">+${item.races.length}</span>
  </div>`;
}

function buildLumaPinHtml(
  race: RaceEdition,
  isSelected: boolean,
  isHovered: boolean
): string {
  const urgent = isClosingSoon(race);
  const openNow = isStrictlyOpenNow(race);
  const dotColor = urgent
    ? "#d93025"
    : openNow
    ? "#0d7a48"
    : race.status === "upcoming"
    ? "#1d63dc"
    : race.is_predicted
    ? "#9aa0a8"
    : "#131517";

  const dateTag = formatShortDate(race.event_date);
  const shortTitle = race.name
    .replace(/^20\d{2}\s*/, "")
    .replace(/제\d+회\s*/, "")
    .replace(/\(.*?\)/g, "")
    .trim()
    .slice(0, 7);

  const pred = race.is_predicted ? " is-predicted" : "";
  const sel = isSelected ? " is-selected" : "";
  const hov = isHovered ? " is-hovered" : "";
  const prefix = race.is_predicted
    ? `<span style="font-size:9.5px;opacity:0.75;font-weight:700;">예상</span>`
    : `<span class="rm-luma-dot" style="background:${dotColor};"></span>`;

  return `<div class="rm-luma-pin${pred}${sel}${hov}">
    ${prefix}
    <span style="opacity:0.65;">${dateTag}</span>
    <span>${shortTitle}</span>
  </div>`;
}

/**
 * Restyle OpenFreeMap Bright vector style into Apple Maps ( 지도) pastel palette
 * + crisp Korean-first labels (name:ko) + OpenTopoMap terrain toggle + GPX course layers.
 */
function applyAppleMapsLookAndLayers(map: maplibregl.Map): void {
  const setPaintSafe = (id: string, prop: string, val: any) => {
    if (map.getLayer(id)) {
      try {
        map.setPaintProperty(id, prop as any, val);
      } catch {
        // ignore unsupported paint prop on specific layer
      }
    }
  };

  // 1. Apple Maps Signature Pastel Palette
  setPaintSafe("background", "background-color", "#f6f4ef");
  setPaintSafe("landuse-residential", "fill-color", "#f3f1ec");
  setPaintSafe("landuse-suburb", "fill-color", "#f3f1ec");
  setPaintSafe("landuse-commercial", "fill-color", "#efede7");
  setPaintSafe("landuse-industrial", "fill-color", "#eceae4");
  setPaintSafe("landuse-hospital", "fill-color", "#f7ecec");
  setPaintSafe("landuse-school", "fill-color", "#f4f0e4");
  setPaintSafe("park", "fill-color", "#d5edc9");
  setPaintSafe("landcover-grass", "fill-color", "#d8efd0");
  setPaintSafe("landcover-grass-park", "fill-color", "#d5edc9");
  setPaintSafe("landcover-wood", "fill-color", "#c7e5b9");
  setPaintSafe("water", "fill-color", "#a6d5fa");
  setPaintSafe("water-intermittent", "fill-color", "#b8defb");
  setPaintSafe("waterway-river", "line-color", "#a6d5fa");
  setPaintSafe("waterway-stream-canal", "line-color", "#b2daf9");
  setPaintSafe("waterway-other", "line-color", "#b8defb");
  setPaintSafe("building", "fill-color", "#ebe9e2");
  setPaintSafe("building-top", "fill-color", "#eeece6");
  setPaintSafe("building-top", "fill-outline-color", "#dfddd5");

  // Apple Maps Butter-Yellow Motorways & Crisp White Streets
  for (const prefix of ["highway", "bridge", "tunnel"]) {
    setPaintSafe(`${prefix}-motorway`, "line-color", "#ffd97d");
    setPaintSafe(`${prefix}-motorway-casing`, "line-color", "#eab952");
    setPaintSafe(`${prefix}-motorway-link`, "line-color", "#ffe194");
    setPaintSafe(`${prefix}-motorway-link-casing`, "line-color", "#e8c068");
    setPaintSafe(`${prefix}-trunk`, "line-color", "#ffe6a1");
    setPaintSafe(`${prefix}-trunk-casing`, "line-color", "#e5c879");
    setPaintSafe(`${prefix}-trunk-primary`, "line-color", "#ffe6a1");
    setPaintSafe(`${prefix}-primary`, "line-color", "#ffedb8");
    setPaintSafe(`${prefix}-primary-casing`, "line-color", "#e2d4ad");
    setPaintSafe(`${prefix}-secondary-tertiary`, "line-color", "#ffffff");
    setPaintSafe(`${prefix}-secondary-tertiary-casing`, "line-color", "#e2dfd7");
    setPaintSafe(`${prefix}-minor`, "line-color", "#ffffff");
    setPaintSafe(`${prefix}-minor-casing`, "line-color", "#e7e4dc");
    setPaintSafe(`${prefix}-link`, "line-color", "#ffffff");
  }

  // 2. Clean Korean-First Typography on All Map Labels (like Apple Maps KR!)
  const style = map.getStyle();
  for (const layer of style.layers || []) {
    if (layer.type !== "symbol") continue;
    const lid = layer.id;
    // Skip highway number shields
    if (lid.includes("shield")) continue;

    const existingField = (layer.layout as Record<string, any> | undefined)?.["text-field"];
    if (existingField) {
      try {
        map.setLayoutProperty(lid, "text-field", [
          "coalesce",
          ["get", "name:ko"],
          ["get", "name:nonlatin"],
          ["get", "name"],
        ]);
      } catch {
        // ignore
      }
    }

    // Soften label ink for Apple Maps elegance
    if (lid.startsWith("label_")) {
      setPaintSafe(lid, "text-color", "#45494f");
      setPaintSafe(lid, "text-halo-color", "rgba(255,255,255,0.92)");
      setPaintSafe(lid, "text-halo-width", 1.4);
    } else if (lid.startsWith("water")) {
      setPaintSafe(lid, "text-color", "#4679a3");
    } else if (lid.startsWith("poi_")) {
      setPaintSafe(lid, "text-color", "#6b707a");
    }
  }

  // 3. Add Native WebGL GeoJSON Course Route Source & Layers
  if (!map.getSource("active-course")) {
    map.addSource("active-course", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });

    map.addLayer({
      id: "active-course-halo",
      type: "line",
      source: "active-course",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: {
        "line-color": "#ffffff",
        "line-width": 8.5,
        "line-opacity": 0.94,
      },
    });

    map.addLayer({
      id: "active-course-line",
      type: "line",
      source: "active-course",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": 4.5,
        "line-opacity": 0.96,
      },
    });
  }
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  races,
  selectedRace,
  hoveredRaceId,
  activeCourse,
  hoverCoursePoint,
  onSelectRace,
  onSearchInBounds,
  boundsActive,
  onClearBounds,
  userLocation,
  onRequestLocate,
  compact = false,
  onExpandFullMap,
}) => {
  const defaultZoom = compact ? 5.6 : 6.4;
  const naverClientId = (import.meta.env.VITE_NAVER_MAP_CLIENT_ID as string | undefined)?.trim();
  const [engine, setEngine] = useState<"naver" | "vector">(naverClientId ? "naver" : "vector");
  const [naverReady, setNaverReady] = useState(false);
  const [vectorReady, setVectorReady] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(defaultZoom);
  const [showRequeryBtn, setShowRequeryBtn] = useState(false);
  const [latestBounds, setLatestBounds] = useState<MapBounds | null>(null);
  const [activeStack, setActiveStack] = useState<ClusterItem | null>(null);

  useEffect(() => {
    setActiveStack(null);
  }, [races]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const programmaticMoveRef = useRef(false);

  // Naver Maps refs (optional when user provides VITE_NAVER_MAP_CLIENT_ID)
  const naverMapRef = useRef<any>(null);
  const naverOverlaysRef = useRef<any[]>([]);
  const naverCourseOverlaysRef = useRef<any[]>([]);
  const naverLiveMarkerRef = useRef<any>(null);

  // MapLibre GL (Apple Maps look-and-feel) refs
  const mlMapRef = useRef<maplibregl.Map | null>(null);
  const mlMarkersRef = useRef<maplibregl.Marker[]>([]);
  const mlCourseMarkersRef = useRef<maplibregl.Marker[]>([]);
  const mlLiveMarkerRef = useRef<maplibregl.Marker | null>(null);

  // 1. Optional Naver Maps v3 script
  useEffect(() => {
    if (!naverClientId) {
      setEngine("vector");
      return;
    }
    if (window.naver?.maps) {
      setEngine("naver");
      setNaverReady(true);
      return;
    }
    const script = document.createElement("script");
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(
      naverClientId
    )}`;
    script.async = true;
    script.onload = () => {
      if (window.naver?.maps) {
        setEngine("naver");
        setNaverReady(true);
      } else {
        setEngine("vector");
      }
    };
    script.onerror = () => setEngine("vector");
    document.head.appendChild(script);
  }, [naverClientId]);

  // 2A. Init Naver Map (optional)
  useEffect(() => {
    if (engine !== "naver" || !naverReady || !containerRef.current || !window.naver?.maps) return;
    if (naverMapRef.current) return;

    const { maps } = window.naver;
    const map = new maps.Map(containerRef.current, {
      center: new maps.LatLng(KOREA_CENTER[1], KOREA_CENTER[0]),
      zoom: compact ? 6 : 7,
      minZoom: 6,
      maxZoom: 18,
      mapTypeId: maps.MapTypeId.NORMAL,
      zoomControl: false,
      mapDataControl: false,
    });
    naverMapRef.current = map;

    maps.Event.addListener(map, "idle", () => {
      setZoomLevel(map.getZoom());
      const b = map.getBounds();
      if (b) {
        setLatestBounds({
          north: b.getNE().lat(),
          south: b.getSW().lat(),
          east: b.getNE().lng(),
          west: b.getSW().lng(),
        });
      }
    });
    maps.Event.addListener(map, "dragend", () => setShowRequeryBtn(true));
    maps.Event.addListener(map, "zoom_changed", () => {
      if (!programmaticMoveRef.current) setShowRequeryBtn(true);
    });
    maps.Event.addListener(map, "click", () => setActiveStack(null));

    return () => {
      naverMapRef.current = null;
    };
  }, [engine, naverReady, compact]);

  // 2B. Init MapLibre GL Apple-Maps-Styled Vector Map (Free, Zero API Keys!)
  useEffect(() => {
    if (engine !== "vector" || !containerRef.current) return;
    if (mlMapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/bright",
      center: KOREA_CENTER,
      zoom: defaultZoom,
      minZoom: 5,
      maxZoom: 17,
      attributionControl: { compact: true },
      canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
    });
    mlMapRef.current = map;

    map.on("style.load", () => {
      applyAppleMapsLookAndLayers(map);
      setVectorReady(true);
    });

    map.on("moveend", () => {
      setZoomLevel(map.getZoom());
      const b = map.getBounds();
      setLatestBounds({
        north: b.getNorth(),
        south: b.getSouth(),
        east: b.getEast(),
        west: b.getWest(),
      });
    });
    map.on("dragend", () => setShowRequeryBtn(true));
    map.on("zoomend", () => {
      if (!programmaticMoveRef.current) setShowRequeryBtn(true);
    });
    map.on("click", () => setActiveStack(null));

    return () => {
      mlMarkersRef.current.forEach((m) => m.remove());
      mlCourseMarkersRef.current.forEach((m) => m.remove());
      mlLiveMarkerRef.current?.remove();
      mlMarkersRef.current = [];
      mlCourseMarkersRef.current = [];
      mlLiveMarkerRef.current = null;
      map.remove();
      mlMapRef.current = null;
      setVectorReady(false);
    };
  }, [engine, defaultZoom]);

  // 3. Clustered DOM Markers Rendering
  const visibleMapRaces = useMemo(
    () => (activeCourse && selectedRace ? [selectedRace] : races),
    [activeCourse, selectedRace, races]
  );

  const clusters = useMemo(
    () => clusterRaces(visibleMapRaces, zoomLevel, selectedRace?.id),
    [visibleMapRaces, zoomLevel, selectedRace?.id]
  );

  useEffect(() => {
    if (engine === "naver" && naverMapRef.current && window.naver?.maps) {
      const { maps } = window.naver;
      naverOverlaysRef.current.forEach((m) => m.setMap(null));
      naverOverlaysRef.current = [];

      clusters.forEach((item) => {
        if (item.races.length > 1) {
          const hasSel = item.races.some((r) => r.id === selectedRace?.id);
          const marker = new maps.Marker({
            position: new maps.LatLng(item.lat, item.lng),
            map: naverMapRef.current,
            zIndex: hasSel ? 450 : item.isSameSpot ? 320 : 200,
            icon: {
              content: item.isSameSpot
                ? buildStackPinHtml(item, hasSel || activeStack?.id === item.id)
                : `<div class="rm-cluster">${item.races.length}</div>`,
              anchor: item.isSameSpot ? new maps.Point(48, 14) : new maps.Point(16, 16),
            },
          });
          maps.Event.addListener(marker, "click", () => {
            if (item.isSameSpot || naverMapRef.current.getZoom() >= 13) {
              setActiveStack(item);
            } else {
              naverMapRef.current.setCenter(new maps.LatLng(item.lat, item.lng));
              naverMapRef.current.setZoom(Math.min(13, naverMapRef.current.getZoom() + 2));
            }
          });
          naverOverlaysRef.current.push(marker);
        } else {
          const race = item.races[0];
          const isSelected = selectedRace?.id === race.id;
          const isHovered = hoveredRaceId === race.id;
          const marker = new maps.Marker({
            position: new maps.LatLng(race.location.lat, race.location.lng),
            map: naverMapRef.current,
            zIndex: isSelected ? 500 : isHovered ? 400 : 100,
            icon: {
              content: buildLumaPinHtml(race, isSelected, isHovered),
              anchor: new maps.Point(48, 13),
            },
          });
          maps.Event.addListener(marker, "click", () => {
            setActiveStack(null);
            onSelectRace(race);
          });
          naverOverlaysRef.current.push(marker);
        }
      });
    } else if (engine === "vector" && vectorReady && mlMapRef.current) {
      const map = mlMapRef.current;
      mlMarkersRef.current.forEach((m) => m.remove());
      mlMarkersRef.current = [];

      clusters.forEach((item) => {
        const el = document.createElement("div");
        if (item.races.length > 1) {
          const hasSel = item.races.some((r) => r.id === selectedRace?.id);
          const isOpenStack = activeStack?.id === item.id;
          if (item.isSameSpot) {
            el.innerHTML = buildStackPinHtml(item, hasSel || isOpenStack);
            el.style.zIndex = isOpenStack || hasSel ? "60" : "35";
          } else {
            el.innerHTML = `<div class="rm-cluster">${item.races.length}</div>`;
            el.style.zIndex = "25";
          }
          el.addEventListener("click", (e) => {
            e.stopPropagation();
            if (item.isSameSpot || map.getZoom() >= 12.5) {
              setActiveStack(item);
              map.easeTo({ center: [item.lng, item.lat], duration: 300 });
            } else {
              setActiveStack(null);
              map.flyTo({
                center: [item.lng, item.lat],
                zoom: Math.min(12.5, map.getZoom() + 2),
                duration: 450,
              });
            }
          });
          const marker = new maplibregl.Marker({ element: el, anchor: "center" })
            .setLngLat([item.lng, item.lat])
            .addTo(map);
          mlMarkersRef.current.push(marker);
        } else {
          const race = item.races[0];
          const isSelected = selectedRace?.id === race.id;
          const isHovered = hoveredRaceId === race.id;
          el.innerHTML = buildLumaPinHtml(race, isSelected, isHovered);
          if (isSelected) el.style.zIndex = "50";
          else if (isHovered) el.style.zIndex = "40";
          el.addEventListener("click", (e) => {
            e.stopPropagation();
            setActiveStack(null);
            onSelectRace(race);
          });
          const marker = new maplibregl.Marker({ element: el, anchor: "center" })
            .setLngLat([race.location.lng, race.location.lat])
            .addTo(map);
          mlMarkersRef.current.push(marker);
        }
      });
    }
  }, [engine, clusters, selectedRace?.id, hoveredRaceId, activeStack?.id, onSelectRace, naverReady, vectorReady]);

  // 5. Render GPX Course Polyline + Checkpoints + FitBounds
  useEffect(() => {
    const clearCourse = () => {
      naverCourseOverlaysRef.current.forEach((o) => o.setMap(null));
      naverCourseOverlaysRef.current = [];
      mlCourseMarkersRef.current.forEach((m) => m.remove());
      mlCourseMarkersRef.current = [];
      const src = mlMapRef.current?.getSource("active-course") as
        | maplibregl.GeoJSONSource
        | undefined;
      src?.setData({ type: "FeatureCollection", features: [] });
    };
    clearCourse();
    if (!selectedRace) return;

    const strokeColor = selectedRace.category === "trail" ? "#0d7a48" : "#1d63dc";

    if (activeCourse && activeCourse.points.length > 1) {
      const firstPt = activeCourse.points[0];
      const lastPt = activeCourse.points[activeCourse.points.length - 1];
      const isLoop =
        Math.abs(firstPt[0] - lastPt[0]) < 0.002 && Math.abs(firstPt[1] - lastPt[1]) < 0.002;

      if (engine === "naver" && naverMapRef.current && window.naver?.maps) {
        const { maps } = window.naver;
        const path = activeCourse.points.map((p) => new maps.LatLng(p[0], p[1]));

        const halo = new maps.Polyline({
          map: naverMapRef.current,
          path,
          strokeColor: "#ffffff",
          strokeWeight: 8,
          strokeOpacity: 0.92,
          zIndex: 240,
        });
        const line = new maps.Polyline({
          map: naverMapRef.current,
          path,
          strokeColor,
          strokeWeight: 4.5,
          strokeOpacity: 0.96,
          zIndex: 260,
        });
        naverCourseOverlaysRef.current.push(halo, line);

        const bounds = new maps.LatLngBounds(path[0], path[0]);
        path.forEach((pt) => bounds.extend(pt));
        programmaticMoveRef.current = true;
        setShowRequeryBtn(false);
        naverMapRef.current.fitBounds(bounds, { top: 56, right: 48, bottom: 56, left: 48 });
        setTimeout(() => {
          programmaticMoveRef.current = false;
        }, 700);
      } else if (engine === "vector" && vectorReady && mlMapRef.current) {
        const map = mlMapRef.current;
        const coords: [number, number][] = activeCourse.points.map((p) => [p[1], p[0]]);

        const src = map.getSource("active-course") as maplibregl.GeoJSONSource | undefined;
        src?.setData({
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: { color: strokeColor },
              geometry: { type: "LineString", coordinates: coords },
            },
          ],
        });

        // Origin & Finish dots
        const originEl = document.createElement("div");
        originEl.innerHTML = `<div class="rm-origin-pulse"><div class="rm-origin-core"></div></div>`;
        mlCourseMarkersRef.current.push(
          new maplibregl.Marker({ element: originEl, anchor: "center" })
            .setLngLat([firstPt[1], firstPt[0]])
            .addTo(map)
        );

        if (!isLoop) {
          const finishEl = document.createElement("div");
          finishEl.innerHTML = `<div class="rm-finish-dot"></div>`;
          mlCourseMarkersRef.current.push(
            new maplibregl.Marker({ element: finishEl, anchor: "center" })
              .setLngLat([lastPt[1], lastPt[0]])
              .addTo(map)
          );
        }

        // Checkpoints
        activeCourse.checkpoints.forEach((cp) => {
          const cpEl = document.createElement("div");
          cpEl.innerHTML = `<div class="rm-cp-badge">${cp.name}</div>`;
          mlCourseMarkersRef.current.push(
            new maplibregl.Marker({ element: cpEl, anchor: "center" })
              .setLngLat([cp.lng, cp.lat])
              .addTo(map)
          );
        });

        const bounds = new maplibregl.LngLatBounds(coords[0], coords[0]);
        coords.forEach((c) => bounds.extend(c));
        programmaticMoveRef.current = true;
        setShowRequeryBtn(false);
        map.fitBounds(bounds, { padding: 54, maxZoom: 13, duration: 550 });
        setTimeout(() => {
          programmaticMoveRef.current = false;
        }, 700);
      }
    } else {
      programmaticMoveRef.current = true;
      setShowRequeryBtn(false);
      if (engine === "naver" && naverMapRef.current && window.naver?.maps) {
        const { maps } = window.naver;
        naverMapRef.current.morph(
          new maps.LatLng(selectedRace.location.lat, selectedRace.location.lng),
          Math.max(naverMapRef.current.getZoom(), compact ? 9 : 11)
        );
      } else if (engine === "vector" && vectorReady && mlMapRef.current) {
        mlMapRef.current.flyTo({
          center: [selectedRace.location.lng, selectedRace.location.lat],
          zoom: Math.max(mlMapRef.current.getZoom(), compact ? 9 : 11),
          duration: 500,
        });
      }
      setTimeout(() => {
        programmaticMoveRef.current = false;
      }, 700);
    }
  }, [engine, selectedRace, activeCourse, naverReady, vectorReady, compact]);

  // 6. Sync Elevation Chart Hover Pointer onto Map
  useEffect(() => {
    if (engine === "naver" && naverMapRef.current && window.naver?.maps) {
      const { maps } = window.naver;
      if (!hoverCoursePoint) {
        if (naverLiveMarkerRef.current) {
          naverLiveMarkerRef.current.setMap(null);
          naverLiveMarkerRef.current = null;
        }
        return;
      }
      const pos = new maps.LatLng(hoverCoursePoint.lat, hoverCoursePoint.lng);
      if (!naverLiveMarkerRef.current) {
        naverLiveMarkerRef.current = new maps.Marker({
          position: pos,
          map: naverMapRef.current,
          zIndex: 999,
          icon: { content: `<div class="rm-live-dot"></div>`, anchor: new maps.Point(7.5, 7.5) },
        });
      } else {
        naverLiveMarkerRef.current.setPosition(pos);
      }
    } else if (engine === "vector" && vectorReady && mlMapRef.current) {
      if (!hoverCoursePoint) {
        mlLiveMarkerRef.current?.remove();
        mlLiveMarkerRef.current = null;
        return;
      }
      if (!mlLiveMarkerRef.current) {
        const el = document.createElement("div");
        el.innerHTML = `<div class="rm-live-dot"></div>`;
        el.style.zIndex = "99";
        mlLiveMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat([hoverCoursePoint.lng, hoverCoursePoint.lat])
          .addTo(mlMapRef.current);
      } else {
        mlLiveMarkerRef.current.setLngLat([hoverCoursePoint.lng, hoverCoursePoint.lat]);
      }
    }
  }, [engine, hoverCoursePoint, naverReady, vectorReady]);

  // 7. Pan to user location
  useEffect(() => {
    if (!userLocation) return;
    if (engine === "naver" && naverMapRef.current && window.naver?.maps) {
      const { maps } = window.naver;
      naverMapRef.current.morph(new maps.LatLng(userLocation.lat, userLocation.lng), 11);
    } else if (engine === "vector" && vectorReady && mlMapRef.current) {
      mlMapRef.current.flyTo({ center: [userLocation.lng, userLocation.lat], zoom: 11, duration: 550 });
    }
  }, [engine, userLocation, vectorReady]);

  const handleZoom = (delta: number) => {
    if (engine === "naver" && naverMapRef.current) {
      naverMapRef.current.setZoom(naverMapRef.current.getZoom() + delta);
    } else if (engine === "vector" && mlMapRef.current) {
      mlMapRef.current.zoomTo(mlMapRef.current.getZoom() + delta, { duration: 220 });
    }
  };

  const handleResetView = () => {
    onClearBounds();
    setShowRequeryBtn(false);
    programmaticMoveRef.current = true;
    if (engine === "naver" && naverMapRef.current && window.naver?.maps) {
      const { maps } = window.naver;
      naverMapRef.current.morph(
        new maps.LatLng(KOREA_CENTER[1], KOREA_CENTER[0]),
        compact ? 6 : 7
      );
    } else if (engine === "vector" && mlMapRef.current) {
      mlMapRef.current.flyTo({ center: KOREA_CENTER, zoom: defaultZoom, duration: 480 });
    }
    setTimeout(() => {
      programmaticMoveRef.current = false;
    }, 600);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#f6f4ef]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top Center: Requery in Map Bounds */}
      {!compact && (
        <div className="pointer-events-none absolute top-3.5 left-1/2 z-[400] flex -translate-x-1/2 items-center gap-2">
          {showRequeryBtn && latestBounds && (
            <button
              type="button"
              onClick={() => {
                onSearchInBounds(latestBounds);
                setShowRequeryBtn(false);
              }}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#131517] px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:bg-black"
            >
              <Compass className="h-3.5 w-3.5 text-[#8ea8c3]" />
              <span>이 지도 영역에서 재검색</span>
            </button>
          )}
          {boundsActive && (
            <button
              type="button"
              onClick={handleResetView}
              className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-black/10 bg-white/95 px-3.5 py-2 text-xs font-bold text-[#131517] shadow-md"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>전국 전체</span>
            </button>
          )}
        </div>
      )}

      {/* Compact Mode Top-Right Expand Button */}
      {compact && onExpandFullMap && (
        <button
          type="button"
          onClick={onExpandFullMap}
          className="pointer-events-auto absolute top-2.5 right-2.5 z-[400] inline-flex items-center gap-1 rounded-[8px] border border-black/10 bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#131517] shadow-sm backdrop-blur-xs transition hover:bg-white"
        >
          <Maximize2 className="h-3 w-3" />
          <span>크게 보기</span>
        </button>
      )}

      {/* Same-Venue Multi-Race Picker Popover (Solves overlapping start points at any zoom) */}
      {activeStack && activeStack.races.length > 1 && (
        <div
          className={`pointer-events-auto absolute z-[450] flex flex-col overflow-hidden rounded-[14px] border border-black/[0.10] bg-white/98 shadow-[0_12px_36px_rgba(19,21,23,0.18)] backdrop-blur-md ${
            compact
              ? "right-2.5 bottom-2.5 left-2.5 max-h-[215px]"
              : "bottom-5 left-1/2 w-[calc(100%-24px)] max-w-[380px] -translate-x-1/2 max-h-[300px]"
          }`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-black/[0.06] bg-[#fafbfc] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1d63dc]" />
              <span className="truncate text-xs font-bold text-[#131517]">
                {activeStack.races[0].location.region} {activeStack.races[0].location.city}
              </span>
              <span className="shrink-0 rounded-full bg-[#131517] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white">
                {activeStack.races.length}개 대회
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveStack(null)}
              className="rounded-[6px] p-1 text-[#7d828c] transition hover:bg-[#eceef1] hover:text-[#131517]"
              aria-label="닫기"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-black/[0.05]">
            {activeStack.races.map((race) => {
              const urgent = isClosingSoon(race);
              const openNow = isStrictlyOpenNow(race);
              const isSel = selectedRace?.id === race.id;
              return (
                <button
                  key={race.id}
                  type="button"
                  onClick={() => {
                    setActiveStack(null);
                    onSelectRace(race);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition ${
                    isSel
                      ? "bg-[#f0f4ff]"
                      : race.is_predicted
                      ? "bg-[#fafbfc] hover:bg-[#f2f4f7]"
                      : "bg-white hover:bg-[#f7f8f9]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold">
                      <span className="tabular-nums text-[#5f6570]">
                        {formatShortDate(race.event_date)}
                      </span>
                      {race.is_predicted ? (
                        <span className="rounded border border-dashed border-[#c5cad3] bg-white px-1.5 py-0.2 text-[#6b707a]">
                          발표 전 예상
                        </span>
                      ) : isEarlyClosed(race) ? (
                        <span className="rounded bg-[#fdecec] px-1.5 py-0.2 text-[#c92a2a]">
                          조기 마감
                        </span>
                      ) : isPartialClosed(race) ? (
                        <span className="rounded bg-amber-50 px-1.5 py-0.2 text-amber-800">
                          일부 종목 마감
                        </span>
                      ) : urgent ? (
                        <span className="rounded bg-[#fdecec] px-1.5 py-0.2 text-[#d93025]">
                          마감임박
                        </span>
                      ) : openNow ? (
                        <span className="rounded bg-[#e4f5ec] px-1.5 py-0.2 text-[#0d7a48]">
                          {race.reg_availability === "check_official" ? "접수 기간 중" : "지금 신청 가능"}
                        </span>
                      ) : race.status === "upcoming" ? (
                        <span className="rounded bg-[#e8f1fd] px-1.5 py-0.2 text-[#1d63dc]">
                          신청 예정
                        </span>
                      ) : race.status === "closed" ? (
                        <span className="rounded bg-[#eceef1] px-1.5 py-0.2 text-[#5f6570]">
                          접수 종료
                        </span>
                      ) : (
                        <span className="rounded bg-[#131517] px-1.5 py-0.2 text-white">
                          공식 확정
                        </span>
                      )}
                      <span className="text-[#8a9099]">
                        {race.category === "trail" ? "트레일" : "도로"}
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 truncate text-[12.5px] font-bold ${
                        race.is_predicted ? "text-[#4b525c]" : "text-[#131517]"
                      }`}
                    >
                      {race.name}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-[10.5px] font-semibold tabular-nums text-[#6b707a]">
                    {race.distances
                      .slice(0, 2)
                      .map((d) => d.label)
                      .join("·")}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Right Map Controls (Fixed Normal Map: Zoom + Locate/Reset) */}
      <div
        className={`pointer-events-auto absolute right-3 z-[400] flex flex-col gap-1.5 ${
          compact ? "bottom-7" : "top-3.5"
        }`}
      >
        <div className="flex flex-col overflow-hidden rounded-[10px] border border-black/10 bg-white/95 shadow-sm backdrop-blur-xs">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="확대"
            className="flex h-8 w-8 items-center justify-center text-[#131517] hover:bg-neutral-50"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="축소"
            className="flex h-8 w-8 items-center justify-center border-t border-black/[0.06] text-[#131517] hover:bg-neutral-50"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        </div>

        {!compact && (
          <div className="flex flex-col overflow-hidden rounded-[10px] border border-black/10 bg-white/95 shadow-sm backdrop-blur-xs">
            <button
              type="button"
              onClick={onRequestLocate}
              title="내 위치"
              aria-label="내 위치"
              className="flex h-8 w-8 items-center justify-center text-[#131517] hover:bg-neutral-50"
            >
              <LocateFixed className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="전국 보기"
              aria-label="전국 보기"
              className="flex h-8 w-8 items-center justify-center border-t border-black/[0.06] text-[#131517] hover:bg-neutral-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
