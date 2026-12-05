// Browser check with Playwright (project-local). Builds nothing: run `npm run build` first.
// Uses the Microsoft Edge already installed on Windows (channel "msedge"), so no browser download is needed;
// set PW_CHANNEL=chromium to use Playwright's own Chromium instead.
//
// Checks: no console errors; no horizontal scrolling at 390 px; only this site's own host is contacted;
// no cookies; page weight; WCAG AA contrast of the text colors. Saves screenshots to reports/v1/:
//   phone-390.png, phone-390-top.png, desktop-1440.png, desktop-1440-top.png,
//   needs-token.png, since-last-visit.png, and (with --drill-dist dir) stale-state.png.
//   Fix run 1 adds tickers-390-fresh.png and tickers-390-old.png: the trend tickers with the clock set to
//   2026-11-20 (every measurement under 90 days old) and to today (older measurements are held).
//   Version 1.1 adds, at 390 and 1440 px: hero, ladder, compute-scale, projections and impact cards, the
//   METR, compute and capacity charts in both scales ({card}-normal-{w}.png, {card}-steady-{w}.png), the
//   impact detail after selecting a top item, and needs-access.png (Metaculus token without forecasts).
// Usage: node scripts/browser-check.mjs [--dist dist] [--drill-dist tmp/dist-drill] [--report-dir reports/v1]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { ROOT } from './lib/util.mjs';

const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const DIST = arg('--dist', 'dist');
const DRILL = arg('--drill-dist', null);
const OUT = path.join(ROOT, arg('--report-dir', path.join('reports', 'v1')));
fs.mkdirSync(OUT, { recursive: true });
const problems = [];
const report = { viewports: {} };

function serve(dir, port) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve.mjs'), String(port), dir], { cwd: ROOT });
    p.stdout.on('data', (d) => { if (/Serving/.test(String(d))) resolve(p); });
    p.on('error', reject);
    setTimeout(() => reject(new Error('server did not start')), 10000);
  });
}

async function openPage(browser, url, viewport, { initVisit, clockTime } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  if (clockTime) await page.clock.install({ time: new Date(clockTime) });
  const errors = [];
  const requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('requestfinished', async (r) => {
    const s = await r.sizes().catch(() => null);
    requests.push({ url: r.url(), bytes: s ? s.responseBodySize + s.responseHeadersSize : 0 });
  });
  page.on('requestfailed', (r) => requests.push({ url: r.url(), bytes: 0, failed: r.failure()?.errorText }));
  if (initVisit) await page.addInitScript(([k, v]) => { localStorage.setItem(k, v); }, initVisit);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('html[data-ready="true"]', { timeout: 20000 });
  await page.waitForTimeout(800);
  return { ctx, page, errors, requests };
}

const contrast = (() => {
  const css = fs.readFileSync(path.join(ROOT, 'site', 'styles.css'), 'utf8');
  const v = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const rows = [];
  for (const fg of ['text', 'muted', 'dim', 'cyan', 'violet', 'green', 'amber', 'red']) {
    for (const bg of ['bg', 'bg2', 'panel', 'panel2']) {
      if (v[fg] && v[bg]) rows.push({ fg, bg, ratio: Math.round(ratio(v[fg], v[bg]) * 100) / 100 });
    }
  }
  return rows;
})();
const minContrast = contrast.reduce((m, r) => (r.ratio < m.ratio ? r : m));
if (minContrast.ratio < 4.5) problems.push(`contrast ${minContrast.fg} on ${minContrast.bg} is ${minContrast.ratio} (< 4.5)`);

