import React, { useEffect, useMemo, useRef } from "react";
import maplibregl from "maplibre-gl";
import { Compass, Minus, Plus } from "lucide-react";
import type { OutdoorLog } from "../../types/social";

interface FootprintMapProps {
  logs: OutdoorLog[];
  selectedLogId?: string | null;
  onSelectLog: (log: OutdoorLog) => void;
  className?: string;
}

const KOREA_CENTER: [number, number] = [127.78, 36.35];

function getPinColor(log: OutdoorLog): string {
  if (log.entry_kind === "race") {
    return log.linked_race_category === "trail" || log.activity_type === "trail"
      ? "#0d7a48"
      : "#1d63dc";
  }
  if (log.entry_kind === "mountain" || log.linked_trail_id) return "#d97706";
  if (log.entry_kind === "session") return "#4f46e5";
  return "#131517";
}

function getPinPrefix(log: OutdoorLog): string {
  if (log.entry_kind === "race") return "🏅";
  if (log.entry_kind === "mountain" || log.linked_trail_id) return "⛰️";
  if (log.entry_kind === "session") return "👥";
  return "●";
}

function applyAppleLook(map: maplibregl.Map): void {
  const setPaintSafe = (id: string, prop: string, val: unknown) => {
    if (map.getLayer(id)) {
      try {
        map.setPaintProperty(id, prop as never, val as never);
      } catch {
        // ignore
      }
    }
  };
  setPaintSafe("background", "background-color", "#f6f4ef");
  setPaintSafe("park", "fill-color", "#d5edc9");
  setPaintSafe("landcover-wood", "fill-color", "#c7e5b9");
  setPaintSafe("water", "fill-color", "#a6d5fa");
  setPaintSafe("waterway-river", "line-color", "#a6d5fa");
  for (const layer of map.getStyle().layers || []) {
    if (layer.type === "symbol" && layer.layout && "text-field" in layer.layout) {
      try {
        map.setLayoutProperty(layer.id, "text-field", [
          "coalesce",
          ["get", "name:ko"],
          ["get", "name"],
        ]);
      } catch {
        // ignore
      }
    }
  }
}

export const FootprintMap: React.FC<FootprintMapProps> = ({
  logs,
  selectedLogId,
  onSelectLog,
  className = "h-[380px] w-full",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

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
      zoom: 6.2,
      attributionControl: { compact: true },
    });
    map.on("style.load", () => applyAppleLook(map));
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    geoLogs.forEach((log) => {
      const color = getPinColor(log);
      const prefix = getPinPrefix(log);
      const isSelected = log.id === selectedLogId;
      const shortName = (log.linked_race_name || log.place_name || log.title).slice(0, 9);

      const el = document.createElement("button");
      el.type = "button";
      el.className = "rm-luma-pin" + (isSelected ? " is-selected" : "");
      el.style.borderColor = isSelected ? "#ffffff" : `${color}55`;
      el.innerHTML = `
        <span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:9999px;background:${color};color:#fff;font-size:9px;line-height:1;">${prefix}</span>
        <span>${shortName}</span>
        <span style="opacity:0.6;font-size:10px;">${log.activity_date.slice(2, 7).replace("-", ".")}</span>
      `;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectLog(log);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([log.lng as number, log.lat as number])
        .addTo(map);
      markersRef.current.push(marker);
    });

    if (geoLogs.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      geoLogs.forEach((l) => bounds.extend([l.lng as number, l.lat as number]));
      if (geoLogs.length === 1) {
        map.easeTo({ center: [geoLogs[0].lng as number, geoLogs[0].lat as number], zoom: 11, duration: 500 });
      } else {
        map.fitBounds(bounds, { padding: 54, maxZoom: 11.5, duration: 500 });
      }
    }
  }, [geoLogs, selectedLogId, onSelectLog]);

  return (
    <div className={`relative overflow-hidden rounded-[14px] border border-black/[0.08] bg-[#f6f4ef] ${className}`}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-Left Legend */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1.5 rounded-[10px] border border-black/[0.08] bg-white/92 px-2.5 py-1.5 text-[10.5px] font-bold text-[#3c4149] shadow-xs backdrop-blur-xs">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#1d63dc]" />
          로드 대회
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#0d7a48]" />
          트레일 대회
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#d97706]" />
          100대 명산
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#4f46e5]" />
          세션·일상
        </span>
      </div>

      {/* Bottom-Right Zoom Controls */}
      <div className="absolute right-2.5 bottom-7 z-10 flex flex-col overflow-hidden rounded-[10px] border border-black/[0.1] bg-white/95 shadow-sm">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="확대"
          className="flex h-7 w-7 items-center justify-center text-[#131517] hover:bg-[#f2f4f7]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="축소"
          className="flex h-7 w-7 items-center justify-center border-t border-black/[0.06] text-[#131517] hover:bg-[#f2f4f7]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.easeTo({ center: KOREA_CENTER, zoom: 6.2, duration: 500 })}
          aria-label="전국 보기"
          className="flex h-7 w-7 items-center justify-center border-t border-black/[0.06] text-[#131517] hover:bg-[#f2f4f7]"
        >
          <Compass className="h-3.5 w-3.5" />
        </button>
      </div>

      {geoLogs.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
          <div className="rounded-[12px] border border-black/[0.08] bg-white px-4 py-3 text-center shadow-sm">
            <p className="text-xs font-bold text-[#131517]">아직 지도에 찍힌 족적이 없습니다.</p>
            <p className="mt-0.5 text-[11px] text-[#7d828c]">
              과거 마라톤·트레일 대회나 100대 명산 기록을 남기면 핀이 쌓입니다.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
