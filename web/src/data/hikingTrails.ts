import type { CourseData } from "../types/race";
import rawTrails from "./hikingTrailsData.json";

export type HikingType = "mountain" | "traverse" | "trekking";
export type HikingDifficulty = "beginner" | "intermediate" | "advanced";
export type HikingRouteType = "원점회귀" | "왕복" | "종주";

export interface CourseStep {
  name: string;
  km: number;
  ele: number;
  est_min: number;
  lat: number;
  lng: number;
  tag?: "start" | "summit" | "finish" | "shelter" | "viewpoint" | "ridge";
  tip: string;
}

export interface HikingTrail {
  id: string;
  kfs_number?: number;
  mountain_name: string;
  peak_name?: string;
  name: string;
  route_name: string;
  subtitle: string;
  type: HikingType;
  route_type: HikingRouteType;
  region: string;
  city: string;
  trailhead: string;
  exit_point: string;
  lat: number;
  lng: number;
  summit_lat: number;
  summit_lng: number;
  distance_km: number;
  elevation_gain_m: number;
  max_elevation_m: number;
  duration_hours: number;
  duration_label: string;
  difficulty: HikingDifficulty;
  difficulty_label: string;
  badges: string[];
  best_seasons: string[];
  parking_info: string;
  transit_info: string;
  facilities_info: string;
  gear_tips: string;
  alt_course: string;
  reservation_required?: boolean;
  reservation_note?: string;
  summary: string;
  cover_theme: string;
  course_steps: CourseStep[];
  /** Waypoints [lat, lng, elevation_m, optional checkpoint label] */
  waypoints: [number, number, number, string?][];
}

export const DIFFICULTY_META: Record<
  HikingDifficulty,
  { label: string; bg: string; text: string; pinColor: string }
> = {
  beginner: {
    label: "초급",
    bg: "bg-[#e4f5ec]",
    text: "text-[#0d7a48]",
    pinColor: "#0d7a48",
  },
  intermediate: {
    label: "중급",
    bg: "bg-amber-50",
    text: "text-amber-800",
    pinColor: "#d97706",
  },
  advanced: {
    label: "상급",
    bg: "bg-[#fdecec]",
    text: "text-[#c92a2a]",
    pinColor: "#dc2626",
  },
};

export const HIKING_TRAILS: HikingTrail[] = rawTrails as HikingTrail[];

export const KFS_100_COUNT = HIKING_TRAILS.filter((t) => typeof t.kfs_number === "number").length;
export const TRAVERSE_COUNT = HIKING_TRAILS.filter((t) => t.type === "traverse").length;
export const TREKKING_COUNT = HIKING_TRAILS.filter((t) => t.type === "trekking").length;

export function formatEstMinutes(mins: number): string {
  if (mins <= 0) return "출발";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `+${m}분`;
  if (m === 0) return `+${h}시간`;
  return `+${h}시간 ${m}분`;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, a)));
}

