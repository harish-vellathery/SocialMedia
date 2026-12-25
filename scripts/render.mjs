// Renders posts/<folder>/post.json into 1080x1350 JPEG slides (Instagram 4:5 portrait).
// Usage: npm run render -- posts/<topic>_<YYYY-MM-DD>
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const W = 1080;
const H = 1350;

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: npm run render -- posts/<topic>_<YYYY-MM-DD>");
  process.exit(1);
}
const postDir = path.resolve(ROOT, dir);
const post = JSON.parse(fs.readFileSync(path.join(postDir, "post.json"), "utf8"));
const brand = JSON.parse(fs.readFileSync(path.join(ROOT, "brand.json"), "utf8"));

if (!Array.isArray(post.slides) || post.slides.length < 2 || post.slides.length > 10) {
  console.error(`post.json must have 2-10 slides (has ${post.slides?.length ?? 0}).`);
  process.exit(1);
}

const esc = (s = "") =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// Allow **bold** -> accent highlight inside text.
const fmt = (s = "") => esc(s).replace(/\*\*(.+?)\*\*/g, '<span class="hl">$1</span>');

function slideBody(s, i, n) {
  const num = String(i + 1).padStart(2, "0");
  switch (s.type) {
    case "cover":
      return `
        <div class="kicker">${esc(s.kicker || post.topic)}</div>
        <h1 class="cover-title">${fmt(s.heading)}</h1>
        ${s.body ? `<p class="cover-sub">${fmt(s.body)}</p>` : ""}
        <div class="swipe">Swipe <span>&rarr;</span></div>`;
    case "stat":
      return `
        <div class="num">${num}</div>
        <div class="stat">${esc(s.stat)}</div>
        <h2>${fmt(s.heading)}</h2>
        ${s.body ? `<p>${fmt(s.body)}</p>` : ""}`;
    case "quote":
      return `
        <div class="quote-mark">&ldquo;</div>
        <blockquote>${fmt(s.heading)}</blockquote>
        ${s.body ? `<p class="attrib">&mdash; ${esc(s.body)}</p>` : ""}`;
    case "cta":
      return `
        <h1 class="cta-title">${fmt(s.heading)}</h1>
        ${s.body ? `<p class="cta-sub">${fmt(s.body)}</p>` : ""}
        <div class="cta-row">
          <span class="pill">Save</span><span class="pill">Share</span><span class="pill solid">Follow ${esc(brand.handle)}</span>
        </div>`;
    default: // content
      return `
        <div class="num">${num}</div>
        <h2>${fmt(s.heading)}</h2>
        ${s.body ? `<p>${fmt(s.body)}</p>` : ""}
        ${Array.isArray(s.bullets) && s.bullets.length
          ? `<ul>${s.bullets.map((b) => `<li>${fmt(b)}</li>`).join("")}</ul>`
          : ""}`;
  }
}

