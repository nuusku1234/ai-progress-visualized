// Version 1.4: five categories (G1), the live strip (G2), news by time period (G3). Expected values are worked
// out by hand from the small inputs below.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { newsForPeriod, newSince, PERIODS, DEFAULT_PERIOD, NEWS_LEFT_OUT } from '../site/js/news.js';
import { buildNewsArchive, NEWS_ARCHIVE_DAYS } from '../scripts/derive.mjs';
import { validateDataset } from '../scripts/lib/dataset.mjs';
import { timelineHtml } from '../site/js/story.js';
import { chipRate, counterValues } from '../site/js/speed.js';
import { ROOT } from '../scripts/lib/util.mjs';

const NOW = Date.parse('2026-12-06T12:00:00Z');
const H = 3600e3;
const D = 24 * H;
const iso = (ms) => new Date(ms).toISOString();
const entry = (o) => ({ source: 'x.org', kind: 'hn', url: `https://x.org/${o.title.replace(/\W+/g, '-')}`, score: 1, category: 'other', event: o.title, ...o });

test('G3: six periods, Today by default, in the order the brief gives', () => {
  assert.deepEqual(PERIODS.map((p) => p.label), ['Last hour', 'Today', '7 days', '30 days', '3 months', 'Year']);
  assert.equal(DEFAULT_PERIOD, 'today');
  assert.deepEqual(PERIODS.map((p) => p.order), ['newest', 'newest', 'newest', 'biggest', 'biggest', 'biggest']);
});

test('G3: short periods list the newest first and keep business, drama, opinion and marketing out of the default list', () => {
  const archive = { headlinesFrom: '2026-09-08', items: [
    entry({ title: 'Older real advance', at: iso(NOW - 20 * H), score: 5, category: 'model' }),
    entry({ title: 'Newest tool', at: iso(NOW - 2 * H) }),
    entry({ title: 'Lab raises money', at: iso(NOW - 1 * H), category: 'business' }),
    entry({ title: 'Just now', at: iso(NOW - 10 * 60e3), category: 'research', score: 3 }),
    entry({ title: 'Two days old', at: iso(NOW - 2 * D) }),
  ] };
  const hour = newsForPeriod(archive, 'hour', NOW);
  assert.deepEqual(hour.top.map((i) => i.title), ['Just now']);
  const today = newsForPeriod(archive, 'today', NOW);
  // Newest first, the real advance is not lifted to the top; the business story is only under "Show all news".
  assert.deepEqual(today.top.map((i) => i.title), ['Just now', 'Newest tool', 'Older real advance']);
  assert.deepEqual(today.rest.map((i) => i.title), ['Lab raises money']);
  assert.equal(today.total, 4);
  assert.equal(newsForPeriod(archive, 'week', NOW).top.length, 4);
  for (const id of NEWS_LEFT_OUT) assert.ok(!newsForPeriod({ items: [entry({ title: 't', at: iso(NOW - H), category: id })] }, 'today', NOW).top.length, id);
});

test('G3: an empty period is empty (the page says so plainly)', () => {
  const r = newsForPeriod({ items: [entry({ title: 'Yesterday', at: iso(NOW - 30 * H) })] }, 'hour', NOW);
  assert.equal(r.top.length, 0);
  assert.equal(r.period.empty, 'Nothing new in the last hour yet.');
  assert.equal(newsForPeriod({ items: [] }, 'today', NOW).period.empty, 'Nothing new today yet.');
});

test('G3: long periods list the biggest events first, one entry per event, the lab post speaking for it', () => {
  const archive = { headlinesFrom: '2026-09-08', items: [
    entry({ title: 'Model launch thread', at: iso(NOW - 3 * D), score: 5, category: 'model', event: 'm1', points: 900 }),
    entry({ title: 'Introducing the model', kind: 'lab', source: 'Lab', at: iso(NOW - 4 * D), score: 5, category: 'model', event: 'm1' }),
    entry({ title: 'Small tool', at: iso(NOW - 1 * D), score: 2, event: 't1' }),
    entry({ title: 'Research result', at: iso(NOW - 10 * D), score: 5, category: 'research', event: 'r1' }),
    entry({ title: 'Big drama', at: iso(NOW - 2 * D), score: 4, category: 'drama', event: 'd1' }),
    entry({ title: 'Too old for 30 days', at: '2026-10-01', score: 6, category: 'model', event: 'o1' }),
  ] };
  const m = newsForPeriod(archive, 'month', NOW);
  // Score 5 twice: the newer event first. The model event is shown once, by its lab post.
  assert.deepEqual(m.top.map((i) => i.title), ['Introducing the model', 'Research result', 'Small tool']);
  // "Show all news" has everything else in the period: the drama story and the second entry of the model event.
  assert.deepEqual(m.rest.map((i) => i.title).sort(), ['Big drama', 'Model launch thread']);
  const q = newsForPeriod(archive, 'quarter', NOW);
  assert.equal(q.top[0].title, 'Too old for 30 days');
  assert.equal(q.note, null, 'three months fit inside the kept headlines (90 days, with two days of slack)');
});

