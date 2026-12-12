import React, { useEffect, useMemo, useRef } from "react";
import maplibregl from "maplibre-gl";
import { LocateFixed, Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import type { OutdoorLog } from "../../types/social";

interface FootprintMapProps {
  logs: OutdoorLog[];
  selectedLogId?: string | null;
  hoveredLogId?: string | null;
  onSelectLog: (log: OutdoorLog) => void;
  compact?: boolean;
  onExpandFullMap?: () => void;
  className?: string;
}

const KOREA_CENTER: [number, number] = [127.82, 36.38];

function getDotColor(log: OutdoorLog): string {
  if (log.entry_kind === "race") {
    return log.linked_race_category === "trail" || log.activity_type === "trail"
      ? "#0d7a48"
      : "#1d63dc";
  }
  if (log.entry_kind === "mountain" || log.linked_trail_id) return "#d97706";
  if (log.entry_kind === "session") return "#4f46e5";
  return "#131517";
}

function formatPinDate(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate.slice(5, 10);
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

function buildLogPinHtml(
  log: OutdoorLog,
  isSelected: boolean,
  isHovered: boolean
): string {
  const dotColor = getDotColor(log);
  const dateTag = formatPinDate(log.activity_date);
  const shortTitle = (log.linked_race_name || log.place_name || log.title)
    .replace(/^20\d{2}\s*/, "")
    .replace(/제\d+회\s*/, "")
    .replace(/\(.*?\)/g, "")
    .trim()
    .slice(0, 7);

  const sel = isSelected ? " is-selected" : "";
  const hov = isHovered ? " is-hovered" : "";

  return `<div class="rm-luma-pin${sel}${hov}">
    <span class="rm-luma-dot" style="background:${dotColor};"></span>
    <span style="opacity:0.65;">${dateTag}</span>
    <span>${shortTitle}</span>
  </div>`;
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
        // ignore unsupported paint prop on specific layer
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
  selectedLogId = null,
  hoveredLogId = null,
  onSelectLog,
  compact = false,
  onExpandFullMap,
  className = "h-full w-full",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, { marker: maplibregl.Marker; el: HTMLDivElement; log: OutdoorLog }>>(
    new Map()
  );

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

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/bright",
      center: KOREA_CENTER,
      zoom: compact ? 5.7 : 6.4,
      attributionControl: { compact: true },
    });
    map.on("style.load", () => applyAppleMapsLook(map));
    mapRef.current = map;

    return () => {
      markersRef.current.forEach(({ marker }) => marker.remove());
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, [compact]);

  // Render clean individual pins (no stacked/cluster boxes, identical look to Road Races MapCanvas)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();

    geoLogs.forEach((log) => {
      const isSelected = log.id === selectedLogId;
      const isHovered = log.id === hoveredLogId;
      const el = document.createElement("div");
      el.innerHTML = buildLogPinHtml(log, isSelected, isHovered);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectLog(log);
      });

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
          zoom: 11,
          duration: 450,
        });
      } else {
        map.fitBounds(bounds, { padding: compact ? 36 : 56, maxZoom: 11.5, duration: 450 });
      }
    }
  }, [geoLogs, compact, onSelectLog]);

  // Lightweight hover / selection pin state sync
  useEffect(() => {
    markersRef.current.forEach(({ el, log }, id) => {
      el.innerHTML = buildLogPinHtml(log, id === selectedLogId, id === hoveredLogId);
    });
  }, [selectedLogId, hoveredLogId]);

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 220 });
  };

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ center: KOREA_CENTER, zoom: compact ? 5.7 : 6.4, duration: 450 });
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
    <div className={`relative overflow-hidden bg-[#f6f4ef] ${className}`}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Compact Mode Top-Right Expand Button (Identical to MapCanvas) */}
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

      {/* Right Map Controls (Identical to MapCanvas) */}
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
              onClick={handleLocateMe}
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