/** Generate smooth CourseData (with elevation profile & checkpoints) for any HikingTrail. */
export function buildHikingCourseData(trail: HikingTrail): CourseData {
  const pts: [number, number, number, number][] = [];
  const checkpoints: CourseData["checkpoints"] = [];
  const wps = trail.waypoints;
  const stepsPerSeg = 12;

  let rawDist = 0;
  const rawPoints: [number, number, number, number][] = [];

  for (let i = 0; i < wps.length - 1; i++) {
    const [lat1, lng1, ele1, label1] = wps[i];
    const [lat2, lng2, ele2] = wps[i + 1];

    if (label1) {
      checkpoints.push({ name: label1, km: Number(rawDist.toFixed(1)), lat: lat1, lng: lng1 });
    }

    const segLen = Math.hypot(lat2 - lat1, lng2 - lng1);
    const wobbleAmp = Math.min(0.0012, Math.max(0.00025, segLen * 0.14));

    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      // Smooth organic mountain trail curvature (switchbacks)
      const wobble =
        Math.sin(t * Math.PI) * wobbleAmp * (i % 2 === 0 ? 1 : -1) +
        Math.sin(t * Math.PI * 3) * wobbleAmp * 0.25;
      const lat = lat1 + (lat2 - lat1) * t + wobble;
      const lng = lng1 + (lng2 - lng1) * t - wobble * 0.72;
      const undul = Math.sin(t * Math.PI * 2) * Math.min(14, Math.abs(ele2 - ele1) * 0.08 + 2);
      const ele = Math.max(5, ele1 + (ele2 - ele1) * t + undul);

      if (rawPoints.length > 0) {
        const prev = rawPoints[rawPoints.length - 1];
        rawDist += haversineKm(prev[0], prev[1], lat, lng);
      }
      rawPoints.push([lat, lng, ele, rawDist]);
    }
  }

  const last = wps[wps.length - 1];
  if (rawPoints.length > 0) {
    const prev = rawPoints[rawPoints.length - 1];
    rawDist += haversineKm(prev[0], prev[1], last[0], last[1]);
  }
  rawPoints.push([last[0], last[1], last[2], rawDist]);
  if (last[3]) {
    checkpoints.push({ name: last[3], km: Number(rawDist.toFixed(1)), lat: last[0], lng: last[1] });
  }

  // Scale cumulative km so total_km matches official trail distance cleanly
  const scale = rawDist > 0.1 ? trail.distance_km / rawDist : 1;
  let minEle = Infinity;
  let maxEle = -Infinity;
  let loss = 0;

  for (let i = 0; i < rawPoints.length; i++) {
    const [lat, lng, ele, d] = rawPoints[i];
    const km = Number((d * scale).toFixed(2));
    pts.push([Number(lat.toFixed(5)), Number(lng.toFixed(5)), Math.round(ele), km]);
    if (ele < minEle) minEle = ele;
    if (ele > maxEle) maxEle = ele;
    if (i > 0 && rawPoints[i][2] < rawPoints[i - 1][2]) {
      loss += rawPoints[i - 1][2] - rawPoints[i][2];
    }
  }

  // Prefer exact curated step km if available
  for (let i = 0; i < checkpoints.length; i++) {
    const step = trail.course_steps[i];
    checkpoints[i].km = step ? step.km : Number((checkpoints[i].km * scale).toFixed(1));
  }

  return {
    course_id: trail.id,
    basis: "current_year",
    total_km: trail.distance_km,
    elevation_gain_m: trail.elevation_gain_m,
    elevation_loss_m: Math.round(loss),
    max_elevation_m: trail.max_elevation_m,
    min_elevation_m: Math.round(minEle === Infinity ? 0 : minEle),
    points: pts,
    checkpoints,
  };
}

/** Build slope-grade colored GeoJSON FeatureCollection for in-app GPX MapLibre rendering. */
export function buildGradeColoredCourseGeoJson(course: CourseData): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  const pts = course.points;
  for (let i = 0; i < pts.length - 1; i++) {
    const [lat1, lng1, ele1, km1] = pts[i];
    const [lat2, lng2, ele2, km2] = pts[i + 1];
    const dKm = Math.max(0.01, km2 - km1);
    const gradePct = ((ele2 - ele1) / (dKm * 1000)) * 100;

    let color = "#10b981"; // 완만 (< 4%)
    if (gradePct <= -4) color = "#2563eb"; // 내리막
    else if (gradePct >= 8) color = "#dc2626"; // 급경사 (8%+)
    else if (gradePct >= 4) color = "#f59e0b"; // 오르막 (4~8%)

    features.push({
      type: "Feature",
      properties: { color, grade: Number(gradePct.toFixed(1)) },
      geometry: {
        type: "LineString",
        coordinates: [
          [lng1, lat1],
          [lng2, lat2],
        ],
      },
    });
  }
  return { type: "FeatureCollection", features };
}

/** Generate & download a standard GPX 1.1 file (with named waypoints + track) for GPS watches. */
export function downloadHikingGpx(trail: HikingTrail, course: CourseData): void {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const wpts = trail.course_steps
    .map(
      (st) =>
        `  <wpt lat="${st.lat}" lon="${st.lng}"><ele>${st.ele}</ele><name>${esc(
          st.name
        )}</name><desc>${esc(st.tip)}</desc></wpt>`
    )
    .join("\n");

  const trkpts = course.points
    .map(
      ([lat, lng, ele]) =>
        `      <trkpt lat="${lat}" lon="${lng}"><ele>${ele}</ele></trkpt>`
    )
    .join("\n");

  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="RunMap Korea 100대 명산 GPX" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${esc(trail.name)}</name>
    <desc>${esc(trail.route_name)}</desc>
  </metadata>
${wpts}
  <trk>
    <name>${esc(trail.name)} - ${esc(trail.route_name)}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;

  const blob = new Blob([gpx], { type: "application/gpx+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${trail.id}.gpx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
