import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import type { CourseData } from "../../types/race";
import {
  DIFFICULTY_META,
  buildGradeColoredCourseGeoJson,
  type HikingTrail,
} from "../../data/hikingTrails";

interface HikingMapProps {
  mode?: "overview" | "course";
  trails: HikingTrail[];
  selectedTrail: HikingTrail | null;
  hoveredTrailId?: string | null;
  activeCourse: CourseData | null;
  hoverCoursePoint: { lat: number; lng: number; ele: number; km: number } | null;
  focusedStepIndex?: number | null;
  onSelectTrail?: (trail: HikingTrail) => void;
  onSelectStepIndex?: (index: number) => void;
  onExpand?: () => void;
  className?: string;
}

const OPENFREEMAP_BRIGHT_STYLE = "https://tiles.openfreemap.org/styles/bright";
const KOREA_CENTER: [number, number] = [127.78, 36.35];
const KOREA_ZOOM = 6.2;

function localizeKoreanLabels(map: maplibregl.Map): void {
  try {
    const style = map.getStyle();
    if (!style || !style.layers) return;
    for (const layer of style.layers) {
      if (layer.type !== "symbol") continue;
      const layout = layer.layout as Record<string, unknown> | undefined;
      if (!layout || !layout["text-field"]) continue;
      const id = layer.id.toLowerCase();
      if (id.includes("shield") || id.includes("ref") || id.includes("number")) continue;
      try {
        map.setLayoutProperty(layer.id, "text-field", [
          "coalesce",
          ["get", "name:ko"],
          ["get", "name_ko"],
          ["get", "name:latin"],
          ["get", "name"],
        ]);
      } catch {
        // ignore incompatible layers
      }
    }
  } catch {
    // ignore
  }
}

function findStyleFont(map: maplibregl.Map): string[] {
  try {
    const layers = map.getStyle()?.layers || [];
    for (const l of layers) {
      if (l.type === "symbol") {
        const font = (l.layout as Record<string, unknown> | undefined)?.["text-font"];
        if (Array.isArray(font) && font.length > 0 && typeof font[0] === "string") {
          return font as string[];
        }
      }
    }
  } catch {
    // ignore
  }
  return ["Noto Sans Regular"];
}

function buildTrailsGeoJson(
  trails: HikingTrail[],
  selectedId: string | null,
  hoveredId: string | null
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: trails.map((t) => ({
      type: "Feature",
      properties: {
        id: t.id,
        label: t.mountain_name,
        color: DIFFICULTY_META[t.difficulty].pinColor,
        selected: t.id === selectedId ? 1 : 0,
        hovered: t.id === hoveredId ? 1 : 0,
        priority: t.id === selectedId ? 1 : t.kfs_number ? 2 : 3,
      },
      geometry: {
        type: "Point",
        coordinates: [t.summit_lng ?? t.lng, t.summit_lat ?? t.lat],
      },
    })),
  };
}

