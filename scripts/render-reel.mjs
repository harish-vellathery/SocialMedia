// Renders reels/<folder>/reel.json into an animated 1080x1920 MP4 (H.264 + AAC) plus cover.jpg.
// Every frame is drawn in a headless browser at an exact time, then piped into ffmpeg,
// so animations are deterministic and smooth.
// Usage: npm run reel -- reels/<topic>_<YYYY-MM-DD>   (add --preview to only write scene stills)
import { chromium } from "playwright-core";
import ffmpegPath from "ffmpeg-static";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const W = 1080, H = 1920, FPS = 30;

const args = process.argv.slice(2);
const preview = args.includes("--preview");
const dir = args.find((a) => !a.startsWith("--"));
if (!dir) { console.error("Usage: npm run reel -- reels/<topic>_<YYYY-MM-DD> [--preview]"); process.exit(1); }
const reelDir = path.resolve(ROOT, dir);
const reel = JSON.parse(fs.readFileSync(path.join(reelDir, "reel.json"), "utf8"));
const brand = JSON.parse(fs.readFileSync(path.join(ROOT, "brand.json"), "utf8"));
const scenes = reel.scenes || [];
if (scenes.length < 3 || scenes.length > 10) { console.error(`reel.json needs 3-10 scenes (has ${scenes.length}).`); process.exit(1); }

// Scene duration: explicit, or estimated from word count (reading speed + animation time).
const words = (s) => [s.heading, s.body, ...(s.bullets || [])].join(" ").split(/\s+/).filter(Boolean).length;
for (const s of scenes) s.duration = s.duration ?? Math.min(6, Math.max(2.8, 1.4 + words(s) * 0.32));
const total = scenes.reduce((a, s) => a + s.duration, 0);
if (total < 5 || total > 90) { console.error(`Total length ${total.toFixed(1)}s - keep reels between 5 and 90s.`); process.exit(1); }

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// Split text into word spans that pop in one after another; **word** = accent colour.
function wordsHtml(text = "", start, step, cls = "") {
  let i = 0, hl = false;
  return esc(text).split(/(\*\*)/).map((part) => {
    if (part === "**") { hl = !hl; return ""; }
    return part.split(/(\s+)/).map((w) => /^\s*$/.test(w) ? w
      : `<span class="w ${hl ? "hl" : ""} ${cls}" data-a="pop" data-t="${(start + step * i++).toFixed(2)}" data-d="0.35">${w}</span>`).join("");
  }).join("");
}
const anim = (a, t, d = 0.5) => `data-a="${a}" data-t="${t}" data-d="${d}"`;

function sceneHtml(s, i) {
  const num = String(scenes.slice(0, i + 1).filter((x) => (x.type || "point") === "point").length).padStart(2, "0");
  switch (s.type) {
    case "hook":
      return `${s.kicker ? `<div class="kicker" ${anim("up", 0.05)}>${esc(s.kicker)}</div>` : ""}
        <h1 class="hook">${wordsHtml(s.heading, 0.2, 0.12)}</h1>
        ${s.body ? `<p ${anim("up", 0.6 + 0.12 * words({ heading: s.heading }))}>${esc(s.body)}</p>` : ""}`;
    case "stat":
      return `<div class="stat" data-count="${esc(s.stat)}" ${anim("pop", 0.1, 0.4)}>${esc(s.stat)}</div>
        <h2 ${anim("up", 0.5)}>${wordsHtml(s.heading, 0.55, 0.06)}</h2>
        ${s.body ? `<p ${anim("up", 0.9)}>${esc(s.body)}</p>` : ""}`;
    case "quote":
      return `<div class="qm" ${anim("pop", 0.05, 0.4)}>&ldquo;</div>
        <blockquote>${wordsHtml(s.heading, 0.3, 0.09)}</blockquote>
        ${s.body ? `<p class="attrib" ${anim("up", 0.6 + 0.09 * words({ heading: s.heading }))}>&mdash; ${esc(s.body)}</p>` : ""}`;
    case "cta":
      return `<h1 class="cta">${wordsHtml(s.heading, 0.1, 0.1)}</h1>
        ${s.body ? `<p ${anim("up", 0.6)}>${esc(s.body)}</p>` : ""}
        <div class="pill" ${anim("pop", 0.9, 0.4)}>Follow ${esc(brand.handle)}</div>`;
    default: // point
      return `<div class="num" ${anim("left", 0.05)}>${num}</div>
        <h2>${wordsHtml(s.heading, 0.2, 0.08)}</h2>
        ${s.body ? `<p ${anim("up", 0.5 + 0.08 * words({ heading: s.heading }))}>${esc(s.body)}</p>` : ""}
        ${(s.bullets || []).length ? `<ul>${s.bullets.map((b, k) => `<li ${anim("left", 0.9 + k * 0.25)}>${esc(b)}</li>`).join("")}</ul>` : ""}`;
  }
}

