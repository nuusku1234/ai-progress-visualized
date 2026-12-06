// Before/after screenshots for the version 1.3 fixes (F6) and the page height.
// Usage: node scripts/compare-shots.mjs --dist <dir> --prefix before|after [--report-dir reports/v1.3]
// Takes, for the same problem spots on the old and new page:
//   {prefix}-countdown-375.png   the doubling countdown on a 375 px phone (seconds must not be cut off)
//   {prefix}-doubling-390.png    the doubling squares as they first appear on a phone (no large empty box)
//   {prefix}-compute-1440.png    the training-computing chart (no repeated axis labels)
//   {prefix}-impact-1440.png     the impact timeline (score numbers, legend, names on the top dots)
//   {prefix}-rows-1440.png       full desktop page, to spot half-empty rows next to cards
// and prints the total page height at 390 and 1440 px, plus whether the countdown's text is clipped.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { ROOT } from './lib/util.mjs';

const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const DIST = arg('--dist', 'dist');
const PREFIX = arg('--prefix', 'after');
const OUT = path.join(ROOT, arg('--report-dir', path.join('reports', 'v1.3')));
fs.mkdirSync(OUT, { recursive: true });
const PORT = 4191;

const server = spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve.mjs'), String(PORT), DIST], { cwd: ROOT });
await new Promise((resolve) => server.stdout.on('data', (d) => { if (/Serving/.test(String(d))) resolve(); }));
const channel = process.env.PW_CHANNEL === 'chromium' ? undefined : 'msedge';
const browser = await chromium.launch({ channel });
const first = async (page, sels) => { for (const s of sels) if (await page.locator(s).count()) return page.locator(s).first(); return null; };
const out = { prefix: PREFIX, heights: {} };

async function open(width, height, reducedMotion = 'reduce') {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  await page.waitForSelector('html[data-ready="true"]', { timeout: 20000 });
  await page.waitForTimeout(700);
  return { ctx, page };
}

try {
  for (const w of [390, 1440]) {
    const { ctx, page } = await open(w, w === 390 ? 844 : 900);
    out.heights[w] = await page.evaluate(() => document.documentElement.scrollHeight);
    if (w === 1440) {
      await page.screenshot({ path: path.join(OUT, `${PREFIX}-rows-1440.png`), fullPage: true });
      for (const [name, sels] of [['compute', ['#card-compute']], ['impact', ['#card-impact']]]) {
        const el = await first(page, sels);
        if (el) { await el.scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await el.screenshot({ path: path.join(OUT, `${PREFIX}-${name}-1440.png`) }); }
      }
    }
    await ctx.close();
  }
  // The countdown on a 375 px phone.
  {
    const { ctx, page } = await open(375, 812);
    const el = await first(page, ['#countdown', '#counter-doubling']);
    if (el) {
      await el.scrollIntoViewIfNeeded();
      await el.screenshot({ path: path.join(OUT, `${PREFIX}-countdown-375.png`) });
      out.countdownClipped = await el.evaluate((card) => {
        const v = card.querySelector('.c-value, .cd-value');
        return v ? v.scrollWidth > v.clientWidth + 1 : null;
      });
    }
    await ctx.close();
  }
  // The doubling squares as a phone visitor first sees them (motion allowed, before the animation runs).
  {
    const { ctx, page } = await open(390, 844, 'no-preference');
    const el = await first(page, ['#double', '#card-double']);
    if (el) {
      await el.evaluate((n) => window.scrollTo(0, n.getBoundingClientRect().top + window.scrollY - 900));
      await page.waitForTimeout(200);
      await el.screenshot({ path: path.join(OUT, `${PREFIX}-doubling-390.png`) });
    }
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
  fs.writeFileSync(path.join(OUT, `${PREFIX}-shots.json`), JSON.stringify(out, null, 1));
} finally {
  await browser.close();
  server.kill();
}
