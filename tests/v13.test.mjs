// Version 1.3: then and now (F1), news order (F3, F8), last successful checks (F6), link preview and
// search-engine text (F5, F7). Expected values are worked out by hand from the saved source samples.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import metr from '../scripts/sources/metr.mjs';
import epochModels from '../scripts/sources/epoch-models.mjs';
import epochBenchmarks from '../scripts/sources/epoch-benchmarks.mjs';
import { thenNow, workMeaning, hardestTest, previewLine, faq, nextYears, shortModel, jsonLd, densityHtml, summaryText } from '../site/js/story.js';
import { pickNews, newsRank, NEWS_LEFT_OUT } from '../site/js/news.js';
import { lastGoodCheck, updatedAt, isStale } from '../site/js/freshness.js';
import { buildChecks, writeChecks } from '../scripts/lib/checks.mjs';
import { staticParts, withSlash } from '../scripts/lib/static-page.mjs';
import { buildFeed } from '../scripts/derive.mjs';
import { ROOT, readYaml } from '../scripts/lib/util.mjs';

const fx = { fixtures: true, out: 'tmp/test-none' };
async function data() {
  const m = metr.parse(await metr.getRaw(fx)).metr_horizon.data;
  const c = epochModels.parse(await epochModels.getRaw(fx), { now: new Date('2026-12-05T00:00:00Z') }).epoch_compute.data;
  const b = epochBenchmarks.parse(await epochBenchmarks.getRaw(fx), { now: new Date('2026-12-05T00:00:00Z') }).epoch_benchmarks.data;
  return { metr: m, compute: c, bench: b };
}

test('F1: plain human units of work, chosen by code', () => {
  assert.equal(workMeaning(2416.33), 'A full work week'); // 40.3 hours >= 40
  assert.equal(workMeaning(2399), 'About 5 workdays'); // 39.98 hours / 8
  assert.equal(workMeaning(3600), 'About 2 work weeks'); // 60 hours / 40 = 1.5
  assert.equal(workMeaning(480), 'A full workday');
  assert.equal(workMeaning(10000), 'A full work month');
  assert.equal(workMeaning(120000), 'A full work year');
  assert.equal(workMeaning(7.1), '7 minutes of work');
  assert.equal(workMeaning(300), 'About 5 hours of work');
  assert.equal(shortModel('GPT-3 175B (davinci)'), 'GPT-3');
  assert.equal(shortModel('GPT-6 Astra'), 'GPT-6 Astra');
});

test('F1: then and now, one series per card, from the saved samples', async () => {
  const D = await data();
  const [work, compute, tests] = thenNow(D);
  // METR newest series: first frontier model GPT-4o (2024-05-13, 7.1 min), newest GPT-6 Astra (2026-09-03, 2,416 min).
  assert.deepEqual([work.before, work.after, work.meaning], [{ when: 'May 2024', value: '7 minutes' }, { when: 'Sep 2026', value: '40 hours' }, 'A full work week']);
  // GPT-3 (3.14e23) = 1 second; GPT-6 Astra (9.4e26) = 2,994 seconds = about 50 minutes; 2,994 rounds to "3,000".
  assert.deepEqual([compute.before.when, compute.after.value, compute.meaning], ['GPT-3 (2020)', '50 minutes', '3,000 times more computing']);
  // The biggest rise from a first score above zero: FrontierMath tiers 1-3, 0.7% (Apr 2024) to 95% (Nov 2026), saturated.
  assert.equal(tests.sub, 'FrontierMath, tiers 1-3');
  assert.deepEqual([tests.before, tests.after.value, tests.meaning], [{ when: 'Apr 2024', value: '0.7%' }, '95%', 'The test is now used up']);
  const h = hardestTest(D.bench);
  assert.ok(h.from.value > 0, 'never starts from a zero score');
  for (const b of D.bench.benchmarks) {
    const first = b.records.find((r) => r.value > 0);
    if (first) assert.ok(b.best.value - first.value <= h.to.value - h.from.value + 1e-12, `${b.id} rises less`);
  }
});

test('F1: three "if this pace continues" years in order, and the preview line', async () => {
  const D = await data();
  const ys = nextYears(D);
  assert.deepEqual(ys.map((y) => y.id), ['workmonth', 'workyear', 'compute100']);
  assert.deepEqual(ys.map((y) => y.year), [2027, 2028, 2029]);
  assert.equal(previewLine(D.metr), '2024: 7 minutes of work. 2026: a full work week.');
  assert.match(summaryText(D), /^AI agents could finish tasks of 7 minutes in May 2024 and 40 hours in September 2026 \(METR\)\. That length doubles about every 110 days\. If this pace continues: AI finishes a month/);
});

