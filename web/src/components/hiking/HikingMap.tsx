import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import type { CourseData } from "../../types/race";
import { DIFFICULTY_META, type HikingTrail } from "../../data/hikingTrails";

interface HikingMapProps {
  trails: HikingTrail[];
  selectedTrail: HikingTrail | null;
  hoveredTrailId: string | null;
  activeCourse: CourseData | null;
  hoverCoursePoint: { lat: number; lng: number; ele: number; km: number } | null;
  onSelectTrail: (trail: HikingTrail) => void;
  compact?: boolean;
  onExpandFullMap?: () => void;
}

const KOREA_CENTER: [number, number] = [127.72, 36.38];

function applyAppleKoreanStyle(map: maplibregl.Map): void {
  const style = map.getStyle();
  if (!style?.layers) return;

  const paintOverrides: Record<string, [string, unknown][]> = {
    background: [["background-color", "#f4f3ef"]],
    water: [["fill-color", "#aad3f7"]],
    park: [["fill-color", "#d8eed4"]],
    landcover_wood: [["fill-color", "#d4ebd0"]],
    landuse_residential: [["fill-color", "#efeee9"]],
    building: [["fill-color", "#e6e4de"]],
  };

  for (const layer of style.layers) {
    const id = layer.id;
    for (const [key, props] of Object.entries(paintOverrides)) {
      if (id === key || id.startsWith(`${key}_`) || id.includes(key)) {
        for (const [prop, val] of props) {
          try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            map.setPaintProperty(id, prop as any, val);
          } catch {
            // ignore
          }
        }
      }
    }
    if (layer.type === "symbol" && layer.layout && "text-field" in layer.layout) {
      try {
        map.setLayoutProperty(id, "text-field", [
          "coalesce",
          ["get", "name:ko"],
          ["get", "name"],
          ["get", "name:en"],
        ]);
      } catch {
        // ignore
      }
    }
  }
}