function pageHtml(s, i, startT) {
  const c = brand.colors, f = brand.fonts;
  const fonts = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f.heading)}:wght@500;700&family=${encodeURIComponent(f.body)}:wght@400;600&display=block`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${fonts}"><style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:${W}px;height:${H}px;overflow:hidden;background:${c.background}}
  body{color:${c.text};font-family:'${f.body}',system-ui,'Segoe UI',sans-serif;position:relative}
  #bg{position:absolute;inset:-200px}
  .g1,.g2{position:absolute;border-radius:50%;filter:blur(120px)}
  .g1{width:900px;height:900px;background:${c.accent}55}
  .g2{width:800px;height:800px;background:${c.accent2}33}
  /* Reels UI covers the bottom ~25% and right edge: keep content in the safe area. */
  #frame{position:absolute;left:90px;right:150px;top:260px;bottom:520px;display:flex;flex-direction:column;justify-content:center;gap:40px}
  h1,h2,blockquote,.stat,.num,.qm{font-family:'${f.heading}',system-ui,sans-serif;letter-spacing:-0.02em}
  .w{display:inline-block;will-change:transform}
  .hl{color:${c.accent}}
  .kicker{font-size:36px;font-weight:600;text-transform:uppercase;letter-spacing:.14em;color:${c.accent2}}
  .hook{font-size:116px;line-height:1.04;font-weight:700}
  .cta{font-size:104px;line-height:1.05;font-weight:700}
  h2{font-size:84px;line-height:1.08;font-weight:700}
  p{font-size:46px;line-height:1.4;color:${c.muted}}
  .num{font-size:150px;font-weight:700;line-height:1;color:transparent;-webkit-text-stroke:3px ${c.accent}}
  ul{list-style:none;display:flex;flex-direction:column;gap:26px}
  li{font-size:44px;line-height:1.3;padding-left:58px;position:relative}
  li:before{content:"";position:absolute;left:0;top:.38em;width:28px;height:28px;border-radius:8px;background:${c.accent}}
  .stat{font-size:240px;font-weight:700;line-height:1;color:${c.accent}}
  .qm{font-size:260px;line-height:.6;color:${c.accent};font-family:Georgia,serif}
  blockquote{font-size:80px;line-height:1.15;font-weight:500}
  .attrib{font-size:40px}
  .pill{align-self:flex-start;font-size:40px;font-weight:600;padding:22px 42px;border-radius:999px;background:${c.accent};color:#fff}
  #bar{position:absolute;left:90px;right:90px;top:140px;height:8px;border-radius:4px;background:${c.muted}33;overflow:hidden}
  #bar i{display:block;height:100%;width:0;background:${c.accent}}
  #handle{position:absolute;left:90px;top:180px;font-size:32px;color:${c.muted}}
  </style></head><body>
  <div id="bg"><div class="g1"></div><div class="g2"></div></div>
  <div id="bar"><i></i></div><div id="handle">${esc(brand.handle)}</div>
  <div id="frame">${sceneHtml(s, i)}</div>
  <script>(()=>{
    const START=${startT}, TOTAL=${total}, DUR=${s.duration};
    const els=[...document.querySelectorAll('[data-a]')].map(e=>({e,a:e.dataset.a,t:+e.dataset.t,d:+e.dataset.d}));
    const ease=p=>1-Math.pow(1-p,3), back=p=>{const c=1.6;return 1+(c+1)*Math.pow(p-1,3)+c*Math.pow(p-1,2)};
    const cl=v=>Math.max(0,Math.min(1,v));
    const countEl=document.querySelector('[data-count]');
    const m0=countEl&&countEl.dataset.count.match(/^([^0-9]*)([0-9][0-9.,]*)(.*)$/);
    // don't count up years (e.g. 1963) - they just pop in
    const m=m0&&!/^(1[0-9]|20)[0-9]{2}$/.test(m0[2])?m0:null;
    window.seek=(t)=>{
      for(const {e,a,t:t0,d} of els){
        const p=cl((t-t0)/d), q=ease(p);
        e.style.opacity=q;
        e.style.transform = a==='up' ? 'translateY('+(60*(1-q))+'px)'
          : a==='left' ? 'translateX('+(-80*(1-q))+'px)'
          : 'scale('+(0.6+0.4*back(p))+') translateY('+(30*(1-q))+'px)';
      }
      if(m){ const n=parseFloat(m[2].replace(/,/g,'')), dec=(m[2].split('.')[1]||'').length;
        const v=n*ease(cl((t-0.1)/1.2)); countEl.textContent=m[1]+v.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec,useGrouping:m[2].includes(',')})+m[3]; }
      const g=START+t;
      document.querySelector('.g1').style.transform='translate('+(100+260*Math.sin(g*0.35))+'px,'+(1100+200*Math.cos(g*0.27))+'px)';
      document.querySelector('.g2').style.transform='translate('+(500+220*Math.cos(g*0.3))+'px,'+(150+240*Math.sin(g*0.4))+'px)';
      document.querySelector('#bar i').style.width=(100*g/TOTAL)+'%';
      // fade the content out over the last 0.3s of each scene (except the final one)
      document.getElementById('frame').style.opacity = ${i === scenes.length - 1 ? 1 : `cl((DUR-t)/0.3)`};
    };
  })();</script></body></html>`;
}