test('F7: FAQ answers come from the data and match the structured data exactly', async () => {
  const D = await data();
  const items = faq(D);
  assert.deepEqual(items.map((x) => x.q), ['How fast is AI improving?', 'What is the AI doubling time?', 'When could AI do a month of human work?', 'How much more computing does training AI use now?', 'Where does this data come from?']);
  assert.match(items[1].a, /About 110 days .* \(95% range 63 to 150 days\)/);
  assert.match(items[2].a, /^Around 2027, if this pace continues \(range Feb 2027 to Sep 2027\)\./);
  const ld = jsonLd({ title: 'T', description: 'D', baseUrl: 'https://x.test/', faqItems: items });
  assert.equal(ld[0]['@type'], 'WebSite');
  assert.equal(ld[1]['@type'], 'FAQPage');
  assert.deepEqual(ld[1].mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), items.map((x) => [x.q, x.a]));
});

test('F4: the turning-point strip places ticks on a true time line', () => {
  const now = Date.UTC(2026, 11, 6);
  const svg = densityHtml([{ date: '1950-10' }, { date: '2026-11-24' }], now);
  const xs = [...svg.matchAll(/class="tick" x1="([\d.]+)"/g)].map((m) => Number(m[1]));
  assert.ok(xs[0] > 0 && xs[0] < 15, `1950 near the left (${xs[0]})`);
  assert.ok(xs[1] > 999 && xs[1] <= 1000, `late 2026 at the right (${xs[1]})`);
});

const T = Date.parse('2026-12-06T12:00:00Z');
const item = (id, o) => ({ id, title: id, url: `https://x.test/${id}`, publishedAt: '2026-12-06T00:00:00Z', kind: 'hn', points: 100, ...o });

test('F3: news order: real advances first, then other AI news by points and age; left-out classes stay out', () => {
  const items = [
    item('biz', { points: 5000, impact: { real: false, score: 1, category: 'business' } }),
    item('old-big', { points: 800, publishedAt: '2026-12-04T12:00:00Z', impact: { real: false, score: 1, category: 'other' } }), // 2 days: 800/4 = 200
    item('fresh', { points: 300, impact: { real: false, score: 1, category: 'product' } }), // 12 h: 300 x 0.707 = 212
    item('lab', { kind: 'lab', points: undefined, source: 'OpenAI', impact: { real: false, score: 1, category: 'other' } }), // counts as 100: 70.7
    item('real2', { points: 120, impact: { real: true, score: 2, category: 'research', rule: 'r' } }),
    item('real4', { points: 120, publishedAt: '2026-12-05T00:00:00Z', impact: { real: true, score: 4, category: 'model', rule: 'r' } }),
    ...NEWS_LEFT_OUT.map((c) => item(`x-${c}`, { points: 9000, impact: { real: false, score: 1, category: c } })),
  ];
  const { top, rest } = pickNews(items, T, 12);
  assert.deepEqual(top.map((i) => i.id), ['real4', 'real2', 'fresh', 'old-big', 'lab']);
  assert.ok(Math.abs(newsRank(items[1], T) - 200) < 1e-9);
  assert.ok(Math.abs(newsRank(items[3], T) - 100 * 0.5 ** 0.5) < 1e-9);
  assert.equal(rest.length, items.length - 5);
  assert.ok(rest.every((i) => !top.includes(i)));
  assert.equal(pickNews(items, T, 3).top.length, 3);
});

test('F3: the feed merges a Hacker News copy into the lab post (points kept) and catches reordered titles', () => {
  const cfg = { labPosts: { lookbackDays: 10, maxPerLab: 4 }, maxItems: 30 };
  const now = new Date('2026-12-06T12:00:00Z');
  const labPosts = { data: { items: [{ id: 'l1', title: 'Joint statement from OpenAI and Anthropic on recent advances in cryptography', url: 'https://openai.com/index/joint', source: 'OpenAI', publishedAt: '2026-12-05T09:00:00Z' }] } };
  const hn = { data: { items: [
    { id: 'h1', title: 'Joint statement from Anthropic and OpenAI on recent advances in cryptography', url: 'https://www.anthropic.com/news/joint', points: 1087, discussionUrl: 'https://news.ycombinator.com/item?id=1', site: 'anthropic.com', publishedAt: '2026-12-05T17:00:00Z' },
    { id: 'h2', title: 'Nvidia delays quarterly report', url: 'https://wsj.test/a', points: 214, site: 'wsj.test', publishedAt: '2026-12-04T22:00:00Z' },
  ] } };
  const out = buildFeed(hn, labPosts, cfg, now, {});
  assert.equal(out.length, 2);
  const lab = out.find((i) => i.id === 'l1');
  assert.equal(lab.points, 1087);
  assert.equal(lab.discussionUrl, 'https://news.ycombinator.com/item?id=1');
  assert.equal(out.find((i) => i.id === 'h2').impact.category, 'finance', 'unscored items still get their class');
});

