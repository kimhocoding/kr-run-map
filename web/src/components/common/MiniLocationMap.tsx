import React, { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";

interface MiniLocationMapProps {
  lat: number;
  lng: number;
  zoom?: number;
  pinColor?: string;
  interactive?: boolean;
  onPickLatLng?: (lat: number, lng: number) => void;
  className?: string;
}

function applyMiniAppleLook(map: maplibregl.Map): void {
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
  setPaintSafe("landcover-grass", "fill-color", "#d8efd0");
  setPaintSafe("landcover-wood", "fill-color", "#c7e5b9");
  setPaintSafe("water", "fill-color", "#a6d5fa");
  setPaintSafe("waterway-river", "line-color", "#a6d5fa");
  setPaintSafe("highway-motorway", "line-color", "#ffd97d");
  setPaintSafe("highway-trunk", "line-color", "#ffe6a1");
  setPaintSafe("highway-primary", "line-color", "#ffedb8");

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
  }
}

export const MiniLocationMap: React.FC<MiniLocationMapProps> = ({
  lat,
  lng,
  zoom = 11.5,
  pinColor = "#4f46e5",
  interactive = true,
  onPickLatLng,
  className = "h-36 w-full",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onPickRef = useRef(onPickLatLng);
  onPickRef.current = onPickLatLng;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/bright",
      center: [lng, lat],
      zoom,
      interactive,
      attributionControl: false,
    });
    map.on("style.load", () => applyMiniAppleLook(map));

    const el = document.createElement("div");
    el.innerHTML = `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:24px;height:24px;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:${pinColor};opacity:0.26;"></span>
      <span style="width:12px;height:12px;border-radius:9999px;background:${pinColor};border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(19,21,23,0.35);"></span>
    </div>`;

    const marker = new maplibregl.Marker({ element: el, anchor: "center" })
      .setLngLat([lng, lat])
      .addTo(map);

    map.on("click", (e) => {
      if (!onPickRef.current) return;
      const nextLat = Number(e.lngLat.lat.toFixed(5));
      const nextLng = Number(e.lngLat.lng.toFixed(5));
      marker.setLngLat([nextLng, nextLat]);
      onPickRef.current(nextLat, nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    marker.setLngLat([lng, lat]);
    map.easeTo({ center: [lng, lat], duration: 380 });
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      className={`isolate z-0 overflow-hidden bg-[#f6f4ef] ${interactive && onPickLatLng ? "cursor-crosshair" : ""} ${className}`}
    />
  );
};