async function launch() {
  if (process.env.CHROME_PATH) return chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
  for (const channel of ["chrome", "msedge"]) { try { return await chromium.launch({ headless: true, channel }); } catch {} }
  return chromium.launch({ headless: true });
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });

const outMp4 = path.join(reelDir, "reel.mp4");
let ff, ffDone;
if (!preview) {
  const music = reel.music ? path.resolve(ROOT, reel.music) : null;
  const audioIn = music && fs.existsSync(music)
    ? ["-stream_loop", "-1", "-i", music]
    : ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"];
  if (reel.music && !(music && fs.existsSync(music))) console.warn(`music not found: ${reel.music} - using silence`);
  const fadeAt = Math.max(0, total - 1.5).toFixed(2);
  ff = spawn(ffmpegPath, [
    "-y", "-hide_banner", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    ...audioIn,
    "-filter:a", `volume=${reel.music_volume ?? 0.6},afade=t=out:st=${fadeAt}:d=1.5`,
    "-map", "0:v", "-map", "1:a", "-t", total.toFixed(2),
    "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", String(FPS),
    "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-movflags", "+faststart", outMp4,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  ffDone = new Promise((res, rej) => ff.on("close", (code) => code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`))));
}
const write = (buf) => new Promise((res) => ff.stdin.write(buf) ? res() : ff.stdin.once("drain", res));

const problems = [];
let startT = 0, frameNo = 0;
for (let i = 0; i < scenes.length; i++) {
  const s = scenes[i];
  await page.setContent(pageHtml(s, i, startT), { waitUntil: "networkidle" }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);

  // Layout check at the scene's fully-revealed state.
  await page.evaluate((t) => window.seek(t), s.duration - 0.35);
  const overflow = await page.evaluate(() => {
    const fr = document.getElementById("frame").getBoundingClientRect();
    return [...document.getElementById("frame").children].some((e) => {
      const r = e.getBoundingClientRect(); return r.top < fr.top - 2 || r.bottom > fr.bottom + 2 || r.right > fr.right + 2;
    });
  });
  if (overflow) problems.push(i + 1);
  const still = path.join(reelDir, `scene_${String(i + 1).padStart(2, "0")}.jpg`);
  if (preview) { await page.screenshot({ path: still, type: "jpeg", quality: 85 }); console.log(`preview ${path.relative(ROOT, still)}`); }
  if (i === 0 && !preview) await page.screenshot({ path: path.join(reelDir, "cover.jpg"), type: "jpeg", quality: 92 });

  if (!preview) {
    const frames = Math.round((startT + s.duration) * FPS) - frameNo;
    for (let k = 0; k < frames; k++, frameNo++) {
      await page.evaluate((t) => window.seek(t), frameNo / FPS - startT);
      await write(await page.screenshot({ type: "jpeg", quality: 92 }));
    }
    console.log(`scene ${i + 1}/${scenes.length} (${s.duration.toFixed(1)}s)`);
  }
  startT += s.duration;
}
await browser.close();
if (!preview) { ff.stdin.end(); await ffDone; console.log(`wrote ${path.relative(ROOT, outMp4)} (${total.toFixed(1)}s, ${(fs.statSync(outMp4).size / 1e6).toFixed(1)} MB)`); }
if (problems.length) { console.error(`WARNING: text overflows the safe area on scene(s) ${problems.join(", ")} - shorten the copy and re-render.`); process.exit(2); }
