import type { DistanceBucket, PeriodFilter, RaceEdition, RaceStatus } from "../types/race";

export interface StatusMeta {
  label: string;
  shortLabel: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  pinBg: string;
  pinText: string;
}

export const STATUS_META: Record<RaceStatus, StatusMeta> = {
  open: {
    label: "접수 중",
    shortLabel: "접수중",
    bgClass: "bg-emerald-50",
    textClass: "text-emerald-700",
    borderClass: "border-emerald-200",
    pinBg: "#059669",
    pinText: "#ffffff",
  },
  upcoming: {
    label: "접수 예정",
    shortLabel: "예정",
    bgClass: "bg-blue-50",
    textClass: "text-blue-700",
    borderClass: "border-blue-200",
    pinBg: "#2563eb",
    pinText: "#ffffff",
  },
  announced: {
    label: "접수일 미정",
    shortLabel: "일정확정",
    bgClass: "bg-violet-50",
    textClass: "text-violet-700",
    borderClass: "border-violet-200",
    pinBg: "#7c3aed",
    pinText: "#ffffff",
  },
  predicted: {
    label: "예상 일정",
    shortLabel: "예상",
    bgClass: "bg-slate-100",
    textClass: "text-slate-600",
    borderClass: "border-slate-300 border-dashed",
    pinBg: "#475569",
    pinText: "#f8fafc",
  },
  closed: {
    label: "접수 마감",
    shortLabel: "마감",
    bgClass: "bg-slate-100",
    textClass: "text-slate-500",
    borderClass: "border-slate-200",
    pinBg: "#94a3b8",
    pinText: "#ffffff",
  },
  finished: {
    label: "대회 종료",
    shortLabel: "종료",
    bgClass: "bg-zinc-100",
    textClass: "text-zinc-500",
    borderClass: "border-zinc-200",
    pinBg: "#a1a1aa",
    pinText: "#ffffff",
  },
  unconfirmed_expired: {
    label: "미확인",
    shortLabel: "미확인",
    bgClass: "bg-zinc-100",
    textClass: "text-zinc-400",
    borderClass: "border-zinc-200",
    pinBg: "#cbd5e1",
    pinText: "#475569",
  },
};

export function daysUntil(isoDate: string | null | undefined, now = new Date()): number | null {
  if (!isoDate) return null;
  const target = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00+09:00` : isoDate);
  if (Number.isNaN(target.getTime())) return null;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  return Math.round((startOfTarget - startOfToday) / 86_400_000);
}

/** Strict check: truly confirmed as currently open for registration (never predicted, closed, or early-sold-out). */
export function isStrictlyOpenNow(race: RaceEdition, now = new Date()): boolean {
  if (race.is_predicted) return false;
  if (race.force_closed) return false;
  if (race.reg_availability === "early_closed" || race.reg_availability === "period_closed") {
    return false;
  }
  if (race.status !== "open") return false;
  const evDiff = daysUntil(race.event_date, now);
  if (evDiff !== null && evDiff < 0) return false;
  if (race.reg_end) {
    const endDiff = daysUntil(race.reg_end, now);
    if (endDiff !== null && endDiff < 0) return false;
  }
  return Boolean(race.confirmed_open || race.reg_start);
}

/** True when a race's registration period may still be open on paper, but early sellout was confirmed. */
export function isEarlyClosed(race: RaceEdition): boolean {
  return !race.is_predicted && race.status === "closed" && race.reg_availability === "early_closed";
}

/** True when specific distances sold out early while other distances may remain open. */
export function isPartialClosed(race: RaceEdition): boolean {
  return isStrictlyOpenNow(race) && race.reg_availability === "partial_closed";
}

export function isClosingSoon(race: RaceEdition, now = new Date()): boolean {
  if (!isStrictlyOpenNow(race, now) || !race.reg_end) return false;
  const diff = daysUntil(race.reg_end, now);
  return diff !== null && diff >= 0 && diff <= 5;
}

export function formatDday(diff: number | null): string {
  if (diff === null) return "";
  if (diff === 0) return "D-DAY";
  if (diff > 0) return `D-${diff}`;
  return `D+${Math.abs(diff)}`;
}

export function formatDateKo(iso: string | null | undefined): string {
  if (!iso) return "미정";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00+09:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")} (${weekdays[d.getDay()]})`;
}