const channel = process.env.PW_CHANNEL === 'chromium' ? undefined : 'msedge';
const browser = await chromium.launch({ channel });
const server = await serve(DIST, 4180);
const base = 'http://localhost:4180/';
try {
  for (const [name, viewport] of [['phone-390', { width: 390, height: 844 }], ['desktop-1440', { width: 1440, height: 900 }]]) {
    const { ctx, page, errors, requests } = await openPage(browser, base, viewport);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: path.join(OUT, `${name}-top.png`) });
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    const hosts = [...new Set(requests.map((r) => new URL(r.url).host))];
    const cookies = await ctx.cookies();
    const storageKeys = await page.evaluate(() => Object.keys(localStorage));
    const totalBytes = requests.reduce((s, r) => s + r.bytes, 0);
    report.viewports[name] = { consoleErrors: errors, horizontalOverflowPx: overflow, hosts, requests: requests.length, transferredKB: Math.round(totalBytes / 1024), cookies: cookies.length, storageKeys };
    if (errors.length) problems.push(`${name}: console errors: ${errors.join(' | ')}`);
    if (overflow > 0) problems.push(`${name}: page is ${overflow}px wider than the screen`);
    if (hosts.some((h) => h !== 'localhost:4180')) problems.push(`${name}: contacted other hosts: ${hosts.join(', ')}`);
    if (cookies.length) problems.push(`${name}: cookies set`);
    if (totalBytes > 1.5 * 1024 * 1024) problems.push(`${name}: page weight ${Math.round(totalBytes / 1024)} KB > 1.5 MB`);
    if (requests.some((r) => r.failed)) problems.push(`${name}: failed requests: ${requests.filter((r) => r.failed).map((r) => r.url).join(', ')}`);

    if (name === 'desktop-1440') {
      const odds = await page.locator('#card-odds').innerText();
      await page.locator('#card-odds').screenshot({ path: path.join(OUT, /tier does not include/.test(odds) ? 'needs-access.png' : 'needs-token.png') });
      // Returning visitor: take the snapshot this visit stored, make it 2 days old with a few differences.
      const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('ai-progress-visualized.lastVisit.v1')));
      stored.t = stored.t - 2 * 86400000;
      stored.values.arxivToday = (stored.values.arxivToday || 0) - 40;
      stored.values.eciTopModel = 'an older model';
      stored.feedIds = stored.feedIds.slice(3);
      stored.milestones = stored.milestones.slice(0, -1);
      const again = await openPage(browser, base, viewport, { initVisit: ['ai-progress-visualized.lastVisit.v1', JSON.stringify(stored)] });
      const sinceText = await again.page.locator('#since-last-visit').innerText();
      report.sinceLastVisit = sinceText;
      await again.page.screenshot({ path: path.join(OUT, 'since-last-visit.png') });
      if (!/new stor/.test(sinceText)) problems.push(`since-last-visit text looks wrong: ${sinceText}`);
      await again.ctx.close();
    }
    await ctx.close();
  }

  // Version 1.1: new sections and both chart scales, at both widths. The scale choice must survive a reload.
  report.v11 = {};
  for (const [w, viewport] of [['390', { width: 390, height: 844 }], ['1440', { width: 1440, height: 900 }]]) {
    const { ctx, page, errors } = await openPage(browser, base, viewport);
    const shot = async (sel, file) => {
      const el = page.locator(sel);
      await el.scrollIntoViewIfNeeded();
      await el.screenshot({ path: path.join(OUT, `${file}-${w}.png`) });
    };
    for (const [sel, file] of [['#hero', 'hero'], ['#card-ladder', 'ladder'], ['#card-compute-scale', 'compute-scale'], ['#card-projections', 'projections'], ['#card-impact', 'impact']]) await shot(sel, file);
    const scales = {};
    for (const [scale, file] of [['linear', 'normal'], ['log', 'steady']]) {
      await page.locator(`#card-metr .scale-switch button[data-scale="${scale}"]`).click();
      await page.waitForTimeout(600);
      for (const c of ['metr', 'compute', 'capacity']) await shot(`#card-${c}`, `${c}-${file}`);
      scales[scale] = await page.evaluate(() => [...document.querySelectorAll('.chart-card .axis-scale, .scale-switch button[aria-pressed="true"]')].map((e) => e.textContent.trim()));
    }
    const top = page.locator('#impact-top button').nth(1);
    if (await top.count()) {
      await top.click();
      await shot('#impact-detail', 'impact-detail');
    }
    const stored = await page.evaluate(() => { try { return localStorage.getItem('ai-progress-visualized.scale.v1'); } catch { return null; } });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('html[data-ready="true"]', { timeout: 20000 });
    const afterReload = await page.locator('#card-capacity .scale-switch button[data-scale="log"]').getAttribute('aria-pressed');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    report.v11[w] = { scales, storedScale: stored, logPressedAfterReload: afterReload, horizontalOverflowPx: overflow, consoleErrors: errors };
    if (stored !== 'log' || afterReload !== 'true') problems.push(`v1.1 ${w}: scale choice not remembered (${stored}, ${afterReload})`);
    if (errors.length) problems.push(`v1.1 ${w}: console errors: ${errors.join(' | ')}`);
    if (overflow > 0) problems.push(`v1.1 ${w}: steady-rate page is ${overflow}px wider than the screen`);
    await page.evaluate(() => { try { localStorage.removeItem('ai-progress-visualized.scale.v1'); } catch { /* fine */ } });
    await ctx.close();
  }

  // C2: ticker states at 390 px. Fresh = the day METR published its newest data; old = today.
  report.tickers = {};
  for (const [name, clockTime] of [['fresh', '2026-11-20T12:00:00Z'], ['old', null]]) {
    const { ctx, page, errors } = await openPage(browser, base, { width: 390, height: 844 }, { clockTime });
    const modes = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ticker[data-mode]')].map((c) => [c.dataset.ticker, { mode: c.dataset.mode, value: c.querySelector('.t-value').textContent, tag: c.querySelector('.t-tag').textContent, line: c.querySelector('.t-measured').textContent, estimate: c.querySelector('.t-estimate')?.textContent || null }])));
    report.tickers[name] = { clock: clockTime || 'now', modes, consoleErrors: errors };
    await page.locator('#ticker-grid').screenshot({ path: path.join(OUT, `tickers-390-${name}.png`) });
    if (errors.length) problems.push(`tickers-${name}: console errors: ${errors.join(' | ')}`);
    if (name === 'fresh' && Object.values(modes).some((m) => m.mode !== 'ticking')) problems.push('tickers-fresh: a ticker is not ticking');
    if (name === 'old' && Object.values(modes).some((m) => m.mode === 'held' && !/^If the trend held: about .+ today \(not measured\)\.$/.test(m.estimate || ''))) problems.push('tickers-old: held ticker without its estimate line');
    await ctx.close();
  }

  if (DRILL) {
    const s2 = await serve(DRILL, 4181);
    try {
      const { ctx, page, errors } = await openPage(browser, 'http://localhost:4181/', { width: 1440, height: 900 });
      const badge = await page.locator('#card-arxiv .badge.stale').count();
      const tickerStale = await page.locator('#tickers .stale, #tickers .badge.stale').count();
      await page.locator('#card-arxiv').scrollIntoViewIfNeeded();
      await page.locator('#card-arxiv').screenshot({ path: path.join(OUT, 'stale-state.png') });
      report.drill = { arxivStaleBadge: badge, tickerStaleMarks: tickerStale, consoleErrors: errors };
      if (!badge) problems.push('drill: arXiv card shows no stale badge');
      if (errors.length) problems.push(`drill: console errors: ${errors.join(' | ')}`);
      await ctx.close();
    } finally { s2.kill(); }
  }
} finally {
  await browser.close();
  server.kill();
}

report.contrast = { min: minContrast, all: contrast };
report.problems = problems;
fs.writeFileSync(path.join(OUT, 'browser-check.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ ...report, contrast: { min: minContrast } }, null, 2));
console.log(problems.length ? `\n${problems.length} problem(s)` : '\nAll browser checks passed.');
process.exitCode = problems.length ? 1 : 0;
