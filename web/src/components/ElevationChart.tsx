import React, { useMemo, useRef, useState } from "react";
import { Mountain, TrendingUp } from "lucide-react";
import type { CourseData } from "../types/race";

interface ElevationChartProps {
  course: CourseData;
  isTrail: boolean;
  onHoverPoint: (coords: { lat: number; lng: number; ele: number; km: number } | null) => void;
}

function gradeColor(gradePct: number, isTrail: boolean): string {
  if (gradePct >= 8) return "#d93025";
  if (gradePct >= 4) return "#d97706";
  if (gradePct <= -6) return "#1d63dc";
  return isTrail ? "#0d7a48" : "#131517";
}

export const ElevationChart: React.FC<ElevationChartProps> = ({
  course,
  isTrail,
  onHoverPoint,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 460;
  const height = 156;
  const padL = 36;
  const padR = 12;
  const padT = 18;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const { minEle, maxEle, maxKm, areaD, segments, yTicks, xTicks } = useMemo(() => {
    const pts = course.points;
    if (!pts.length) {
      return {
        minEle: 0,
        maxEle: 100,
        maxKm: 10,
        areaD: "",
        segments: [] as { x1: number; y1: number; x2: number; y2: number; color: string }[],
        yTicks: [] as number[],
        xTicks: [] as number[],
      };
    }

    const eles = pts.map((p) => p[2]);
    const rawMin = Math.min(...eles);
    const rawMax = Math.max(...eles);
    const span = Math.max(40, rawMax - rawMin);
    const minE = Math.max(0, Math.floor((rawMin - span * 0.08) / 10) * 10);
    const maxE = Math.ceil((rawMax + span * 0.14) / 10) * 10;
    const totalKm = Math.max(0.1, pts[pts.length - 1][3]);

    const xOf = (km: number) => padL + (km / totalKm) * plotW;
    const yOf = (ele: number) =>
      padT + plotH - ((ele - minE) / Math.max(1, maxE - minE)) * plotH;

    const coords = pts.map((p) => `${xOf(p[3]).toFixed(1)},${yOf(p[2]).toFixed(1)}`);
    const line = `M ${coords.join(" L ")}`;
    const area = `${line} L ${xOf(totalKm).toFixed(1)},${(padT + plotH).toFixed(
      1
    )} L ${padL},${(padT + plotH).toFixed(1)} Z`;

    const segs: { x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const dKm = Math.max(0.01, cur[3] - prev[3]);
      const grade = ((cur[2] - prev[2]) / (dKm * 1000)) * 100;
      segs.push({
        x1: xOf(prev[3]),
        y1: yOf(prev[2]),
        x2: xOf(cur[3]),
        y2: yOf(cur[2]),
        color: gradeColor(grade, isTrail),
      });
    }

    const yt = [minE, Math.round((minE + maxE) / 2), maxE];
    const xt = [
      0,
      Number((totalKm * 0.25).toFixed(1)),
      Number((totalKm * 0.5).toFixed(1)),
      Number((totalKm * 0.75).toFixed(1)),
      Number(totalKm.toFixed(1)),
    ];

    return {
      minEle: minE,
      maxEle: maxE,
      maxKm: totalKm,
      areaD: area,
      segments: segs,
      yTicks: yt,
      xTicks: xt,
    };
  }, [course.points, isTrail, plotH, plotW]);

  const xOf = (km: number) => padL + (km / Math.max(0.1, maxKm)) * plotW;
  const yOf = (ele: number) =>
    padT + plotH - ((ele - minEle) / Math.max(1, maxEle - minEle)) * plotH;

  const handlePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || !course.points.length) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (relX - padL) / plotW));
    const targetKm = ratio * maxKm;

    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < course.points.length; i++) {
      const diff = Math.abs(course.points[i][3] - targetKm);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    setHoverIdx(bestIdx);
    const pt = course.points[bestIdx];
    onHoverPoint({ lat: pt[0], lng: pt[1], ele: pt[2], km: pt[3] });
  };

  const handleLeave = () => {
    setHoverIdx(null);
    onHoverPoint(null);
  };

  const hovered = hoverIdx !== null ? course.points[hoverIdx] : null;
  const hoveredGrade = useMemo(() => {
    if (hoverIdx === null || hoverIdx === 0) return null;
    const prev = course.points[hoverIdx - 1];
    const cur = course.points[hoverIdx];
    const dKm = cur[3] - prev[3];
    if (dKm <= 0.005) return 0;
    return ((cur[2] - prev[2]) / (dKm * 1000)) * 100;
  }, [course.points, hoverIdx]);

  const gradId = `luma-ele-grad-${course.course_id}`;

  return (
    <div className="rounded-[12px] border border-black/[0.07] bg-white p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#131517]">
          <Mountain className="h-3.5 w-3.5 text-[#0d7a48]" />
          <span>코스 고도 · 경사도</span>
          {course.basis === "prev_year" && (
            <span className="rounded-[6px] bg-[#f3f4f6] px-1.5 py-0.5 text-[10px] font-semibold text-[#5f6570]">
              전년도 코스 기준
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums text-[#6b707a]">
          <span className="inline-flex items-center gap-0.5 text-[#131517]">
            <TrendingUp className="h-3 w-3 text-[#0d7a48]" />
            D+ {course.elevation_gain_m.toLocaleString()}m
          </span>
          <span>최고 {course.max_elevation_m.toLocaleString()}m</span>
        </div>
      </div>

      <div className="relative select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="h-36 w-full cursor-crosshair touch-none"
          onMouseMove={(e) => handlePointer(e.clientX)}
          onMouseLeave={handleLeave}
          onTouchMove={(e) => {
            if (e.touches[0]) handlePointer(e.touches[0].clientX);
          }}
          onTouchEnd={handleLeave}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isTrail ? "#0d7a48" : "#1d63dc"} stopOpacity="0.18" />
              <stop offset="100%" stopColor={isTrail ? "#0d7a48" : "#1d63dc"} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((tick, i) => {
            const y = yOf(tick);
            return (
              <g key={i}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={y}
                  y2={y}
                  stroke="#eef0f3"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padL - 5}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#9aa0a8] text-[9px] font-medium tabular-nums"
                >
                  {tick}m
                </text>
              </g>
            );
          })}

          <path d={areaD} fill={`url(#${gradId})`} />

          {segments.map((seg, i) => (
            <line
              key={i}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke={seg.color}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          ))}

          {course.checkpoints.map((cp, idx) => {
            const cx = xOf(Math.min(maxKm, cp.km));
            return (
              <g key={idx}>
                <line
                  x1={cx}
                  x2={cx}
                  y1={padT}
                  y2={padT + plotH}
                  stroke="#7e9ab8"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <circle cx={cx} cy={padT + 3} r="2.5" fill="#131517" />
              </g>
            );
          })}

          {xTicks.map((km, i) => (
            <text
              key={i}
              x={xOf(km)}
              y={height - 5}
              textAnchor="middle"
              className="fill-[#9aa0a8] text-[9px] font-medium tabular-nums"
            >
              {km}k
            </text>
          ))}

          {hovered && (
            <g>
              <line
                x1={xOf(hovered[3])}
                x2={xOf(hovered[3])}
                y1={padT}
                y2={padT + plotH}
                stroke="#131517"
                strokeWidth="1.2"
                strokeDasharray="2 2"
              />
              <circle
                cx={xOf(hovered[3])}
                cy={yOf(hovered[2])}
                r="4.5"
                fill="#e11d48"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>

        {hovered ? (
          <div className="pointer-events-none absolute top-1 right-1 rounded-[7px] bg-[#131517] px-2.5 py-1 text-[10.5px] font-bold tabular-nums text-white shadow-sm">
            <span>{hovered[3].toFixed(1)} km</span>
            <span className="mx-1.5 text-neutral-500">·</span>
            <span className="text-emerald-300">{Math.round(hovered[2])}m</span>
            {hoveredGrade !== null && (
              <>
                <span className="mx-1.5 text-neutral-500">·</span>
                <span className={hoveredGrade >= 8 ? "text-rose-300" : hoveredGrade >= 4 ? "text-amber-300" : "text-sky-300"}>
                  {hoveredGrade > 0 ? "+" : ""}
                  {hoveredGrade.toFixed(1)}%
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="pointer-events-none absolute top-1 right-1 text-[10px] font-medium text-[#9aa0a8]">
            마우스·터치로 지도 위치 연동
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-2">
        <div className="flex items-center gap-2.5 text-[10px] font-semibold text-[#7d828c]">
          <span className="inline-flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${isTrail ? "bg-[#0d7a48]" : "bg-[#131517]"}`} />
            완만
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-600" />
            업힐 4~8%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#d93025]" />
            급경사 8%+
          </span>
        </div>

        {course.checkpoints.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {course.checkpoints.map((cp, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 rounded-[6px] bg-[#f3f4f6] px-1.5 py-0.5 text-[10px] font-semibold text-[#3c4149]"
              >
                <span>{cp.name}</span>
                <span className="tabular-nums text-[#7d828c]">{cp.km}k</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
