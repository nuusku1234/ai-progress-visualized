// Version 1.3 (F5): makes the 1200 × 630 link-preview image, site/og.png, from the data.
// Usage: npm run og   (or: node scripts/og-image.mjs [--data data])
// Runs on the owner's computer, not in GitHub Actions: it needs Playwright and the installed Microsoft Edge
// (dev tools the scheduled jobs do not install). The build warns when the image's line no longer matches
// the data, so it is clear when to run this again. Writes site/og.png and site/og.json (the line used).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT, readJsonIfExists, readYaml } from './lib/util.mjs';
import { previewLine, workSpan } from '../site/js/story.js';

const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const dataDir = path.resolve(ROOT, arg('--data', 'data'));
const metr = readJsonIfExists(path.join(dataDir, 'metr_horizon.json'))?.data;
if (!metr) throw new Error('No METR data: cannot write the preview line.');
const site = readYaml('config/site.yaml');
const line = previewLine(metr);
const w = workSpan(metr);
const [l1, l2] = line.split(/(?<=\.)\s+/);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The rising curve: METR's measured frontier points on a real-size scale, then the trend dashed for a year.
const pts = metr.models.filter((m) => m.series === metr.primarySeries && m.isSota).sort((a, b) => (a.date < b.date ? -1 : 1));
const t0 = Date.parse(pts[0].date);
const tEnd = Date.parse(pts[pts.length - 1].date) + 365 * 864e5 * 0.5;
const vEnd = pts[pts.length - 1].p50Minutes * 2 ** ((tEnd - Date.parse(pts[pts.length - 1].date)) / 864e5 / metr.fit.doublingDays);
const X = (t) => 620 + ((t - t0) / (tEnd - t0)) * 520;
const Y = (v) => 560 - (v / vEnd) * 440;
const measured = pts.map((p) => `${X(Date.parse(p.date)).toFixed(1)},${Y(p.p50Minutes).toFixed(1)}`).join(' ');
const ext = [];
for (let i = 0; i <= 30; i++) {
  const t = Date.parse(pts[pts.length - 1].date) + ((tEnd - Date.parse(pts[pts.length - 1].date)) * i) / 30;
  const v = pts[pts.length - 1].p50Minutes * 2 ** ((t - Date.parse(pts[pts.length - 1].date)) / 864e5 / metr.fit.doublingDays);
  ext.push(`${X(t).toFixed(1)},${Y(v).toFixed(1)}`);
}
const circuit = `data:image/svg+xml;base64,${fs.readFileSync(path.join(ROOT, 'site', 'circuit.svg')).toString('base64')}`;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body { background: radial-gradient(900px 500px at 85% 0%, rgba(185,169,255,.16), transparent 60%), radial-gradient(800px 500px at 0% 0%, rgba(79,227,255,.12), transparent 60%), #05070b;
    font-family: "Segoe UI", system-ui, sans-serif; color: #e8eef5; position: relative; }
  .bg { position: absolute; inset: 0; background-image: url("${circuit}"); background-size: 360px 360px; opacity: .45; }
  .txt { position: absolute; left: 72px; top: 92px; width: 600px; }
  .kick { font: 600 20px/1 Consolas, monospace; letter-spacing: .2em; color: #4fe3ff; display: flex; align-items: center; gap: 12px; }
  .dot { width: 12px; height: 12px; border-radius: 50%; background: #63f0a7; box-shadow: 0 0 14px #63f0a7; }
  h1 { margin: 22px 0 0; font-size: 72px; line-height: 1.02; letter-spacing: -0.02em; background: linear-gradient(90deg, #fff 0%, #4fe3ff 60%, #b9a9ff 100%); -webkit-background-clip: text; color: transparent; }
  .l { margin: 36px 0 0; font-size: 34px; line-height: 1.3; color: #a9b6c6; }
  .l b { color: #4fe3ff; font-weight: 700; text-shadow: 0 0 22px rgba(79,227,255,.45); }
  svg { position: absolute; inset: 0; }
</style></head><body><div class="bg"></div>
<svg width="1200" height="630" viewBox="0 0 1200 630">
  <defs><filter id="glow"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <line x1="620" y1="560" x2="1150" y2="560" stroke="#1c2838" stroke-width="2"/>
  <polyline points="${measured}" fill="none" stroke="#4fe3ff" stroke-width="6" stroke-linejoin="round" filter="url(#glow)"/>
  <polyline points="${ext.join(' ')}" fill="none" stroke="#ffbd59" stroke-width="4" stroke-dasharray="12 10"/>
  ${pts.map((p) => `<circle cx="${X(Date.parse(p.date)).toFixed(1)}" cy="${Y(p.p50Minutes).toFixed(1)}" r="7" fill="#4fe3ff"/>`).join('')}
</svg>
<div class="txt"><div class="kick"><span class="dot"></span>LIVE</div><h1>${esc(site.title)}</h1>
<p class="l">${esc(l1).replace(/^(\d{4}):/, '$1:')}<br><b>${esc(l2)}</b></p></div></body></html>`;

const channel = process.env.PW_CHANNEL === 'chromium' ? undefined : 'msedge';
const browser = await chromium.launch({ channel });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  const out = path.join(ROOT, 'site', 'og.png');
  await page.screenshot({ path: out, type: 'png' });
  fs.writeFileSync(path.join(ROOT, 'site', 'og.json'), JSON.stringify({ line, from: w.from, to: w.to, made: new Date().toISOString().slice(0, 10) }, null, 1) + '\n');
  console.log(`Wrote site/og.png (${Math.round(fs.statSync(out).size / 1024)} KB): "${line}"`);
} finally {
  await browser.close();
}