test('G3: a period reaching back before the kept headlines is labelled', () => {
  const r = newsForPeriod({ headlinesFrom: '2026-09-08', items: [] }, 'year', NOW);
  assert.deepEqual(r.note, { before: '2026-09-08' });
  assert.equal(newsForPeriod({ headlinesFrom: '2026-09-08', items: [] }, 'month', NOW).note, null);
});

test('G3: "since your last visit" counts only stories the default lists can show', () => {
  const archive = { items: [
    entry({ title: 'a', at: iso(NOW - 2 * H) }),
    entry({ title: 'b', at: iso(NOW - 3 * H), category: 'opinion' }),
    entry({ title: 'c', at: iso(NOW - 30 * H) }),
  ] };
  assert.equal(newSince(archive, NOW - 5 * H, NOW), 1);
});

test('G3: the news archive merges a Hacker News copy into its lab post, keeps scores, and adds older final items', () => {
  const now = new Date(NOW);
  const news = [
    { id: 'lab-https://lab.ai/new-model', kind: 'lab', title: 'Introducing Model X', url: 'https://lab.ai/new-model', source: 'Lab AI', date: iso(NOW - 2 * D) },
    { id: 'hn-1', kind: 'hn', title: 'Introducing Model X', url: 'https://www.lab.ai/new-model/', discussionUrl: 'https://news.ycombinator.com/item?id=1', source: 'Hacker News', date: iso(NOW - 2 * D + H), points: 640 },
    { id: 'hn-2', kind: 'hn', title: 'A funding round', url: 'https://news.example.com/round', discussionUrl: 'https://news.ycombinator.com/item?id=2', source: 'Hacker News', date: iso(NOW - 5 * H), points: 150 },
  ];
  const items = [
    { id: 'model:model x', date: '2026-12-04', title: 'Introducing Model X', url: 'https://lab.ai/new-model', org: 'Lab AI', newsIds: ['lab-https://lab.ai/new-model', 'hn-1'], score: 4, category: 'model', final: false },
    { id: 'hn-2', date: '2026-12-06', title: 'A funding round', url: 'https://news.example.com/round', newsIds: ['hn-2'], score: 1, category: 'business', final: false },
    { id: 'model:old one', date: '2026-03-02', title: 'Old One (Lab B)', url: 'https://epoch.ai/data/ai-models', org: 'Lab B', discussionUrl: 'https://news.ycombinator.com/item?id=3', newsIds: [], score: 5, category: 'model', final: true, parts: [{ label: '812 points on Hacker News', points: 0.5 }] },
    { id: 'hn-old', date: '2025-11-01', title: 'Too old', url: 'https://old.example.com', newsIds: [], score: 3, category: 'other', final: true },
  ];
  const newsIndex = {
    'lab-https://lab.ai/new-model': { score: 4, category: 'model', itemId: 'model:model x', final: false },
    'hn-1': { score: 4, category: 'model', itemId: 'model:model x', final: false },
    'hn-2': { score: 1, category: 'business', itemId: 'hn-2', final: false },
  };
  const a = buildNewsArchive({ news, items, newsIndex }, now);
  assert.equal(a.from, '2025-12-06');
  assert.equal(NEWS_ARCHIVE_DAYS, 365);
  assert.equal(a.headlinesFrom, '2026-12-04');
  assert.deepEqual(a.items.map((i) => i.title), ['A funding round', 'Introducing Model X', 'Old One (Lab B)']);
  const lab = a.items[1];
  assert.deepEqual([lab.kind, lab.source, lab.points, lab.hn, lab.score, lab.category], ['lab', 'Lab AI', 640, 1, 4, 'model']);
  const old = a.items[2];
  assert.deepEqual([old.kind, old.source, old.points, old.hn, old.score, old.final, old.at], ['records', 'Epoch AI records', 812, 3, 5, true, '2026-03-02']);
  assert.equal(a.items[0].source, 'news.example.com');
  assert.notEqual(a.items[1].event, a.items[2].event);
  // The file passes its schema.
  assert.ok(validateDataset({ dataset: 'news', source: 'Test', sourceUrl: 'https://news.ycombinator.com/', license: 'Titles and links only', fetchedAt: iso(NOW), dataAsOf: a.items[0].at, status: 'ok', note: '', staleAfterHours: 4, data: a }));
});

