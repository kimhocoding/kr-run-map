import React from "react";
import { Mountain, Route } from "lucide-react";
import type { RaceEdition } from "../types/race";

interface RaceThumbProps {
  race: RaceEdition;
  size?: "sm" | "lg";
}

/** Deterministic curated Swiss-editorial poster palette per race */
const ROAD_THEMES = [
  { bg: "from-[#1c2434] to-[#324663]", accent: "#93c5fd", text: "#ffffff" },
  { bg: "from-[#27272a] to-[#3f3f46]", accent: "#fde68a", text: "#ffffff" },
  { bg: "from-[#1e293b] to-[#475569]", accent: "#a7f3d0", text: "#ffffff" },
  { bg: "from-[#edf2f7] to-[#dce5f0]", accent: "#1d63dc", text: "#131517" },
];

const TRAIL_THEMES = [
  { bg: "from-[#12352c] to-[#1f5747]", accent: "#a7f3d0", text: "#ffffff" },
  { bg: "from-[#1f2f2b] to-[#35524a]", accent: "#fde68a", text: "#ffffff" },
  { bg: "from-[#1b3039] to-[#2c5160]", accent: "#93c5fd", text: "#ffffff" },
  { bg: "from-[#eef4f1] to-[#d9e7e0]", accent: "#0d7a48", text: "#131517" },
];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const RaceThumb: React.FC<RaceThumbProps> = ({ race, size = "sm" }) => {
  const isTrail = race.category === "trail";
  const themes = isTrail ? TRAIL_THEMES : ROAD_THEMES;
  const theme = themes[hashStr(race.series_id || race.id) % themes.length];
  const topDist = race.distances[0];
  const maxGain = Math.max(0, ...race.distances.map((d) => d.elevation_gain_m ?? 0));

  const boxCls =
    size === "lg"
      ? "h-24 w-24 rounded-[14px] p-3"
      : "h-[104px] w-[104px] rounded-[10px] p-2.5 sm:h-[112px] sm:w-[112px]";

  return (
    <div
      className={`relative flex shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-br ${theme.bg} ${boxCls} select-none ${
        race.is_predicted
          ? "opacity-80 saturate-[0.65] ring-1 ring-dashed ring-black/25"
          : "ring-1 ring-black/[0.06]"
      }`}
      style={{ color: theme.text }}
    >
      {/* Subtle Geometric Topographic / Track Art */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.18]"
      >
        {isTrail ? (
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M-10 95 L28 48 L56 72 L86 30 L130 88" />
            <path d="M-10 110 L35 66 L62 86 L95 48 L130 102" />
            <circle cx="86" cy="30" r="2.5" fill="currentColor" />
          </g>
        ) : (
          <g fill="none" stroke="currentColor" strokeWidth="1.4">
            <circle cx="100" cy="24" r="36" />
            <circle cx="100" cy="24" r="52" />
            <circle cx="100" cy="24" r="68" />
          </g>
        )}
      </svg>

      {/* Top Row: Region + GPX badge (keep right corner clear for bookmark heart) */}
      <div className="relative z-10 flex items-center gap-1 pr-6">
        <span className="truncate text-[9.5px] font-bold uppercase tracking-wider opacity-80">
          {race.location.region}
        </span>
        {race.has_gpx ? (
          <span
            className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[8.5px] font-extrabold"
            style={{ backgroundColor: "rgba(255,255,255,0.18)", color: theme.text }}
          >
            <Route className="h-2.5 w-2.5" />
            GPX
          </span>
        ) : isTrail ? (
          <Mountain className="h-2.5 w-2.5 shrink-0 opacity-70" />
        ) : null}
      </div>

      {/* Center Hero Distance Typography */}
      <div className="relative z-10">
        <div className="text-[20px] font-black leading-none tracking-tight tabular-nums">
          {topDist ? topDist.label : "RUN"}
        </div>
        {maxGain >= 300 ? (
          <div
            className="mt-1 text-[10px] font-bold tabular-nums"
            style={{ color: theme.accent }}
          >
            D+ {maxGain.toLocaleString()}m
          </div>
        ) : (
          <div className="mt-1 truncate text-[10px] font-semibold opacity-75">
            {isTrail ? "TRAIL RUN" : "ROAD RACE"}
          </div>
        )}
      </div>

      {/* Bottom Date Footer */}
      <div className="relative z-10 flex items-center justify-between border-t border-current/15 pt-1 text-[9.5px] font-bold tabular-nums opacity-85">
        <span>{race.event_date.slice(0, 7).replace("-", ".")}</span>
        <span>{race.is_predicted ? "예상" : race.event_date.slice(8, 10) + "일"}</span>
      </div>
    </div>
  );
};
