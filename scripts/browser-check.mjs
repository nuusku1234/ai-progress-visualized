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
//   Version 1.2 (--report-dir reports/v1.2): every section at 390 and 1440 px (section-{id}-{w}.png), the charts in
//   both scales ({card}-real-{w}.png, {card}-x10-{w}.png), the impact chart by default and with everything shown,
//   the live counters three seconds apart (counters-{w}-a/b.png), the doubling visual's start and end states,
//   the background, a CPU check of the background animation, and text contrast against its brightest pixel.
//   The ticker screenshots of fix run 1 and the version 1.1 card screenshots are gone with those sections.
//   Version 1.3 (--report-dir reports/v1.3): each act is a section (section-act1..act4, section-news), the top of the
//   page with "Show more" closed and open (top-{w}.png, top-{w}-more.png), "More data" opened (more-data-1440.png),
//   the countdown at 375 px (must not be cut off), and the built HTML read as plain text without JavaScript:
//   key numbers present, structured data valid, robots.txt, sitemap.xml and the preview image served.
//   (Older notes:) Version 1.1 added, at 390 and 1440 px: hero, ladder, compute-scale, projections and impact cards, the
//   METR, compute and capacity charts in both scales ({card}-normal-{w}.png, {card}-steady-{w}.png), the
//   impact detail after selecting a top item, and needs-access.png (a forecasts card removed in version 1.3).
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
// Text colors against a given background luminance (used for the brightest pixel of the circuit background).
const contrastAgainst = (bgL) => {
  const css = fs.readFileSync(path.join(ROOT, 'site', 'styles.css'), 'utf8');
  const v = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
  const lum = (hex) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  return ['text', 'muted', 'dim', 'cyan', 'violet', 'green', 'amber', 'red'].filter((f) => v[f]).map((fg) => {
    const [x, y] = [lum(v[fg]), bgL].sort((p, q) => q - p);
    return { fg, ratio: Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100 };
  });
};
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

  // Version 1.2: every section at both widths, both chart scales, the impact toggle. The scale choice must survive a reload.
  report.v12 = {};
  for (const [w, viewport] of [['390', { width: 390, height: 844 }], ['1440', { width: 1440, height: 900 }]]) {
    const { ctx, page, errors } = await openPage(browser, base, viewport);
    const shot = async (sel, file) => {
      const el = page.locator(sel);
      await el.scrollIntoViewIfNeeded();
      await el.screenshot({ path: path.join(OUT, `${file}-${w}.png`) });
    };
    const sections = await page.evaluate(() => [...document.querySelectorAll('main > section')].map((s) => s.id));
    for (const id of sections) await shot(`#${id}`, `section-${id}`);
    await shot('body > footer', 'section-footer');
    const scales = {};
    for (const [scale, file] of [['linear', 'real'], ['log', 'x10']]) {
      await page.locator(`#card-metr .scale-switch button[data-scale="${scale}"]`).click();
      await page.waitForTimeout(600);
      for (const c of ['metr', 'compute', 'capacity']) await shot(`#card-${c}`, `${c}-${file}`);
      scales[scale] = await page.evaluate(() => [...document.querySelectorAll('.scale-switch button[aria-pressed="true"]')].map((e) => e.textContent.trim()));
    }
    // Impact: score 3 and up by default, everything after the toggle.
    const dots = async () => page.evaluate(() => {
      const ch = window.echarts?.getInstanceByDom(document.getElementById('chart-impact'));
      return ch ? ch.getOption().series.reduce((n, s) => n + (s.data?.length || 0), 0) : null;
    });
    const impactDefault = await dots();
    await shot('#card-impact', 'impact');
    await page.locator('#impact-all').check();
    await page.waitForTimeout(400);
    const impactAll = await dots();
    await shot('#card-impact', 'impact-all');
    await page.locator('#impact-all').uncheck();
    const top = page.locator('#impact-top button').first();
    if (await top.count()) { await page.evaluate(() => { document.getElementById('impact-top').closest('details').open = true; }); await top.click(); await shot('#impact-detail', 'impact-detail'); }
    // Every "How we know" opened once, for the skeptic read.
    const how = await page.evaluate(() => [...document.querySelectorAll('details.how')].map((d) => { d.open = true; const card = d.closest('.card, section, footer'); return { card: card?.id || card?.tagName, words: d.innerText.split(/\s+/).filter(Boolean).length }; }));
    if (w === '1440') report.howWeKnow = how;
    const stored = await page.evaluate(() => { try { return localStorage.getItem('ai-progress-visualized.scale.v1'); } catch { return null; } });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('html[data-ready="true"]', { timeout: 20000 });
    const afterReload = await page.locator('#card-capacity .scale-switch button[data-scale="log"]').getAttribute('aria-pressed');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    report.v12[w] = { sections, scales, impactDots: { default: impactDefault, all: impactAll }, storedScale: stored, logPressedAfterReload: afterReload, horizontalOverflowPx: overflow, consoleErrors: errors };
    if (stored !== 'log' || afterReload !== 'true') problems.push(`v1.2 ${w}: scale choice not remembered (${stored}, ${afterReload})`);
    if (!(impactAll > impactDefault)) problems.push(`v1.2 ${w}: impact toggle shows no extra dots (${impactDefault} -> ${impactAll})`);
    if (errors.length) problems.push(`v1.2 ${w}: console errors: ${errors.join(' | ')}`);
    if (overflow > 0) problems.push(`v1.2 ${w}: page is ${overflow}px wider than the screen`);
    await page.evaluate(() => { try { localStorage.removeItem('ai-progress-visualized.scale.v1'); } catch { /* fine */ } });
    await ctx.close();
  }

  // F1 live counters and F4 doubling visual, with motion on (as most visitors see them).
  for (const [w, viewport] of [['390', { width: 390, height: 844 }], ['1440', { width: 1440, height: 900 }]]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForSelector('html[data-ready="true"]', { timeout: 20000 });
    const read = () => page.evaluate(() => [document.getElementById('cd-value'), ...document.querySelectorAll('#counters .c-value')].map((e) => e.textContent.trim()));
    await page.locator('#countdown').scrollIntoViewIfNeeded();
    const a = await read();
    await page.locator('.double-left').screenshot({ path: path.join(OUT, `counters-${w}-a.png`) });
    await page.waitForTimeout(3000);
    const b = await read();
    await page.locator('.double-left').screenshot({ path: path.join(OUT, `counters-${w}-b.png`) });
    const moved = a.map((v, i) => v !== b[i]);
    report.counters = report.counters || {};
    report.counters[w] = { first: a, threeSecondsLater: b, moved };
    if (!moved[0]) problems.push(`counters ${w}: the countdown did not move in 3 seconds`);

    // Doubling: start state right after it scrolls into view, end state after it has played.
    await page.locator('#card-double').scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const start = await page.evaluate(() => document.querySelectorAll('#double-svg .on').length);
    const ghosts = await page.evaluate(() => document.querySelectorAll('#double-svg .ghost').length);
    await page.locator('#card-double').screenshot({ path: path.join(OUT, `doubling-${w}-start.png`) });
    await page.waitForTimeout(12000);
    const end = await page.evaluate(() => ({ on: document.querySelectorAll('#double-svg .on').length, all: document.querySelectorAll('#double-svg rect, #double-svg .sq').length }));
    await page.locator('#card-double').screenshot({ path: path.join(OUT, `doubling-${w}-end.png`) });
    report.doubling = report.doubling || {};
    report.doubling[w] = { startOn: start, endOn: end.on, squares: end.all, outlinesFromTheStart: ghosts };
    if (!(start >= 1 && ghosts > 0)) problems.push(`doubling ${w}: starts empty (${start} squares, ${ghosts} outlines)`);
    if (!(end.on > start)) problems.push(`doubling ${w}: did not play (${start} -> ${end.on})`);
    if (errors.length) problems.push(`motion ${w}: console errors: ${errors.join(' | ')}`);

    if (w === '1440') {
      // F9 CPU check: over 5 idle seconds at the top of the page, count layouts and style work, and list what
      // every running animation changes (it must be transform or opacity only).
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(OUT, 'background-1440.png') });
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Performance.enable');
      const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
      const m0 = await m();
      await page.waitForTimeout(5000);
      const m1 = await m();
      const props = await page.evaluate(() => [...new Set(document.getAnimations().flatMap((an) => (an.effect?.getKeyframes?.() || []).flatMap((k) => Object.keys(k).filter((p) => !['offset', 'easing', 'composite', 'computedOffset'].includes(p)))))]);
      const animCount = await page.evaluate(() => document.getAnimations().length);
      report.cpu = {
        seconds: 5,
        layouts: m1.LayoutCount - m0.LayoutCount,
        styleRecalcs: m1.RecalcStyleCount - m0.RecalcStyleCount,
        taskSeconds: Math.round((m1.TaskDuration - m0.TaskDuration) * 1000) / 1000,
        scriptSeconds: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000) / 1000,
        runningAnimations: animCount,
        animatedProperties: props,
      };
      if (props.some((p) => !['transform', 'opacity'].includes(p))) problems.push(`background: animations change ${props.join(', ')}`);
      // Background contrast: hide every bit of content, find the brightest background pixel, check text against it.
      await page.addStyleTag({ content: 'header, main, footer, .skip { visibility: hidden !important; }' });
      await page.waitForTimeout(300);
      const png = (await page.screenshot()).toString('base64');
      const brightest = await page.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const px = g.getImageData(0, 0, c.width, c.height).data;
        const lin = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
        let best = 0, rgb = [0, 0, 0];
        for (let i = 0; i < px.length; i += 4) {
          const L = 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
          if (L > best) { best = L; rgb = [px[i], px[i + 1], px[i + 2]]; }
        }
        return { L: best, rgb };
      }, png);
      // Cards have solid backgrounds, so only text outside cards (header, section titles, footer, every
      // "How we know" opened) sits on the circuit. Check each of those text colors against the brightest pixel.
      await page.addStyleTag({ content: 'header, main, footer, .skip { visibility: visible !important; }' });
      const outside = await page.evaluate(() => {
        for (const d of document.querySelectorAll('details')) d.open = true;
        const seen = new Map();
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          const el = n.parentElement;
          if (!n.textContent.trim() || el.closest('.card, .circuit, [hidden], .skip')) continue;
          const c = getComputedStyle(el).color;
          if (!seen.has(c)) seen.set(c, `${el.tagName.toLowerCase()}${el.className ? '.' + el.className : ''}`);
        }
        return [...seen].map(([color, example]) => ({ color, example }));
      });
      const lumRgb = (str) => {
        const m = str.match(/[\d.]+/g).map(Number);
        const [r, g, b] = m.slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
        return { L: 0.2126 * r + 0.7152 * g + 0.0722 * b, alpha: m.length > 3 ? m[3] : 1 };
      };
      const rows = outside.filter((o) => lumRgb(o.color).alpha > 0).map((o) => {
        const [x, y] = [lumRgb(o.color).L, brightest.L].sort((p, q) => q - p);
        return { ...o, ratio: Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100 };
      });
      // The title is drawn with a gradient (white, cyan, violet); its darkest end is violet.
      rows.push({ color: 'violet (end of the title gradient)', example: 'h1', ratio: contrastAgainst(brightest.L).find((r) => r.fg === 'violet').ratio });
      report.backgroundContrast = { brightestPixel: brightest.rgb, textOutsideCards: rows, everyPaletteColor: contrastAgainst(brightest.L) };
      for (const r of rows) if (r.ratio < 4.5) problems.push(`background: ${r.example} text (${r.color}) on the brightest background pixel is ${r.ratio} (< 4.5)`);
    }
    await ctx.close();
  }

  // Version 1.3: the top of the page with "Show more" closed and open (F8), "More data" opened, the countdown at 375 px.
  report.v13 = {};
  for (const [w, viewport] of [['390', { width: 390, height: 844 }], ['1440', { width: 1440, height: 900 }]]) {
    const { ctx, page, errors } = await openPage(browser, base, viewport);
    const order = await page.evaluate(() => [...document.querySelectorAll('main > section > .wrap > h2')].map((h) => h.textContent.trim()));
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const shown = async () => page.evaluate(() => [...document.querySelectorAll('#card-feed .feed')].filter((l) => !l.hidden).reduce((n, l) => n + l.children.length, 0));
    const clip = async () => page.evaluate(() => { const r = document.getElementById('card-feed').getBoundingClientRect(); return { x: 0, y: 0, width: innerWidth, height: Math.min(r.bottom + window.scrollY + 8, 4000) }; });
    const before = await shown();
    await page.screenshot({ path: path.join(OUT, `top-${w}.png`), fullPage: true, clip: await clip() });
    await page.locator('#feed-more').click();
    await page.waitForTimeout(200);
    const after = await shown();
    await page.screenshot({ path: path.join(OUT, `top-${w}-more.png`), fullPage: true, clip: await clip() });
    const allVisible = await page.locator('#feed-all').isVisible();
    if (w === '1440') {
      await page.locator('#more-data > summary').click();
      await page.waitForTimeout(900);
      await page.locator('#more-data').screenshot({ path: path.join(OUT, 'more-data-1440.png') });
    }
    await page.locator('body > footer').screenshot({ path: path.join(OUT, `footer-${w}.png`) });
    report.v13[w] = { order, pageHeight: height, newsShown: before, newsAfterShowMore: after, showAllButtonAfter: allVisible, consoleErrors: errors };
    if (!(before === 6 && after === 12)) problems.push(`news ${w}: shows ${before}, then ${after} (want 6, then 12)`);
    if (errors.length) problems.push(`v1.3 ${w}: console errors: ${errors.join(' | ')}`);
    await ctx.close();
  }
  {
    const { ctx, page } = await openPage(browser, base, { width: 375, height: 812 });
    const cd = await page.evaluate(() => { const v = document.getElementById('cd-value'); const card = document.getElementById('card-double').getBoundingClientRect(); return { text: v.textContent, overflow: v.scrollWidth - v.clientWidth, right: [...v.children].reduce((m, s) => Math.max(m, s.getBoundingClientRect().right), 0), cardRight: card.right }; });
    await page.locator('#countdown').scrollIntoViewIfNeeded();
    await page.locator('#countdown').screenshot({ path: path.join(OUT, 'countdown-375.png') });
    report.v13.countdown375 = cd;
    if (cd.overflow > 0 || cd.right > cd.cardRight) problems.push(`countdown at 375 px is cut off (${JSON.stringify(cd)})`);
    await ctx.close();
  }
  // F5, F7: the built page read as plain text, as a search engine or a link preview sees it (no JavaScript).
  {
    const get = async (p) => { const r = await fetch(new URL(p, base)); return { status: r.status, type: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) }; };
    const html = (await get('/')).body.toString('utf8');
    const text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    const meta = (prop) => html.match(new RegExp(`<meta (?:property|name)="${prop}" content="([^"]*)"`))?.[1] || null;
    const ldText = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    let ld = null;
    try { ld = JSON.parse(ldText); } catch (e) { problems.push(`structured data is not valid JSON: ${e.message}`); }
    const want = ['7 minutes', '40 hours', 'A full work week', '1 second', '50 minutes', 'times more computing', '95%', 'Every 110 days', '~2027', '~2028', '~2029', 'AI designs working proteins', 'How fast is AI improving?'];
    const missing = want.filter((w) => !text.includes(w));
    const robots = await get('/robots.txt');
    const sitemap = await get('/sitemap.xml');
    const ogUrl = meta('og:image');
    const og = await get(new URL(ogUrl).pathname.replace(/^.*\//, '/'));
    const faqVisible = [...html.matchAll(/<h3 class="faq-q">([^<]*)<\/h3><p class="faq-a">([^<]*)<\/p>/g)].map((m) => [m[1], m[2].replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')]);
    const faqLd = ld?.[1]?.mainEntity?.map((q) => [q.name, q.acceptedAnswer.text]) || [];
    report.staticHtml = {
      title: html.match(/<title>([^<]*)<\/title>/)?.[1], description: meta('description'), canonical: html.match(/<link rel="canonical" href="([^"]*)"/)?.[1],
      og: { title: meta('og:title'), description: meta('og:description'), url: meta('og:url'), image: ogUrl, imageAlt: meta('og:image:alt'), twitterCard: meta('twitter:card') },
      keyNumbersMissingWithoutJs: missing, jsonLdTypes: ld?.map((x) => x['@type']), faqMatchesStructuredData: JSON.stringify(faqVisible) === JSON.stringify(faqLd), faqCount: faqLd.length,
      robots: { status: robots.status, body: robots.body.toString('utf8') }, sitemap: { status: sitemap.status, body: sitemap.body.toString('utf8') },
      ogImage: { path: new URL(ogUrl).pathname, status: og.status, type: og.type, kb: Math.round(og.body.length / 1024), width: og.body.readUInt32BE(16), height: og.body.readUInt32BE(20) },
    };
    if (missing.length) problems.push(`built HTML lacks without JavaScript: ${missing.join(', ')}`);
    if (!report.staticHtml.faqMatchesStructuredData || !faqLd.length) problems.push('FAQ text and structured data differ');
    if (robots.status !== 200 || !/Sitemap: https:\/\//.test(report.staticHtml.robots.body)) problems.push('robots.txt missing or without a sitemap line');
    if (sitemap.status !== 200 || !/<loc>https:\/\//.test(report.staticHtml.sitemap.body)) problems.push('sitemap.xml missing');
    if (og.status !== 200 || og.type !== 'image/png' || og.body.length > 300 * 1024) problems.push(`preview image: ${og.status} ${og.type} ${og.body.length} bytes`);
    if (report.staticHtml.ogImage.width !== 1200 || report.staticHtml.ogImage.height !== 630) problems.push('preview image is not 1200 x 630');
  }

  if (DRILL) {
    const s2 = await serve(DRILL, 4181);
    try {
      const { ctx, page, errors } = await openPage(browser, 'http://localhost:4181/', { width: 1440, height: 900 });
      const badge = await page.locator('#card-arxiv .badge.stale').count();
      const counterStale = await page.locator('#counters .stale, #counters .badge.stale').count();
      // Version 1.3: the arXiv card is inside the collapsed "More data"; open it, then show the card and the counter.
      await page.locator('#more-data > summary').click();
      await page.waitForTimeout(600);
      await page.locator('#card-arxiv').scrollIntoViewIfNeeded();
      await page.locator('#card-arxiv').screenshot({ path: path.join(OUT, 'stale-state.png') });
      await page.locator('#counters').screenshot({ path: path.join(OUT, 'stale-counter.png') });
      report.drill = { arxivStaleBadge: badge, counterStaleMarks: counterStale, consoleErrors: errors };
      if (!badge) problems.push('drill: arXiv card shows no stale badge');
      if (!counterStale) problems.push('drill: the papers counter shows no stale badge');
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
