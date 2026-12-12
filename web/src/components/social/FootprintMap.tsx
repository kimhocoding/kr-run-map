import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { LocateFixed, Minus, Plus, RotateCcw, Route } from "lucide-react";
import type { OutdoorLog } from "../../types/social";

interface FootprintMapProps {
  logs: OutdoorLog[];
  focusedLogId?: string | null;
  hoveredLogId?: string | null;
  onSelectLog: (log: OutdoorLog) => void;
  onHoverLog?: (id: string | null) => void;
  className?: string;
}

const KOREA_CENTER: [number, number] = [127.82, 36.38];
const ARC_SOURCE_ID = "footprint-arcs-src";
const ARC_LAYER_ID = "footprint-arcs-layer";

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
      ? "#0d7a48"
      : "#1d63dc";
  }
  if (log.entry_kind === "mountain" || log.linked_trail_id) return "#d97706";
  if (log.entry_kind === "session") return "#4f46e5";
  return "#131517";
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

function buildPhotoPinHtml(log: OutdoorLog, isActive: boolean): string {
  const accent = getPinAccent(log);
  const place = escapeHtml(getShortPlace(log));
  const photo = log.photos?.[0] || "";
  const titleClean = escapeHtml((log.linked_race_name || log.title).slice(0, 18));
  const distTag = log.distance_km ? ` · ${log.distance_km}km` : "";

  const circleInner = photo
    ? `<img src="${escapeHtml(photo)}" alt="${place}" loading="lazy" />`
    : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:${accent};color:#ffffff;font-size:12px;font-weight:800;">${escapeHtml(
        (log.region || "★").slice(0, 2)
      )}</div>`;

  const tooltip = isActive
    ? `<div class="rm-photo-pin-tooltip">
        ${
          photo
            ? `<img class="rm-photo-pin-tooltip-thumb" src="${escapeHtml(photo)}" alt="" />`
            : `<span style="width:10px;height:10px;border-radius:9999px;background:${accent};margin-left:5px;flex-shrink:0;"></span>`
        }
        <span style="font-size:12px;font-weight:700;letter-spacing:-0.015em;">${titleClean}<span style="font-weight:600;color:#6b707a;">${escapeHtml(
          distTag
        )}</span></span>
      </div>`
    : "";

  return `<div class="rm-photo-pin-wrap${isActive ? " is-active" : ""}">
    ${tooltip}
    <div class="rm-photo-pin-circle">${circleInner}</div>
    <span class="rm-photo-pin-label">${place}</span>
  </div>`;
}

/** Build smooth quadratic Bezier dashed arcs connecting chronological footprints. */
function buildFootprintArcsGeoJson(geoLogs: OutdoorLog[]): GeoJSON.FeatureCollection {
  if (geoLogs.length < 2) {
    return { type: "FeatureCollection", features: [] };
  }

  // Chronological oldest -> newest
  const ordered = [...geoLogs].sort((a, b) => {
    const d = a.activity_date.localeCompare(b.activity_date);
    return d !== 0 ? d : a.created_at.localeCompare(b.created_at);
  });

  const features: GeoJSON.Feature[] = [];
  for (let i = 0; i < ordered.length - 1; i++) {
    const x1 = ordered[i].lng as number;
    const y1 = ordered[i].lat as number;
    const x2 = ordered[i + 1].lng as number;
    const y2 = ordered[i + 1].lat as number;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.01) continue; // skip identical spot

    // Subtle quadratic curve perpendicular to segment
    const bend = Math.min(0.45, dist * 0.22) * (i % 2 === 0 ? 1 : -1);
    const cx = (x1 + x2) / 2 - (dy / dist) * bend;
    const cy = (y1 + y2) / 2 + (dx / dist) * bend;

    const coords: [number, number][] = [];
    const steps = 24;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const inv = 1 - t;
      const lng = inv * inv * x1 + 2 * inv * t * cx + t * t * x2;
      const lat = inv * inv * y1 + 2 * inv * t * cy + t * t * y2;
      coords.push([lng, lat]);
    }

    features.push({
      type: "Feature",
      properties: {},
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
  onSelectLog,
  onHoverLog,
  className = "h-full w-full",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleLoadedRef = useRef(false);
  const markersRef = useRef<
    Map<string, { marker: maplibregl.Marker; el: HTMLDivElement; log: OutdoorLog }>
  >(new Map());
  const [showArcs, setShowArcs] = useState(true);

  const geoLogs = useMemo(
    () =>
      logs.filter(
        (l) =>
          typeof l.lat === "number" &&
          typeof l.lng === "number" &&
          !Number.isNaN(l.lat) &&
          !Number.isNaN(l.lng) &&
          Math.abs(l.lat) > 1
      ),
    [logs]
  );

  const arcsGeoJson = useMemo(() => buildFootprintArcsGeoJson(geoLogs), [geoLogs]);
  const activePinId = hoveredLogId || focusedLogId || null;

  // Initialize MapLibre
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/bright",
      center: KOREA_CENTER,
      zoom: 6.45,
      attributionControl: { compact: true },
    });

    map.on("style.load", () => {
      applyAppleMapsLook(map);
      styleLoadedRef.current = true;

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
            "line-color": "#6366f1",
            "line-width": 2,
            "line-opacity": 0.52,
            "line-dasharray": [3, 3],
          },
        });
      }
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
  }, []);

  // Update dashed footprint arcs
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const syncArcs = () => {
      const src = map.getSource(ARC_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData(showArcs ? arcsGeoJson : { type: "FeatureCollection", features: [] });
      }
    };

    if (styleLoadedRef.current) {
      syncArcs();
    } else {
      map.once("style.load", syncArcs);
    }
  }, [arcsGeoJson, showArcs]);

  // Render Polarsteps circular photo pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();

    geoLogs.forEach((log) => {
      const isActive = log.id === activePinId;
      const el = document.createElement("div");
      el.style.zIndex = isActive ? "30" : "5";
      el.innerHTML = buildPhotoPinHtml(log, isActive);

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectLog(log);
      });
      el.addEventListener("mouseenter", () => onHoverLog?.(log.id));
      el.addEventListener("mouseleave", () => onHoverLog?.(null));

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([log.lng as number, log.lat as number])
        .addTo(map);
      markersRef.current.set(log.id, { marker, el, log });
    });

    if (geoLogs.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      geoLogs.forEach((l) => bounds.extend([l.lng as number, l.lat as number]));
      if (geoLogs.length === 1) {
        map.easeTo({
          center: [geoLogs[0].lng as number, geoLogs[0].lat as number],
          zoom: 10.5,
          duration: 450,
        });
      } else {
        map.fitBounds(bounds, { padding: 72, maxZoom: 11.2, duration: 480 });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoLogs, onSelectLog, onHoverLog]);

  // Lightweight hover / focus pin state + smooth flyTo when focusedLogId changes
  useEffect(() => {
    markersRef.current.forEach(({ el, log }, id) => {
      const active = id === activePinId;
      el.style.zIndex = active ? "30" : "5";
      el.innerHTML = buildPhotoPinHtml(log, active);
    });
  }, [activePinId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedLogId) return;
    const found = geoLogs.find((l) => l.id === focusedLogId);
    if (!found) return;
    map.easeTo({
      center: [found.lng as number, found.lat as number],
      zoom: Math.max(map.getZoom(), 9.2),
      duration: 550,
    });
  }, [focusedLogId, geoLogs]);

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 220 });
  };

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    if (geoLogs.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      geoLogs.forEach((l) => bounds.extend([l.lng as number, l.lat as number]));
      map.fitBounds(bounds, { padding: 72, maxZoom: 11.2, duration: 480 });
    } else {
      map.easeTo({ center: KOREA_CENTER, zoom: 6.45, duration: 450 });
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

      {/* Bottom-Right Minimal Floating Controls (Matches Option 2) */}
      <div className="pointer-events-auto absolute right-4 bottom-7 z-50 flex flex-col gap-2">
        {geoLogs.length >= 2 && (
          <button
            type="button"
            onClick={() => setShowArcs((v) => !v)}
            title={showArcs ? "발자취 선 숨기기" : "발자취 선 보기"}
            aria-label="발자취 선 토글"
            className={`flex h-9 w-9 items-center justify-center rounded-[10px] border shadow-sm backdrop-blur-xs transition ${
              showArcs
                ? "border-[#4f46e5]/30 bg-white/95 text-[#4f46e5] hover:bg-white"
                : "border-black/10 bg-white/90 text-[#8a9099] hover:text-[#131517]"
            }`}
          >
            <Route className="h-4 w-4" />
          </button>
        )}

        <div className="flex flex-col overflow-hidden rounded-[10px] border border-black/10 bg-white/95 shadow-sm backdrop-blur-xs">
          <button
            type="button"
            onClick={handleLocateMe}
            title="내 위치"
            aria-label="내 위치"
            className="flex h-9 w-9 items-center justify-center text-[#131517] transition hover:bg-neutral-50"
          >
            <LocateFixed className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="전체 족적 보기"
            aria-label="전체 족적 보기"
            className="flex h-9 w-9 items-center justify-center border-t border-black/[0.06] text-[#131517] transition hover:bg-neutral-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-col overflow-hidden rounded-[10px] border border-black/10 bg-white/95 shadow-sm backdrop-blur-xs">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="확대"
            className="flex h-9 w-9 items-center justify-center text-[#131517] transition hover:bg-neutral-50"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="축소"
            className="flex h-9 w-9 items-center justify-center border-t border-black/[0.06] text-[#131517] transition hover:bg-neutral-50"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