test('G1: the turning-point row shows the newest 12 after an "earlier" button; the static HTML keeps them all', () => {
  const items = Array.from({ length: 15 }, (_, i) => ({ date: `20${10 + i}-01-01`, title: `T${i}` }));
  const short = timelineHtml(items, () => false, { recent: 12 });
  assert.match(short, /data-earlier="3"/);
  assert.match(short, /3 earlier/);
  assert.equal((short.match(/data-i=/g) || []).length, 12);
  assert.match(short, /data-i="3"/); // indexes still point into the full list
  assert.equal((timelineHtml(items).match(/data-i=/g) || []).length, 15);
  assert.doesNotMatch(timelineHtml(items.slice(0, 5), () => false, { recent: 12 }), /earlier/);
});

test('G1: five categories in order, each with a divider, and a bar that links to each', () => {
  const html = fs.readFileSync(path.join(ROOT, 'site', 'index.html'), 'utf8');
  const ids = [...html.matchAll(/<section class="cat cat-(\d)" id="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(ids, [['1', 'cat-big'], ['2', 'cat-advances'], ['3', 'cat-abilities'], ['4', 'cat-computing'], ['5', 'cat-next']]);
  const titles = [...html.matchAll(/<h2 id="cat-[a-z]+-h"><span class="cat-num mono">(\d\d)<\/span><span class="cat-dot" aria-hidden="true">·<\/span> ([^<]+)<\/h2>/g)].map((m) => `${m[1]} · ${m[2]}`);
  assert.deepEqual(titles, ['01 · The big picture', '02 · Latest advances', '03 · What AI can do', '04 · Computing power and chips', '05 · What happens next']);
  assert.equal((html.match(/class="cat-say"/g) || []).length, 5);
  assert.equal((html.match(/class="cat-icon"/g) || []).length, 5);
  const bar = [...html.matchAll(/<a class="cat-\d" href="#([^"]+)" data-cat="\1"><span class="cb-num mono">\d\d<\/span> ([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(bar, [['cat-big', 'Big picture'], ['cat-advances', 'Advances'], ['cat-abilities', 'Abilities'], ['cat-computing', 'Computing'], ['cat-next', 'Next']]);
  assert.doesNotMatch(html, /more-data|More data/);
  assert.match(html, /href="#news"/);
  assert.match(html, /id="news"/);
  // Where each card now lives.
  const at = (id) => html.indexOf(`id="${id}"`);
  const order = ['then-now', 'strip', 'card-double', 'news', 'card-impact', 'card-milestones', 'card-labs', 'card-arxiv', 'card-metr', 'card-bench', 'card-eci', 'card-arena', 'card-compute', 'card-capacity', 'card-dc', 'card-projections', 'card-predictions', 'card-experts'];
  for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) < at(order[i]), `${order[i - 1]} before ${order[i]}`);
  assert.ok(at('strip') > at('cat-big') && at('strip') < at('cat-advances'));
  assert.ok(at('card-eci') > at('cat-abilities') && at('card-dc') > at('cat-computing') && at('card-experts') > at('cat-next'));
});

test('G2: the live strip has four numbers with plain labels of 6 to 10 words', () => {
  const html = fs.readFileSync(path.join(ROOT, 'site', 'index.html'), 'utf8');
  const strip = html.slice(html.indexOf('id="strip"'), html.indexOf('id="card-double"'));
  const labels = [...strip.matchAll(/<p class="c-label">([^<]+)<\/p>/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['AI chips sold since you opened this page', 'New AI research papers so far today', "until AI's work length doubles again", 'How close to the singularity? Just for fun']);
  for (const l of labels) { const n = l.split(/\s+/).length; assert.ok(n >= 6 && n <= 10, `${l}: ${n} words`); }
  assert.equal((strip.match(/<summary>How we know<\/summary>/g) || []).length, 4);
});

test('G2: chips since the page opened, at last year\'s pace', () => {
  // 4 quarters: 10,000,000 more chips in 365 days -> 0.317 a second; 60 seconds after opening -> 19.
  const cap = { quarters: [['2025-06-30', 0], ['2025-09-30', 1e6], ['2025-12-31', 3e6], ['2026-03-31', 6e6], ['2026-06-30', 1e7]].map(([date, total]) => ({ date, total })) };
  const r = chipRate(cap);
  assert.equal(r.days, 365);
  assert.equal(Math.floor(counterValues({ chips: r }, NOW + 60e3, NOW).chipsSinceOpen), 19);
  assert.equal(counterValues({ chips: r }, NOW, NOW).chipsSinceOpen, 0);
});