export const HikingMap: React.FC<HikingMapProps> = ({
  mode = "overview",
  trails,
  selectedTrail,
  hoveredTrailId = null,
  activeCourse,
  hoverCoursePoint,
  focusedStepIndex = null,
  onSelectTrail,
  onSelectStepIndex,
  onExpand,
  className = "h-[360px] w-full",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const courseMarkersRef = useRef<maplibregl.Marker[]>([]);
  const hoverMarkerRef = useRef<maplibregl.Marker | null>(null);
  const trailsMapRef = useRef<Map<string, HikingTrail>>(new Map());
  const onSelectTrailRef = useRef(onSelectTrail);
  onSelectTrailRef.current = onSelectTrail;

  useEffect(() => {
    const m = new Map<string, HikingTrail>();
    for (const t of trails) m.set(t.id, t);
    trailsMapRef.current = m;
  }, [trails]);

  const fitCourseBounds = (map: maplibregl.Map, course: CourseData, animate = true) => {
    if (!course.points.length) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const [lat, lng] of course.points) {
      bounds.extend([lng, lat]);
    }
    map.fitBounds(bounds, {
      padding:
        mode === "course"
          ? { top: 56, bottom: 56, left: 92, right: 92 }
          : { top: 44, bottom: 44, left: 48, right: 48 },
      maxZoom: mode === "course" ? 14.2 : 13.2,
      duration: animate ? 550 : 0,
    });
  };

  // 1. Initialize MapLibre GL map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initCenter: [number, number] =
      mode === "course" && selectedTrail
        ? [selectedTrail.summit_lng ?? selectedTrail.lng, selectedTrail.summit_lat ?? selectedTrail.lat]
        : KOREA_CENTER;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OPENFREEMAP_BRIGHT_STYLE,
      center: initCenter,
      zoom: mode === "course" ? 12.2 : KOREA_ZOOM,
      minZoom: 5,
      maxZoom: 17,
      pitchWithRotate: false,
      dragRotate: false,
      attributionControl: false,
      canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");

    map.on("style.load", () => {
      localizeKoreanLabels(map);

      // GPX course halo & grade-colored track sources
      if (!map.getSource("hiking-course-halo")) {
        map.addSource("hiking-course-halo", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "hiking-course-halo-line",
          type: "line",
          source: "hiking-course-halo",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": "#ffffff",
            "line-width": mode === "course" ? 8.5 : 7,
            "line-opacity": 0.94,
          },
        });
      }

      if (!map.getSource("hiking-course-grade")) {
        map.addSource("hiking-course-grade", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "hiking-course-grade-line",
          type: "line",
          source: "hiking-course-grade",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": ["get", "color"],
            "line-width": mode === "course" ? 4.8 : 4,
            "line-opacity": 0.96,
          },
        });
      }

      // Overview mode: GPU-accelerated native WebGL pins + collision-free Korean labels for 100+ mountains!
      if (mode === "overview" && !map.getSource("hiking-trails-src")) {
        const styleFont = findStyleFont(map);
        map.addSource("hiking-trails-src", {
          type: "geojson",
          data: buildTrailsGeoJson(trails, selectedTrail?.id ?? null, hoveredTrailId),
        });

        map.addLayer({
          id: "hiking-trails-circles",
          type: "circle",
          source: "hiking-trails-src",
          paint: {
            "circle-radius": [
              "case",
              ["==", ["get", "selected"], 1],
              9.5,
              ["==", ["get", "hovered"], 1],
              8,
              5.8,
            ],
            "circle-color": [
              "case",
              ["==", ["get", "selected"], 1],
              "#131517",
              ["to-color", ["get", "color"], "#0d7a48"],
            ],
            "circle-stroke-width": [
              "case",
              ["==", ["get", "selected"], 1],
              2.8,
              2,
            ],
            "circle-stroke-color": "#ffffff",
            "circle-opacity": 0.96,
          },
        });

        try {
          map.addLayer({
            id: "hiking-trails-labels",
            type: "symbol",
            source: "hiking-trails-src",
            layout: {
              "text-field": ["get", "label"],
              "text-font": styleFont,
              "text-size": [
                "case",
                ["==", ["get", "selected"], 1],
                12.5,
                11,
              ],
              "text-offset": [0, 1.15],
              "text-anchor": "top",
              "text-allow-overlap": false,
              "text-padding": 3,
              "symbol-sort-key": ["get", "priority"],
            },
            paint: {
              "text-color": [
                "case",
                ["==", ["get", "selected"], 1],
                "#131517",
                "#1e232a",
              ],
              "text-halo-color": "#ffffff",
              "text-halo-width": 2,
            },
          });
        } catch {
          // circle layer still works cleanly even if glyph font differs
        }

        const handlePinClick = (e: maplibregl.MapLayerMouseEvent) => {
          const feat = e.features?.[0];
          const tid = feat?.properties?.id as string | undefined;
          if (!tid) return;
          const trail = trailsMapRef.current.get(tid);
          if (trail && onSelectTrailRef.current) {
            onSelectTrailRef.current(trail);
          }
        };

        map.on("click", "hiking-trails-circles", handlePinClick);
        map.on("click", "hiking-trails-labels", handlePinClick);
        map.on("mouseenter", "hiking-trails-circles", () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", "hiking-trails-circles", () => {
          map.getCanvas().style.cursor = "";
        });
        map.on("mouseenter", "hiking-trails-labels", () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", "hiking-trails-labels", () => {
          map.getCanvas().style.cursor = "";
        });
      }

      setMapReady(true);
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      courseMarkersRef.current.forEach((m) => m.remove());
      courseMarkersRef.current = [];
      hoverMarkerRef.current?.remove();
      hoverMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // 2. Sync overview GPU pin layer data
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || mode !== "overview") return;
    const src = map.getSource("hiking-trails-src") as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    src.setData(buildTrailsGeoJson(trails, selectedTrail?.id ?? null, hoveredTrailId));
  }, [trails, selectedTrail, hoveredTrailId, mapReady, mode]);

  // 3. Render slope-grade colored GPX course line + numbered checkpoint pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const haloSrc = map.getSource("hiking-course-halo") as maplibregl.GeoJSONSource | undefined;
    const gradeSrc = map.getSource("hiking-course-grade") as maplibregl.GeoJSONSource | undefined;

    courseMarkersRef.current.forEach((m) => m.remove());
    courseMarkersRef.current = [];

    if (!activeCourse || !selectedTrail || activeCourse.points.length < 2) {
      haloSrc?.setData({ type: "FeatureCollection", features: [] });
      gradeSrc?.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    const fullCoords = activeCourse.points.map(([lat, lng]) => [lng, lat]);
    haloSrc?.setData({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: fullCoords },
        },
      ],
    });
    gradeSrc?.setData(buildGradeColoredCourseGeoJson(activeCourse));

    // In course mode (or overview when selected), render numbered/tagged step markers
    const steps = selectedTrail.course_steps;
    const markersToDraw =
      mode === "course"
        ? steps.map((st, idx) => ({ st, idx }))
        : steps
            .map((st, idx) => ({ st, idx }))
            .filter(({ st, idx }) => idx === 0 || st.tag === "summit");

    markersToDraw.forEach(({ st, idx }) => {
      // Avoid duplicating finish marker directly on top of start marker in loops
      if (
        st.tag === "finish" &&
        steps.length > 1 &&
        Math.hypot(st.lat - steps[0].lat, st.lng - steps[0].lng) < 0.0005
      ) {
        return;
      }

      const isFocused = focusedStepIndex === idx;
      const isStart = idx === 0 || st.tag === "start";
      const isSummit = st.tag === "summit";
      const isFinish = st.tag === "finish";

      const wrap = document.createElement("button");
      wrap.type = "button";
      wrap.title = `${st.name} (${st.km}km · ${st.ele}m)`;
      wrap.style.cssText =
        "display:flex;align-items:center;gap:4px;border:none;background:transparent;padding:0;cursor:pointer;";

      const bgColor = isStart
        ? "#0d7a48"
        : isSummit
        ? "#dc2626"
        : isFinish
        ? "#2563eb"
        : isFocused
        ? "#131517"
        : "#ffffff";
      const textColor = isStart || isSummit || isFinish || isFocused ? "#ffffff" : "#131517";
      const badgeLabel = isStart ? "출발" : isSummit ? "정상" : isFinish ? "도착" : `${idx}`;

      const pill = document.createElement("span");
      pill.style.cssText = `
        display:inline-flex;align-items:center;gap:4px;
        padding:${isStart || isSummit || isFinish || isFocused ? "3px 8px" : "2px 6px"};
        border-radius:999px;
        background:${bgColor};
        color:${textColor};
        font-size:10.5px;font-weight:800;
        border:2px solid ${isFocused ? "#3b82f6" : "#ffffff"};
        box-shadow:${
          isFocused
            ? "0 0 0 4px rgba(59,130,246,0.32), 0 4px 12px rgba(0,0,0,0.28)"
            : "0 2px 8px rgba(19,21,23,0.24)"
        };
        white-space:nowrap;
        transition:transform 0.15s ease;
      `;

      const shortName =
        st.name.length > 9 ? st.name.slice(0, 8) + "…" : st.name;

      pill.textContent =
        isStart
          ? "출발"
          : isFinish
          ? "도착"
          : isSummit
          ? `정상 · ${selectedTrail.peak_name || shortName}`
          : isFocused
          ? `${badgeLabel} · ${shortName}`
          : badgeLabel;

      wrap.appendChild(pill);

      if (onSelectStepIndex) {
        wrap.addEventListener("click", (ev) => {
          ev.stopPropagation();
          onSelectStepIndex(idx);
        });
      }

      const mk = new maplibregl.Marker({ element: wrap, anchor: "center" })
        .setLngLat([st.lng, st.lat])
        .addTo(map);
      courseMarkersRef.current.push(mk);
    });

    if (focusedStepIndex == null) {
      fitCourseBounds(map, activeCourse, mode === "overview");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCourse, selectedTrail, mapReady, mode, focusedStepIndex]);

  // 4. Smoothly fly to a specific step when clicked in the Step-by-Step Course Guide
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || focusedStepIndex == null || !selectedTrail) return;
    const step = selectedTrail.course_steps[focusedStepIndex];
    if (!step) return;
    map.flyTo({
      center: [step.lng, step.lat],
      zoom: Math.max(map.getZoom(), 13.8),
      duration: 500,
    });
  }, [focusedStepIndex, selectedTrail, mapReady]);

  // 5. Sync live elevation scrub marker with floating km/elevation badge
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (!hoverCoursePoint) {
      hoverMarkerRef.current?.remove();
      hoverMarkerRef.current = null;
      return;
    }

    if (!hoverMarkerRef.current) {
      const el = document.createElement("div");
      el.style.cssText =
        "display:flex;flex-direction:column;align-items:center;pointer-events:none;transform:translateY(-8px);";
      el.innerHTML = `
        <div data-badge style="margin-bottom:4px;padding:2px 7px;border-radius:999px;background:#131517;color:#fff;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.28);"></div>
        <div style="width:14px;height:14px;border-radius:999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 0 0 5px rgba(37,99,235,0.28);"></div>
      `;
      hoverMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([hoverCoursePoint.lng, hoverCoursePoint.lat])
        .addTo(map);
    }

    const badge = hoverMarkerRef.current.getElement().querySelector("[data-badge]");
    if (badge) {
      badge.textContent = `${hoverCoursePoint.km.toFixed(1)}km · ${Math.round(
        hoverCoursePoint.ele
      )}m`;
    }
    hoverMarkerRef.current.setLngLat([hoverCoursePoint.lng, hoverCoursePoint.lat]);
  }, [hoverCoursePoint, mapReady]);

  const handleReset = () => {
    const map = mapRef.current;
    if (!map) return;
    if (activeCourse && (mode === "course" || selectedTrail)) {
      fitCourseBounds(map, activeCourse, true);
    } else {
      map.flyTo({ center: KOREA_CENTER, zoom: KOREA_ZOOM, duration: 500 });
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-[14px] border border-black/[0.08] bg-[#e9edf2] ${className}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-Left Compact Legend (zero collision with bottom-left attribution!) */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-2 rounded-[9px] bg-white/94 px-2.5 py-1.5 text-[10px] font-bold text-[#3c4149] shadow-xs ring-1 ring-black/[0.07] backdrop-blur-xs">
        {mode === "course" ? (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#10b981]" />
              완만
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
              오르막
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#dc2626]" />
              급경사
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
              하산
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#0d7a48]" />
              초급
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#d97706]" />
              중급
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#dc2626]" />
              상급
            </span>
          </>
        )}
      </div>

      {/* Top-Right Fullscreen Expand */}
      {onExpand && (
        <button
          type="button"
          onClick={onExpand}
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-[9px] bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#131517] shadow-sm ring-1 ring-black/[0.08] backdrop-blur-xs transition hover:bg-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>{mode === "course" ? "전체화면 GPX" : "크게 보기"}</span>
        </button>
      )}

      {/* Bottom-Right Zoom & Reset Controls */}
      <div className="absolute right-2.5 bottom-2.5 z-10 flex flex-col overflow-hidden rounded-[9px] bg-white/95 shadow-sm ring-1 ring-black/[0.08] backdrop-blur-xs">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn({ duration: 220 })}
          aria-label="확대"
          className="flex h-7 w-7 items-center justify-center border-b border-black/[0.06] text-[#131517] transition hover:bg-[#f2f4f7]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut({ duration: 220 })}
          aria-label="축소"
          className="flex h-7 w-7 items-center justify-center border-b border-black/[0.06] text-[#131517] transition hover:bg-[#f2f4f7]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleReset}
          aria-label="전체 코스 맞추기"
          title="전체 코스 맞추기"
          className="flex h-7 w-7 items-center justify-center text-[#131517] transition hover:bg-[#f2f4f7]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