function html(s, i, n) {
  const c = brand.colors;
  const f = brand.fonts;
  const fontsUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f.heading)}:wght@500;700&family=${encodeURIComponent(f.body)}:wght@400;600&display=block`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${fontsUrl}">
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:${W}px;height:${H}px;overflow:hidden}
  body{background:${c.background};color:${c.text};font-family:'${f.body}',system-ui,'Segoe UI',sans-serif;position:relative}
  .glow{position:absolute;inset:0;background:
    radial-gradient(900px 700px at ${i % 2 ? "100% 0%" : "0% 100%"}, ${c.accent}33, transparent 60%),
    radial-gradient(700px 600px at ${i % 2 ? "0% 100%" : "100% 0%"}, ${c.accent2}1f, transparent 60%)}
  .frame{position:absolute;inset:0;padding:110px 96px 150px;display:flex;flex-direction:column;justify-content:center;gap:36px}
  h1,h2,blockquote,.stat,.num{font-family:'${f.heading}',system-ui,sans-serif;letter-spacing:-0.02em}
  .hl{color:${c.accent}}
  .kicker{font-size:30px;font-weight:600;text-transform:uppercase;letter-spacing:.14em;color:${c.accent2}}
  .cover-title{font-size:104px;line-height:1.02;font-weight:700}
  .cover-sub{font-size:40px;line-height:1.35;color:${c.muted}}
  .swipe{font-size:30px;color:${c.muted};margin-top:20px}
  .swipe span{color:${c.accent};font-size:38px}
  .num{font-size:120px;font-weight:700;line-height:1;color:transparent;-webkit-text-stroke:2px ${c.accent}}
  h2{font-size:72px;line-height:1.08;font-weight:700}
  p{font-size:40px;line-height:1.42;color:${c.muted}}
  ul{list-style:none;display:flex;flex-direction:column;gap:22px}
  li{font-size:38px;line-height:1.35;padding-left:52px;position:relative}
  li:before{content:"";position:absolute;left:0;top:.42em;width:24px;height:24px;border-radius:6px;background:${c.accent}}
  .stat{font-size:200px;font-weight:700;line-height:1;color:${c.accent}}
  .quote-mark{font-size:220px;line-height:.6;color:${c.accent};font-family:Georgia,serif}
  blockquote{font-size:68px;line-height:1.15;font-weight:500}
  .attrib{font-size:34px}
  .cta-title{font-size:92px;line-height:1.05;font-weight:700}
  .cta-sub{font-size:40px}
  .cta-row{display:flex;flex-wrap:wrap;gap:20px;margin-top:10px}
  .pill{font-size:32px;font-weight:600;padding:18px 34px;border-radius:999px;border:2px solid ${c.muted}}
  .pill.solid{background:${c.accent};border-color:${c.accent};color:#fff}
  .footer{position:absolute;left:96px;right:96px;bottom:64px;display:flex;justify-content:space-between;align-items:center;font-size:28px;color:${c.muted}}
  .dots{display:flex;gap:10px}
  .dots i{width:12px;height:12px;border-radius:50%;background:${c.muted}55}
  .dots i.on{background:${c.accent};width:36px;border-radius:6px}
</style></head><body>
  <div class="glow"></div>
  <div class="frame" id="frame">${slideBody(s, i, n)}</div>
  <div class="footer"><span>${esc(brand.handle)}</span>
    <span class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</span>
    <span>${i + 1}/${n}</span></div>
</body></html>`;
}

async function launch() {
  const opts = { headless: true };
  if (process.env.CHROME_PATH) return chromium.launch({ ...opts, executablePath: process.env.CHROME_PATH });
  for (const channel of ["chrome", "msedge"]) {
    try { return await chromium.launch({ ...opts, channel }); } catch {}
  }
  return chromium.launch(opts); // Playwright-managed Chromium, if installed
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });

// Remove stale slides from a previous render.
for (const f of fs.readdirSync(postDir)) if (/^slide_\d+\.jpg$/.test(f)) fs.unlinkSync(path.join(postDir, f));

const problems = [];
const n = post.slides.length;
for (let i = 0; i < n; i++) {
  await page.setContent(html(post.slides[i], i, n), { waitUntil: "networkidle" }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => {
    const fr = document.getElementById("frame");
    const footer = document.querySelector(".footer").getBoundingClientRect();
    const kids = [...fr.children].map((e) => e.getBoundingClientRect());
    const top = Math.min(...kids.map((r) => r.top));
    const bottom = Math.max(...kids.map((r) => r.bottom));
    return top < 40 || bottom > footer.top - 20;
  });
  if (overflow) problems.push(i + 1);
  const out = path.join(postDir, `slide_${String(i + 1).padStart(2, "0")}.jpg`);
  await page.screenshot({ path: out, type: "jpeg", quality: 92 });
  console.log(`rendered ${path.relative(ROOT, out)}`);
}
await browser.close();

if (problems.length) {
  console.error(`WARNING: text overflows on slide(s) ${problems.join(", ")} - shorten the copy and re-render.`);
  process.exit(2);
}