export const HikingMap: React.FC<HikingMapProps> = ({
  trails,
  selectedTrail,
  hoveredTrailId,
  activeCourse,
  hoverCoursePoint,
  onSelectTrail,
  compact = false,
  onExpandFullMap,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const courseMarkersRef = useRef<maplibregl.Marker[]>([]);
  const hoverMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [ready, setReady] = useState(false);

  // 1. Initialize Apple-style Korean vector map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/bright",
      center: KOREA_CENTER,
      zoom: compact ? 5.8 : 6.5,
      minZoom: 5,
      maxZoom: 16,
      attributionControl: { compact: true },
      canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
    });
    mapRef.current = map;

    map.on("style.load", () => {
      applyAppleKoreanStyle(map);

      if (!map.getSource("hiking-course")) {
        map.addSource("hiking-course", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "hiking-course-halo",
          type: "line",
          source: "hiking-course",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.92 },
        });
        map.addLayer({
          id: "hiking-course-line",
          type: "line",
          source: "hiking-course",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-color": "#0d7a48", "line-width": 4, "line-opacity": 0.95 },
        });
      }
      setReady(true);
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      courseMarkersRef.current.forEach((m) => m.remove());
      hoverMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, [compact]);

  // 2. Render Trail Pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const trail of trails) {
      const diff = DIFFICULTY_META[trail.difficulty];
      const active = selectedTrail?.id === trail.id || hoveredTrailId === trail.id;
      const shortName = trail.name.split("(")[0].trim();

      const el = document.createElement("button");
      el.type = "button";
      el.className = "cursor-pointer select-none transition-transform duration-150";
      el.style.zIndex = active ? "40" : "10";
      el.innerHTML = `
        <span style="
          display:inline-flex;align-items:center;gap:5px;
          padding:3.5px 8px;border-radius:9999px;
          background:${active ? "#131517" : "#ffffff"};
          color:${active ? "#ffffff" : "#131517"};
          border:1px solid ${active ? "#131517" : "rgba(19,21,23,0.14)"};
          box-shadow:0 2px 8px rgba(19,21,23,0.13);
          font-size:11px;font-weight:700;white-space:nowrap;
          transform:${active ? "scale(1.08)" : "scale(1)"};
        ">
          <span style="width:7px;height:7px;border-radius:9999px;background:${diff.pinColor};flex-shrink:0;"></span>
          <span>${shortName.slice(0, 9)}${shortName.length > 9 ? "…" : ""}</span>
        </span>
      `;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectTrail(trail);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([trail.lng, trail.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [trails, selectedTrail?.id, hoveredTrailId, ready, onSelectTrail]);

  // 3. Render Active GPX Course Line & Waypoint Markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    courseMarkersRef.current.forEach((m) => m.remove());
    courseMarkersRef.current = [];
    const src = map.getSource("hiking-course") as maplibregl.GeoJSONSource | undefined;

    if (!selectedTrail || !activeCourse || activeCourse.points.length < 2) {
      src?.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    const coords: [number, number][] = activeCourse.points.map((p) => [p[1], p[0]]);
    src?.setData({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: coords },
        },
      ],
    });

    // Checkpoint markers (Start + Summit/Waypoints)
    for (let i = 0; i < activeCourse.checkpoints.length; i++) {
      const cp = activeCourse.checkpoints[i];
      const isStart = i === 0;
      const isSummit = cp.name.includes("정상") || cp.name.includes("천제단");
      const el = document.createElement("div");
      el.innerHTML = `
        <span style="
          display:inline-flex;align-items:center;gap:3px;
          padding:2px 6px;border-radius:9999px;
          background:${isStart ? "#131517" : isSummit ? "#0d7a48" : "#ffffff"};
          color:${isStart || isSummit ? "#ffffff" : "#131517"};
          border:1.5px solid #ffffff;
          box-shadow:0 2px 6px rgba(0,0,0,0.22);
          font-size:10px;font-weight:800;white-space:nowrap;
        ">${isStart ? "S " : isSummit ? "▲ " : ""}${cp.name}</span>
      `;
      const m = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([cp.lng, cp.lat])
        .addTo(map);
      courseMarkersRef.current.push(m);
    }

    // Fit bounds cleanly around active hiking course
    const bounds = coords.reduce(
      (b, c) => b.extend(c),
      new maplibregl.LngLatBounds(coords[0], coords[0])
    );
    map.fitBounds(bounds, { padding: compact ? 36 : 70, maxZoom: 13.5, duration: 550 });
  }, [selectedTrail, activeCourse, ready, compact]);

  // 4. Live Elevation Chart Scrub Pointer on Map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    if (!hoverCoursePoint) {
      hoverMarkerRef.current?.remove();
      hoverMarkerRef.current = null;
      return;
    }

    if (!hoverMarkerRef.current) {
      const el = document.createElement("div");
      el.innerHTML = `<div style="width:14px;height:14px;border-radius:9999px;background:#d97706;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`;
      hoverMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([hoverCoursePoint.lng, hoverCoursePoint.lat])
        .addTo(map);
    } else {
      hoverMarkerRef.current.setLngLat([hoverCoursePoint.lng, hoverCoursePoint.lat]);
    }
  }, [hoverCoursePoint, ready]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#eef2f6]">
      <div ref={containerRef} className="h-full w-full" />

      {compact && onExpandFullMap && (
        <button
          type="button"
          onClick={onExpandFullMap}
          className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-[9px] border border-black/10 bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#131517] shadow-xs backdrop-blur-xs transition hover:bg-white"
        >
          <Maximize2 className="h-3 w-3" />
          <span>크게 보기</span>
        </button>
      )}

      {/* Zoom & Reset Controls */}
      <div className="pointer-events-auto absolute right-2.5 bottom-7 z-20 flex flex-col gap-1">
        <div className="flex flex-col overflow-hidden rounded-[9px] border border-black/10 bg-white/95 shadow-xs">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn({ duration: 200 })}
            aria-label="확대"
            className="flex h-7 w-7 items-center justify-center text-[#131517] hover:bg-neutral-50"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut({ duration: 200 })}
            aria-label="축소"
            className="flex h-7 w-7 items-center justify-center border-t border-black/[0.06] text-[#131517] hover:bg-neutral-50"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              mapRef.current?.flyTo({
                center: KOREA_CENTER,
                zoom: compact ? 5.8 : 6.5,
                duration: 450,
              })
            }
            aria-label="전국 보기"
            className="flex h-7 w-7 items-center justify-center border-t border-black/[0.06] text-[#131517] hover:bg-neutral-50"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
