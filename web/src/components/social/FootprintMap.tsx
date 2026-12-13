import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { LocateFixed, Minus, Plus, RotateCcw } from "lucide-react";
import type { OutdoorLog } from "../../types/social";

interface FootprintMapProps {
  logs: OutdoorLog[];
  focusedLogId?: string | null;
  hoveredLogId?: string | null;
  showArcs?: boolean;
  rightInsetPx?: number;
  onSelectLog: (log: OutdoorLog) => void;
  onHoverLog?: (id: string | null) => void;
  onBackgroundClick?: () => void;
  className?: string;
}

const KOREA_CENTER: [number, number] = [127.82, 36.38];
const ARC_SOURCE_ID = "footprint-arcs-src";
const ARC_LAYER_ID = "footprint-arcs-layer";
const PROGRESS_SOURCE_ID = "footprint-progress-src";
const PROGRESS_LAYER_ID = "footprint-progress-layer";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getPinAccent(log: OutdoorLog): string {
  if (log.entry_kind === "race") {
    return log.linked_race_category === "trail" || log.activity_type === "trail"
      ? "#21382e"
      : "#2d4239";
  }
  if (log.entry_kind === "mountain" || log.linked_trail_id) return "#7c5225";
  if (log.entry_kind === "session") return "#364b52";
  return "#2d4239";
}

function getShortPlace(log: OutdoorLog): string {
  const raw = log.place_name || log.city || log.region || log.title;
  return raw
    .replace(/^20\d{2}\s*/, "")
    .replace(/제\d+회\s*/, "")
    .replace(/\(.*?\)/g, "")
    .trim()
    .slice(0, 7);
}

function buildSquarePhotoPinHtml(
  log: OutdoorLog,
  isActive: boolean,
  orderNum: number | null
): string {
  const accent = getPinAccent(log);
  const place = escapeHtml(getShortPlace(log));
  const photo = log.photos?.[0] || "";
  const photoCount = log.photos?.length || 0;

  const mediaInner = photo
    ? `<img src="${escapeHtml(photo)}" alt="${place}" loading="lazy" />`
    : `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:${accent};color:#ffffff;font-size:11px;font-weight:800;line-height:1.1;padding:4px;text-align:center;">
        <span>${escapeHtml((log.region || "★").slice(0, 2))}</span>
        ${
          log.distance_km
            ? `<span style="font-size:9px;opacity:0.85;margin-top:2px;">${log.distance_km}K</span>`
            : ""
        }
      </div>`;

  const countBadge =
    photoCount > 1 ? `<span class="rm-photo-pin-count">${photoCount}</span>` : "";

  const orderBadge =
    orderNum !== null ? `<span class="rm-photo-pin-order">${orderNum}</span>` : "";

  return `<div class="rm-photo-pin-wrap${isActive ? " is-active" : ""}">
    <div class="rm-photo-pin-frame">
      ${orderBadge}
      ${countBadge}
      <div class="rm-photo-pin-media">${mediaInner}</div>
    </div>
    <div class="rm-photo-pin-tail"></div>
    <span class="rm-photo-pin-label">${place}</span>
  </div>`;
}

/** Build smooth quadratic Bezier curve segments between ordered coordinates. */
function buildArcFeatures(ordered: OutdoorLog[], maxSegmentCount?: number): GeoJSON.FeatureCollection {
  if (ordered.length < 2) {
    return { type: "FeatureCollection", features: [] };
  }

  const limit =
    typeof maxSegmentCount === "number"
      ? Math.min(ordered.length - 1, Math.max(0, maxSegmentCount))
      : ordered.length - 1;

  const features: GeoJSON.Feature[] = [];
  for (let i = 0; i < limit; i++) {
    const x1 = ordered[i].lng as number;
    const y1 = ordered[i].lat as number;
    const x2 = ordered[i + 1].lng as number;
    const y2 = ordered[i + 1].lat as number;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.005) continue;

    const bend = Math.min(0.45, dist * 0.22) * (i % 2 === 0 ? 1 : -1);
    const cx = (x1 + x2) / 2 - (dy / dist) * bend;
    const cy = (y1 + y2) / 2 + (dx / dist) * bend;

    const coords: [number, number][] = [];
    const steps = 28;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const inv = 1 - t;
      const lng = inv * inv * x1 + 2 * inv * t * cx + t * t * x2;
      const lat = inv * inv * y1 + 2 * inv * t * cy + t * t * y2;
      coords.push([lng, lat]);
    }

    features.push({
      type: "Feature",
      properties: { step: i + 1 },
      geometry: {
        type: "LineString",
        coordinates: coords,
      },
    });
  }

  return { type: "FeatureCollection", features };
}

