import { ACTIVITY_META, COVER_THEMES } from "../types/community";
import { ENTRY_KIND_META, type OutdoorLog } from "../types/social";

export type ShareCardFormat = "square" | "story";

function loadImageCors(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

const THEME_GRADIENTS: Record<string, [string, string, string]> = {
  alpine: ["#4f6b88", "#27445d", "#111e29"],
  forest: ["#1b4332", "#2d6a4f", "#0c2219"],
  midnight: ["#1e293b", "#1e3a5f", "#0b1220"],
  sunrise: ["#b45309", "#9a3412", "#3b1306"],
  minimal: ["#1f2937", "#334155", "#0f172a"],
  obsidian: ["#27272a", "#18181b", "#09090b"],
};

/**
 * Renders a high-resolution Instagram Feed (1080x1080) or Story (1080x1920) PNG
 * directly in the browser using Canvas 2D ($0/month).
 */
export async function renderOutdoorShareCard(
  log: OutdoorLog,
  format: ShareCardFormat,
  photoIndex = 0
): Promise<string> {
  const width = 1080;
  const height = format === "story" ? 1920 : 1080;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas를 생성할 수 없습니다.");

  const photoUrl = log.photos[photoIndex] || log.photos[0] || null;
  const img = photoUrl ? await loadImageCors(photoUrl) : null;

  // 1. Background (Photo cover-fit or curated topographic gradient)
  if (img) {
    const scale = Math.max(width / img.width, height / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = (width - drawW) / 2;
    const dy = (height - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);

    // Cinematic legibility overlays
    const topGrad = ctx.createLinearGradient(0, 0, 0, height * 0.34);
    topGrad.addColorStop(0, "rgba(15, 18, 22, 0.72)");
    topGrad.addColorStop(1, "rgba(15, 18, 22, 0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, width, height * 0.34);

    const botGrad = ctx.createLinearGradient(0, height * 0.42, 0, height);
    botGrad.addColorStop(0, "rgba(15, 18, 22, 0)");
    botGrad.addColorStop(0.55, "rgba(15, 18, 22, 0.72)");
    botGrad.addColorStop(1, "rgba(15, 18, 22, 0.94)");
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, height * 0.42, width, height * 0.58);
  } else {
    const theme = COVER_THEMES.find((t) => t.id === log.cover_theme);
    const stops = THEME_GRADIENTS[theme?.id || "alpine"] || THEME_GRADIENTS.alpine;
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, stops[0]);
    bgGrad.addColorStop(0.55, stops[1]);
    bgGrad.addColorStop(1, stops[2]);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle topographic contour lines
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      const baseY = height * 0.32 + i * 74;
      ctx.moveTo(-40, baseY + 60);
      ctx.bezierCurveTo(
        width * 0.28,
        baseY - 90,
        width * 0.62,
        baseY + 80,
        width + 40,
        baseY - 40
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  const padX = 76;
  const topY = format === "story" ? 130 : 76;
  const fontFamily = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, sans-serif';

  // 2. Top Row: Brand Wordmark + Date Pill
  ctx.font = `800 34px ${fontFamily}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Back to Raw", padX, topY + 28);
  const brandW = ctx.measureText("Back to Raw").width;
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.fillText("✦", padX + brandW + 4, topY + 28);

  const dateText = log.activity_date.replaceAll("-", ".");
  ctx.font = `700 28px ${fontFamily}`;
  const dateW = ctx.measureText(dateText).width;
  drawRoundedRect(ctx, width - padX - dateW - 44, topY - 12, dateW + 44, 54, 27);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(dateText, width - padX - dateW - 22, topY + 25);

  // 3. Bottom Editorial Block
  const bottomMargin = format === "story" ? 140 : 76;
  const metricsY = height - bottomMargin - 132;

  // Kind & Activity Badge
  const actMeta = ACTIVITY_META[log.activity_type];
  const kindMeta = ENTRY_KIND_META[log.entry_kind];
  const tagText =
    log.entry_kind === "race" && log.linked_race_name
      ? `🏅 ${log.linked_race_name}`
      : `${kindMeta.label} · ${actMeta.label}`;

  ctx.font = `700 28px ${fontFamily}`;
  const tagMetricsW = Math.min(width - padX * 2, ctx.measureText(tagText).width + 42);
  const titleLines = wrapTextLines(ctx, log.title, width - padX * 2, 2);
  const titleLineH = 74;
  const titleBlockH = titleLines.length * titleLineH;
  const placeY = metricsY - 40;
  const titleStartY = placeY - 36 - (titleLines.length - 1) * titleLineH;
  const badgeY = titleStartY - 82;

  drawRoundedRect(ctx, padX, badgeY, tagMetricsW, 50, 25);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(tagText.slice(0, 34), padX + 21, badgeY + 35);

  // Title
  ctx.font = `800 58px ${fontFamily}`;
  ctx.fillStyle = "#ffffff";
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, padX, titleStartY + idx * titleLineH);
  });

  // Location & Author
  const locationStr = [log.region, log.city, log.place_name].filter(Boolean).join(" · ");
  const authorStr = log.user?.display_name ? `@${log.user.display_name}` : "Back to Raw 러너";
  ctx.font = `600 28px ${fontFamily}`;
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.fillText(
    locationStr ? `${locationStr}   |   ${authorStr}` : authorStr,
    padX,
    placeY + 8
  );

  // Metrics Glass Strip
  const metrics: { label: string; value: string }[] = [];
  if (log.distance_km && log.distance_km > 0) {
    metrics.push({ label: "DISTANCE", value: `${log.distance_km} km` });
  }
  if (log.finish_time_text) {
    metrics.push({ label: "RECORD", value: log.finish_time_text });
  } else if (log.pace_text) {
    metrics.push({ label: "PACE", value: log.pace_text });
  } else if (log.duration_min && log.duration_min > 0) {
    const h = Math.floor(log.duration_min / 60);
    const m = log.duration_min % 60;
    metrics.push({ label: "TIME", value: h > 0 ? `${h}h ${m}m` : `${m}m` });
  }
  if (log.elevation_gain_m && log.elevation_gain_m > 0) {
    metrics.push({ label: "ELEVATION", value: `D+${log.elevation_gain_m.toLocaleString()}m` });
  }
  if (metrics.length === 0) {
    metrics.push({ label: "ACTIVITY", value: actMeta.enLabel });
    metrics.push({ label: "REGION", value: log.region || "KOREA" });
  }

  const cardW = width - padX * 2;
  drawRoundedRect(ctx, padX, metricsY, cardW, 132, 24);
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const colW = cardW / metrics.length;
  metrics.forEach((m, idx) => {
    const cx = padX + idx * colW + 32;
    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(padX + idx * colW, metricsY + 26);
      ctx.lineTo(padX + idx * colW, metricsY + 106);
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.font = `700 20px ${fontFamily}`;
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillText(m.label, cx, metricsY + 46);
    ctx.font = `800 40px ${fontFamily}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(m.value.slice(0, 14), cx, metricsY + 98);
  });

  // Footer
  ctx.font = `600 22px ${fontFamily}`;
  ctx.fillStyle = "rgba(255,255,255,0.58)";
  ctx.fillText(
    "BACK TO RAW · MOVE TIME OUTSIDE",
    padX,
    height - Math.max(30, bottomMargin - 46)
  );

  // Keep titleBlockH referenced so TS doesn't complain
  void titleBlockH;

  return canvas.toDataURL("image/png");
}