test('F6: "Updated" is the last successful check; stale only when checks fail or stop', () => {
  const ds = { dataset: 'arena', status: 'ok', fetchedAt: '2026-12-01T05:23:00Z', staleAfterHours: 72 };
  const now = Date.parse('2026-12-06T12:00:00Z');
  const ok = buildChecks(null, 'daily', [{ dataset: 'arena', ok: true, status: 'ok' }], new Date('2026-12-06T05:23:00Z'));
  assert.equal(lastGoodCheck('arena', [ok]), '2026-12-06T05:23:00.000Z');
  assert.equal(updatedAt(ds, [ok]), '2026-12-06T05:23:00.000Z', 'nothing new, but checked this morning');
  assert.equal(isStale(ds, [ok], now), false);
  assert.equal(isStale(ds, [], now), true, 'without the status file, the 5-day-old write time is stale');
  // A failed check keeps the last good time and does not make it newer.
  const failed = buildChecks(ok, 'daily', [{ dataset: 'arena', ok: false, status: 'stale' }], new Date('2026-12-07T05:23:00Z'));
  assert.equal(failed.data.datasets.arena.lastOkAt, '2026-12-06T05:23:00.000Z');
  assert.equal(failed.data.datasets.arena.lastRunOk, false);
  assert.equal(failed.status, 'stale');
  assert.equal(isStale({ ...ds, status: 'stale' }, [failed], now), true);
  // Overdue: the last good check is older than the dataset's own limit.
  assert.equal(isStale(ds, [ok], Date.parse('2026-12-09T06:00:00Z')), true);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'checks-'));
  writeChecks(dir, 'hourly', [{ dataset: 'hn', ok: true }], new Date('2026-12-06T12:17:00Z'));
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'checks_hourly.json'), 'utf8'));
  assert.equal(saved.data.datasets.hn.lastOkAt, '2026-12-06T12:17:00.000Z');
});

test('F5, F7: the built page gets its numbers, tags and files from the data and one base address', async () => {
  const D = await data();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'static-'));
  const w = (n, d) => fs.writeFileSync(path.join(dir, `${n}.json`), JSON.stringify({ data: d }));
  w('metr_horizon', D.metr); w('epoch_compute', D.compute); w('epoch_benchmarks', D.bench);
  w('milestones', { items: [{ date: '2026-11-24', title: 'AI designs working proteins', text: 't', url: 'https://x.test/' }] });
  const site = { ...readYaml('config/site.yaml'), baseUrl: 'https://example.org/ai' };
  const p = staticParts(dir, site, new Date('2026-12-06T12:00:00Z'));
  assert.equal(withSlash('https://example.org/ai'), 'https://example.org/ai/');
  assert.equal(p.html.BASE_URL, 'https://example.org/ai/');
  assert.equal(p.html.OG_IMAGE, 'https://example.org/ai/og.png');
  assert.match(p.files['robots.txt'], /Sitemap: https:\/\/example\.org\/ai\/sitemap\.xml/);
  assert.match(p.files['sitemap.xml'], /<loc>https:\/\/example\.org\/ai\/<\/loc>/);
  for (const s of ['40 hours', '7 minutes', '50 minutes', '95%', 'A full work week']) assert.ok(p.html.THEN_NOW.includes(s), s);
  assert.match(p.html.YEARS, /~2027.*~2028.*~2029/s);
  assert.equal(p.html.DOUBLING_DAYS, '110');
  assert.match(p.html.TIMELINE, /AI designs working proteins/);
  assert.match(p.html.NOSCRIPT, /40 hours in September 2026/);
  const ld = JSON.parse(p.html.JSONLD);
  assert.equal(ld[1].mainEntity.length, 5);
  assert.ok(!p.html.JSONLD.includes('<'), 'no "<" inside the script element');
  // The site's own texts for search engines stay within their lengths.
  const cfg = readYaml('config/site.yaml');
  assert.ok(cfg.pageTitle.length <= 65 && /how fast is ai improving/i.test(cfg.pageTitle), cfg.pageTitle);
  assert.ok(cfg.description.length <= 155, `${cfg.description.length} characters`);
  assert.ok(fs.existsSync(path.join(ROOT, 'site', 'og.png')));
  assert.ok(fs.statSync(path.join(ROOT, 'site', 'og.png')).size < 300 * 1024, 'preview image under 300 KB');
});

test('Amendment 3: the base address is the custom domain root over HTTPS, so robots.txt and the sitemap apply', () => {
  const site = readYaml('config/site.yaml');
  const u = new URL(site.baseUrl);
  assert.equal(u.protocol, 'https:');
  assert.equal(u.pathname, '/', 'the site sits at the root of its domain');
  assert.equal(site.baseUrl, 'https://aiprogressvisualized.com/');
});

test('F3: opinion, drama and customer stories stay out of the default news', async () => {
  const { classifyItem } = await import('../site/js/impact.js');
  const c = (title, url = 'https://x.test/a') => classifyItem({ kind: 'news', title, url, nowYear: 2026 }).category;
  assert.equal(c('Anthropic is not living up to its ideals'), 'opinion');
  assert.equal(c('Claude refuses to name the family of its maker'), 'drama');
  assert.equal(c('Sierra completes 3 months of work in 2 days with Codex', 'https://openai.com/business/customer-stories/sierra'), 'marketing');
  assert.equal(c('Welcome Qwen 4: Cutting-edge intelligence on-device'), 'other');
});