export function formatShortDate(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${Number(m)}/${Number(d)}`;
}

export function formatKrw(fee: number | null | undefined): string {
  if (!fee) return "미정";
  return `${fee.toLocaleString("ko-KR")}원`;
}

export const REGION_GROUPS: Record<string, { label: string; regions: string[] }> = {
  "group:capital": { label: "수도권 (서울·경기·인천)", regions: ["서울", "경기", "인천"] },
  "group:chungcheong": { label: "충청권 (대전·세종·충북·충남)", regions: ["대전", "세종", "충북", "충남"] },
  "group:honam": { label: "호남권 (광주·전북·전남)", regions: ["광주", "전북", "전남"] },
  "group:yeongnam": { label: "영남권 (부산·대구·울산·경북·경남)", regions: ["부산", "대구", "울산", "경북", "경남"] },
};

export const REGION_LABELS: Record<string, string> = {
  경기: "경기도",
  강원: "강원도",
  충북: "충청북도",
  충남: "충청남도",
  전북: "전북 (전라북도)",
  전남: "전라남도",
  경북: "경상북도",
  경남: "경상남도",
  제주: "제주도",
  서울: "서울특별시",
  인천: "인천광역시",
  대전: "대전광역시",
  세종: "세종특별자치시",
  광주: "광주광역시",
  대구: "대구광역시",
  울산: "울산광역시",
  부산: "부산광역시",
};

export function matchesRegion(race: RaceEdition, regionFilter: string): boolean {
  if (!regionFilter || regionFilter === "all") return true;
  if (regionFilter in REGION_GROUPS) {
    return REGION_GROUPS[regionFilter].regions.includes(race.location.region);
  }
  return race.location.region === regionFilter;
}

export function formatRegionFilterLabel(regionFilter: string): string {
  if (regionFilter in REGION_GROUPS) return REGION_GROUPS[regionFilter].label;
  return REGION_LABELS[regionFilter] ?? regionFilter;
}

export function matchesDistanceBucket(race: RaceEdition, bucket: DistanceBucket): boolean {
  if (bucket === "all") return true;
  return race.distances.some((d) => {
    switch (bucket) {
      case "5k":
        return d.km <= 7;
      case "10k":
        return d.km > 7 && d.km <= 15;
      case "half":
        return d.km > 15 && d.km <= 28;
      case "full":
        return d.km > 28 && d.km <= 45;
      case "ultra":
        return d.km > 45;
      default:
        return true;
    }
  });
}

export function matchesPeriod(race: RaceEdition, period: PeriodFilter, now = new Date()): boolean {
  if (period === "all") return true;
  const [y, m] = race.event_date.slice(0, 10).split("-").map(Number);
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;

  if (period === "this_month") return y === curY && m === curM;
  if (period === "next_month") {
    const nextM = curM === 12 ? 1 : curM + 1;
    const nextY = curM === 12 ? curY + 1 : curY;
    return y === nextY && m === nextM;
  }
  if (period === "spring") return m >= 3 && m <= 5;
  if (period === "summer") return m >= 6 && m <= 8;
  if (period === "autumn") return m >= 9 && m <= 11;
  if (period === "winter") return m === 12 || m <= 2;
  return true;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, a)));
}

/** Generate & trigger download of an .ics calendar file for either the race day or registration open day */
export function downloadRaceIcs(race: RaceEdition, mode: "event" | "registration"): void {
  const targetDate = mode === "registration" ? race.reg_start : race.event_date;
  if (!targetDate) return;

  const ymd = targetDate.slice(0, 10).replaceAll("-", "");
  const title =
    mode === "registration"
      ? `[접수 오픈] ${race.name}`
      : `[${race.category === "trail" ? "트레일" : "러닝"}] ${race.name}`;
  const desc = [
    `종목: ${race.distances.map((d) => d.label).join(", ")}`,
    `장소: ${race.location.region} ${race.location.city} ${race.location.venue}`,
    race.official_url ? `공식 페이지: ${race.official_url}` : "",
    "출처: Back to Raw (kr-run-map)",
  ]
    .filter(Boolean)
    .join("\\n");

  const dtStart =
    mode === "registration" && targetDate.includes("T")
      ? `DTSTART;TZID=Asia/Seoul:${ymd}T${targetDate.slice(11, 16).replace(":", "")}00`
      : `DTSTART;VALUE=DATE:${ymd}`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//kr-run-map//Korean Running Race Archive//KO",
    "BEGIN:VEVENT",
    `UID:${race.id}-${mode}@kr-run-map`,
    dtStart,
    `SUMMARY:${title}`,
    `LOCATION:${race.location.venue}`,
    `DESCRIPTION:${desc}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${race.id}-${mode}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function buildNaverDirectionsUrl(race: RaceEdition): string {
  const q = encodeURIComponent(`${race.location.region} ${race.location.city} ${race.location.venue}`);
  return `https://map.naver.com/p/search/${q}`;
}

export function getPinColor(race: RaceEdition): { bg: string; text: string } {
  if (race.status === "open" && isClosingSoon(race)) {
    return { bg: "#ea580c", text: "#ffffff" }; // 마감 임박 주황 강조
  }
  if (race.category === "trail" && race.status === "open") {
    return { bg: "#047857", text: "#ffffff" }; // 트레일 딥 에메랄드
  }
  const meta = STATUS_META[race.status];
  return { bg: meta.pinBg, text: meta.pinText };
}