/**
 * Exact Apple Maps ( 지도) pastel vector restyle identical to Road Races MapCanvas.
 */
function applyAppleMapsLook(map: maplibregl.Map): void {
  const setPaintSafe = (id: string, prop: string, val: unknown) => {
    if (map.getLayer(id)) {
      try {
        map.setPaintProperty(id, prop as never, val as never);
      } catch {
        // ignore unsupported paint prop
      }
    }
  };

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

  const style = map.getStyle();
  for (const layer of style.layers || []) {
    if (layer.type !== "symbol") continue;
    const lid = layer.id;
    if (lid.includes("shield")) continue;

    const existingField = (layer.layout as Record<string, unknown> | undefined)?.["text-field"];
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
}

export const FootprintMap: React.FC<FootprintMapProps> = ({
  logs,
  focusedLogId = null,
  hoveredLogId = null,
  showArcs = true,
  rightInsetPx = 0,
  onSelectLog,
  onHoverLog,
  onBackgroundClick,
  className = "h-full w-full",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleLoadedRef = useRef(false);
  const markersRef = useRef<
    Map<string, { marker: maplibregl.Marker; el: HTMLDivElement; log: OutdoorLog; orderNum: number }>
  >(new Map());
  const [mapReady, setMapReady] = useState(false);

  // Chronological oldest -> newest geo-logs
  const orderedGeoLogs = useMemo(() => {
    return logs
      .filter(
        (l) =>
          typeof l.lat === "number" &&
          typeof l.lng === "number" &&
          !Number.isNaN(l.lat) &&
          !Number.isNaN(l.lng) &&
          Math.abs(l.lat) > 1
      )
      .sort((a, b) => {
        const d = a.activity_date.localeCompare(b.activity_date);
        return d !== 0 ? d : a.created_at.localeCompare(b.created_at);
      });
  }, [logs]);

  const activePinId = hoveredLogId || focusedLogId || null;

  const focusedChronoIdx = useMemo(() => {
    if (!focusedLogId) return -1;
    return orderedGeoLogs.findIndex((l) => l.id === focusedLogId);
  }, [orderedGeoLogs, focusedLogId]);

  const fullArcsGeoJson = useMemo(() => buildArcFeatures(orderedGeoLogs), [orderedGeoLogs]);

  const progressArcsGeoJson = useMemo(() => {
    if (focusedChronoIdx <= 0) {
      return { type: "FeatureCollection", features: [] } as GeoJSON.FeatureCollection;
    }
    return buildArcFeatures(orderedGeoLogs, focusedChronoIdx);
  }, [orderedGeoLogs, focusedChronoIdx]);

  // Initialize MapLibre
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/bright",
      center: KOREA_CENTER,
      zoom: 6.55,
      attributionControl: { compact: true },
    });

    map.on("click", () => {
      onBackgroundClick?.();
    });

    map.on("style.load", () => {
      applyAppleMapsLook(map);
      styleLoadedRef.current = true;

      // 1. Full chronological dashed journey trail (Deep Moss)
      if (!map.getSource(ARC_SOURCE_ID)) {
        map.addSource(ARC_SOURCE_ID, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
      }
      if (!map.getLayer(ARC_LAYER_ID)) {
        map.addLayer({
          id: ARC_LAYER_ID,
          type: "line",
          source: ARC_SOURCE_ID,
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "#2d4239",
            "line-width": 2.2,
            "line-opacity": 0.44,
            "line-dasharray": [3, 3],
          },
        });
      }

      // 2. Active chronological traced path up to current step (Warm Terracotta)
      if (!map.getSource(PROGRESS_SOURCE_ID)) {
        map.addSource(PROGRESS_SOURCE_ID, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
      }
      if (!map.getLayer(PROGRESS_LAYER_ID)) {
        map.addLayer({
          id: PROGRESS_LAYER_ID,
          type: "line",
          source: PROGRESS_SOURCE_ID,
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "#c85a32",
            "line-width": 3.2,
            "line-opacity": 0.88,
          },
        });
      }

      setMapReady(true);
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current.clear();
      styleLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync chronological full & progress arcs
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;

    const fullSrc = map.getSource(ARC_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (fullSrc) {
      fullSrc.setData(showArcs ? fullArcsGeoJson : { type: "FeatureCollection", features: [] });
    }

    const progSrc = map.getSource(PROGRESS_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (progSrc) {
      progSrc.setData(showArcs ? progressArcsGeoJson : { type: "FeatureCollection", features: [] });
    }
  }, [fullArcsGeoJson, progressArcsGeoJson, showArcs, mapReady]);

  // Render Apple Photos-style rounded-square photo pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();

    orderedGeoLogs.forEach((log, idx) => {
      const orderNum = idx + 1;
      const isActive = log.id === activePinId;
      const el = document.createElement("div");
      el.style.zIndex = isActive ? "30" : "5";
      el.innerHTML = buildSquarePhotoPinHtml(
        log,
        isActive,
        showArcs && orderedGeoLogs.length >= 2 ? orderNum : null
      );

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectLog(log);
      });
      el.addEventListener("mouseenter", () => onHoverLog?.(log.id));
      el.addEventListener("mouseleave", () => onHoverLog?.(null));

      const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([log.lng as number, log.lat as number])
        .addTo(map);
      markersRef.current.set(log.id, { marker, el, log, orderNum });
    });

    if (orderedGeoLogs.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      orderedGeoLogs.forEach((l) => bounds.extend([l.lng as number, l.lat as number]));
      const padding = {
        top: 100,
        bottom: 110,
        left: 72,
        right: Math.max(72, rightInsetPx + 40),
      };
      if (orderedGeoLogs.length === 1) {
        map.easeTo({
          center: [orderedGeoLogs[0].lng as number, orderedGeoLogs[0].lat as number],
          zoom: 10.5,
          padding,
          duration: 450,
        });
      } else {
        map.fitBounds(bounds, { padding, maxZoom: 11.2, duration: 480 });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedGeoLogs, onSelectLog, onHoverLog]);

  // Update active pin highlight & order badge visibility without remounting markers
  useEffect(() => {
    const showOrder = showArcs && orderedGeoLogs.length >= 2;
    markersRef.current.forEach(({ el, log, orderNum }, id) => {
      const active = id === activePinId;
      el.style.zIndex = active ? "30" : "5";
      el.innerHTML = buildSquarePhotoPinHtml(log, active, showOrder ? orderNum : null);
    });
  }, [activePinId, showArcs, orderedGeoLogs.length]);

  // Smoothly fly to focused memory when stepping through timeline or clicking pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedLogId) return;
    const found = orderedGeoLogs.find((l) => l.id === focusedLogId);
    if (!found) return;
    map.easeTo({
      center: [found.lng as number, found.lat as number],
      zoom: Math.max(map.getZoom(), 9.0),
      padding: {
        top: 96,
        bottom: 104,
        left: 48,
        right: rightInsetPx > 0 ? rightInsetPx + 24 : 48,
      },
      duration: 580,
    });
  }, [focusedLogId, orderedGeoLogs, rightInsetPx]);

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 220 });
  };

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    const padding = {
      top: 100,
      bottom: 110,
      left: 72,
      right: Math.max(72, rightInsetPx + 40),
    };
    if (orderedGeoLogs.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      orderedGeoLogs.forEach((l) => bounds.extend([l.lng as number, l.lat as number]));
      map.fitBounds(bounds, { padding, maxZoom: 11.2, duration: 480 });
    } else {
      map.easeTo({ center: KOREA_CENTER, zoom: 6.55, padding, duration: 450 });
    }
  };

  const handleLocateMe = () => {
    const map = mapRef.current;
    if (!map || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        map.easeTo({
          center: [pos.coords.longitude, pos.coords.latitude],
          zoom: 12,
          duration: 500,
        });
      },
      () => {
        // ignore
      },
      { timeout: 5000 }
    );
  };

  return (
    <div className={`relative isolate z-0 overflow-hidden bg-[#f6f4ef] ${className}`}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Bottom-Left Minimal Floating Map Controls (Option 1 Exact Position) */}
      <div className="pointer-events-auto absolute bottom-6 left-4 z-40 flex flex-col gap-2">
        <div className="flex flex-col overflow-hidden rounded-[12px] border border-[#171816]/[0.1] bg-[#fdfcfa]/95 shadow-[0_6px_20px_rgba(23,24,22,0.12)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="확대"
            className="flex h-9 w-9 items-center justify-center text-[#171816] transition hover:bg-[#eceae3]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="축소"
            className="flex h-9 w-9 items-center justify-center border-t border-[#171816]/[0.07] text-[#171816] transition hover:bg-[#eceae3]"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col overflow-hidden rounded-[12px] border border-[#171816]/[0.1] bg-[#fdfcfa]/95 shadow-[0_6px_20px_rgba(23,24,22,0.12)] backdrop-blur-md">
          <button
            type="button"
            onClick={handleLocateMe}
            title="내 위치"
            aria-label="내 위치"
            className="flex h-9 w-9 items-center justify-center text-[#171816] transition hover:bg-[#eceae3]"
          >
            <LocateFixed className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="전체 발자취 보기"
            aria-label="전체 발자취 보기"
            className="flex h-9 w-9 items-center justify-center border-t border-[#171816]/[0.07] text-[#171816] transition hover:bg-[#eceae3]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
