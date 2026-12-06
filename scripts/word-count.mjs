// Visible word count of the built page (version 1.2 writing rule: cut visible text by two thirds).
// "Visible" = the page's rendered text (innerText) at a 1440 px desktop width with every "How we know"
// section closed, as a first-time visitor sees it. Chart canvases have no text, so axis labels are not counted.
// Version 1.3 (F8): news items (publishers' headlines, source and age) are not counted; they change every hour.
// Usage: node scripts/word-count.mjs [--dist dist] [--json out.json]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { ROOT } from './lib/util.mjs';

const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const DIST = arg('--dist', 'dist');
const OUT = arg('--json', null);
const PORT = 4190;

const server = spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve.mjs'), String(PORT), DIST], { cwd: ROOT });
await new Promise((resolve) => server.stdout.on('data', (d) => { if (/Serving/.test(String(d))) resolve(); }));
const channel = process.env.PW_CHANNEL === 'chromium' ? undefined : 'msedge';
const browser = await chromium.launch({ channel });
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
  await page.waitForSelector('html[data-ready="true"]', { timeout: 20000 });
  await page.waitForTimeout(500);
  const result = await page.evaluate(() => {
    const words = (s) => (s.match(/[A-Za-z0-9][\w'’.,×%–-]*/g) || []).length;
    const newsWords = (el) => [...el.querySelectorAll('.feed > li')].filter((li) => li.offsetParent !== null).reduce((n, li) => n + words(li.innerText), 0);
    const parts = [...document.querySelectorAll('body > header, main > section, body > footer')].map((el) => ({
      id: el.id || el.tagName.toLowerCase(),
      words: words(el.innerText) - newsWords(el),
    }));
    // Version 1.2 writing rules: card titles at most 8 words, the visible sentence at most 20 words,
    // and none of the words ordinary readers do not know.
    const visible = (el) => el && el.offsetParent !== null;
    const titles = [...document.querySelectorAll('h3, .tn-meaning, .more-title')].filter(visible).map((el) => ({ text: el.innerText.trim(), words: words(el.innerText) })).filter((t) => t.words > 0);
    const counterLabels = [...document.querySelectorAll('.c-label')].filter(visible).map((el) => ({ text: el.innerText.trim(), words: words(el.innerText) }));
    const leads = [...document.querySelectorAll('.lead')].filter(visible).map((el) => ({ text: el.innerText.trim(), words: words(el.innerText) })).filter((t) => t.words > 0);
    const banned = ['FLOP', 'H100-equivalent', 'H100', 'TH1.1', 'TH2', 'log', 'logarithmic', 'extrapolation', 'composite', 'benchmark', 'benchmarks', 'index', 'provisional', 'notable'];
    const text = document.body.innerText;
    const esc = (w) => w.replace(/[.+]/g, (c) => `\\${c}`);
    const found = banned.filter((w) => new RegExp(`(^|[^A-Za-z0-9_.])${esc(w)}($|[^A-Za-z0-9_])`, 'i').test(text));
    const lines = [...document.querySelectorAll('.cd-line, .cd-label, .tn-meaning, .proj-what')].filter(visible).map((el) => ({ text: el.innerText.trim(), words: words(el.innerText) }));
    return { total: words(text) - newsWords(document.body), news: newsWords(document.body), parts, titles, counterLabels, leads: [...leads, ...lines], found };
  });
  const longTitles = result.titles.filter((t) => t.words > 8);
  const longLeads = result.leads.filter((t) => t.words > 20);
  const badCounters = result.counterLabels.filter((t) => t.words < 6 || t.words > 10);
  console.log(`Counter labels outside 6 to 10 words: ${badCounters.length ? badCounters.map((t) => `"${t.text}" (${t.words})`).join('; ') : 'none'}`);
  console.log(`Titles over 8 words: ${longTitles.length ? longTitles.map((t) => `"${t.text}" (${t.words})`).join('; ') : 'none'}`);
  console.log(`Sentences over 20 words: ${longLeads.length ? longLeads.map((t) => `"${t.text}" (${t.words})`).join('; ') : 'none'}`);
  console.log(`Banned words in visible text: ${result.found.length ? result.found.join(', ') : 'none'}`);
  console.log(`Visible words: ${result.total} (plus ${result.news} in news headlines, not counted)`);
  for (const p of result.parts) console.log(`  ${p.id.padEnd(16)} ${p.words}`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
} finally {
  await browser.close();
  server.kill();
}
