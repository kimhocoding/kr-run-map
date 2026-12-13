/**
 * Post-build static SEO generator for kr-run-map (Cloudflare Pages / GitHub Pages).
 *
 * Generates:
 * - dist/sitemap.xml (all race URLs + root)
 * - dist/robots.txt
 * - dist/race/<id>/index.html (OpenGraph + SEO meta tags redirecting seamlessly to /?race=<id>)
 */

import fs from "node:fs";
import path from "node:path";

const SITE_URL = (process.env.SITE_URL || "https://kr-run-map.pages.dev").replace(/\/$/, "");
const BASE_PATH = (process.env.VITE_BASE_PATH || "/").replace(/\/?$/, "/");
const DIST_DIR = path.resolve(process.cwd(), "dist");
const RACES_PATH = path.resolve(process.cwd(), "public/data/races.json");

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function main() {
  if (!fs.existsSync(DIST_DIR) || !fs.existsSync(RACES_PATH)) {
    console.warn("[seo] dist/ or races.json not found, skipping SEO generation.");
    return;
  }

  const races = JSON.parse(fs.readFileSync(RACES_PATH, "utf-8"));
  const today = new Date().toISOString().slice(0, 10);

  // 1. robots.txt
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
  fs.writeFileSync(path.join(DIST_DIR, "robots.txt"), robots, "utf-8");

  // 2. Per-race OpenGraph static landing pages
  const urls = [`  <url><loc>${SITE_URL}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>`];

  for (const r of races) {
    const safeId = encodeURIComponent(r.id);
    const raceDir = path.join(DIST_DIR, "race", r.id);
    fs.mkdirSync(raceDir, { recursive: true });

    const dists = (r.distances || []).map((d) => d.label).join(" · ");
    const title = `${r.name} 일정 · 접수일 · 코스 | Back to Raw`;
    const desc = `${r.event_date}${r.is_predicted ? " (예상)" : ""} · ${r.location.region} ${
      r.location.city
    } ${r.location.venue} · 종목: ${dists}${r.has_gpx ? " · GPX 고도표 제공" : ""}`;

    const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:url" content="${SITE_URL}/race/${safeId}/" />
  <link rel="canonical" href="${SITE_URL}/race/${safeId}/" />
  <meta http-equiv="refresh" content="0;url=${BASE_PATH}?race=${safeId}" />
  <script>window.location.replace("${BASE_PATH}?race=${safeId}");</script>
</head>
<body>
  <h1>${escapeHtml(r.name)}</h1>
  <p>${escapeHtml(desc)}</p>
  <a href="${BASE_PATH}?race=${safeId}">지도에서 대회 상세 보기</a>
</body>
</html>`;

    fs.writeFileSync(path.join(raceDir, "index.html"), html, "utf-8");
    urls.push(
      `  <url><loc>${SITE_URL}/race/${safeId}/</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>`
    );
  }

  // 3. sitemap.xml
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
    "\n"
  )}\n</urlset>\n`;
  fs.writeFileSync(path.join(DIST_DIR, "sitemap.xml"), sitemap, "utf-8");

  // 4. GitHub Pages SPA fallback (404.html)
  const indexHtmlPath = path.join(DIST_DIR, "index.html");
  if (fs.existsSync(indexHtmlPath)) {
    fs.copyFileSync(indexHtmlPath, path.join(DIST_DIR, "404.html"));
  }

  console.log(`[seo] Generated sitemap.xml, robots.txt, 404.html, and ${races.length} static race SEO pages.`);
}

main();
