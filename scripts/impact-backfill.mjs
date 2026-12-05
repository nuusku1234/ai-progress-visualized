// One-time backfill for the impact timeline (version 1.1, E6): about the last 12 months of news items.
//   node scripts/impact-backfill.mjs [--fixtures] [--out dir] [--days 365]
// Sources, within their terms and limits:
//   - Hacker News, official Algolia search API (public, no key; limit 10,000 requests an hour per IP):
//     one request per week of the period (about 53), one second apart, stories with >= 100 points whose
//     title matches the feed's AI words (config/feed.yaml), up to 1,000 per week.
//   - Official lab feeds (config/labs.yaml): one request each. Feeds keep only their last N posts, so
//     how far back each reaches is recorded.
// Model records (Epoch AI, METR) need no backfill: their data files already hold the whole history.
// Writes the news into data/impact_history.json (its "news" pool) with a note on coverage, then runs
// the derive step, which scores everything (items older than 90 days are scored as final at once).
import path from 'node:path';
import { parseArgs, readYaml, readJsonIfExists, httpGet, readFixture, sleep } from './lib/util.mjs';
import { runDataset } from './lib/dataset.mjs';
import { makeMatcher } from './sources/hn.mjs';
import { feedList, parseFeed } from './sources/labs-rss.mjs';
import { derive, IMPACT_HISTORY_META } from './derive.mjs';

const API = 'https://hn.algolia.com/api/v1/search';
const DAY = 86400000;

async function hnWeek(fromSec, toSec, minPoints, fixtures) {
  if (fixtures) return readFixture('hn/search.json', 'json'); // the same API response shape
  const url = `${API}?tags=story&numericFilters=${encodeURIComponent(`created_at_i>=${fromSec},created_at_i<${toSec},points>=${minPoints}`)}&hitsPerPage=1000`;
  return httpGet(url, { as: 'json' });
}

export async function backfill(args, { now = new Date(), log = console.log } = {}) {
  const days = Number(args.rest.find((a) => /^--days=/.test(a))?.split('=')[1] || 365);
  const cfg = readYaml('config/feed.yaml').hackerNews;
  const isAI = makeMatcher(cfg.terms);
  const start = new Date(now.getTime() - days * DAY);
  const news = [];
  const notes = [];

  // Hacker News, week by week.
  let weeks = 0;
  let checked = 0;
  let full = 0;
  for (let t = start.getTime(); t < now.getTime(); t += 7 * DAY) {
    const json = await hnWeek(Math.floor(t / 1000), Math.floor(Math.min(t + 7 * DAY, now.getTime()) / 1000), cfg.minPoints, args.fixtures);
    weeks++;
    checked += json.hits.length;
    if (json.nbHits > json.hits.length) full++;
    for (const h of json.hits) {
      if (!h.title || (h.points || 0) < cfg.minPoints || !isAI(h.title)) continue;
      news.push({ id: `hn-${h.objectID}`, kind: 'hn', title: h.title, url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`, discussionUrl: `https://news.ycombinator.com/item?id=${h.objectID}`, source: 'Hacker News', date: new Date(h.created_at_i * 1000).toISOString(), points: h.points });
    }
    if (args.fixtures) break;
    await sleep(1000);
  }
  const hnCount = news.length;
  notes.push(`Hacker News: ${weeks} weekly searches, ${checked} stories with at least ${cfg.minPoints} points checked, ${hnCount} about AI${full ? `; ${full} weeks had more than 1,000 such stories and are incomplete` : '; every week complete'}.`);

  // Official lab feeds.
  for (const f of feedList()) {
    try {
      const xml = args.fixtures ? readFixture(`labs/${f.slug}.xml`) : await httpGet(f.feed);
      const posts = parseFeed(xml).filter((p) => p.title && p.url && p.publishedAt && Date.parse(p.publishedAt) >= start.getTime() && Date.parse(p.publishedAt) <= now.getTime());
      const all = parseFeed(xml).filter((p) => p.publishedAt).map((p) => p.publishedAt).sort();
      for (const p of posts) news.push({ id: `lab-${p.url}`, kind: 'lab', title: p.title, url: p.url, source: f.name, date: p.publishedAt });
      const oldest = all[0]?.slice(0, 10);
      notes.push(`${f.name}: ${posts.length} posts; the feed reaches back to ${oldest || 'unknown'}${oldest && oldest > start.toISOString().slice(0, 10) ? ' (shorter than the period)' : ''}.`);
    } catch (e) {
      notes.push(`${f.name}: feed failed (${e.message}); no posts.`);
    }
    if (!args.fixtures) await sleep(500);
  }
  notes.push('Labs without a feed (Anthropic, Meta, xAI, DeepSeek, Qwen) appear only through Epoch AI and METR records and Hacker News.');

  const histPath = path.join(args.out, 'impact_history.json');
  const prev = readJsonIfExists(histPath);
  const byId = new Map((prev?.data?.news || []).map((n) => [n.id, n]));
  for (const n of news) if (!byId.has(n.id)) byId.set(n.id, n);
  const info = { ranAt: now.toISOString(), from: start.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10), hnStories: hnCount, labPosts: news.length - hnCount, fixtures: !!args.fixtures, notes };
  await runDataset(args.out, IMPACT_HISTORY_META, async () => ({
    dataAsOf: now.toISOString().slice(0, 10),
    data: { news: [...byId.values()].sort((a, b) => (a.date < b.date ? -1 : 1)), finals: prev?.data?.finals || [], provisional: prev?.data?.provisional || {}, backfill: info },
  }), { log, now });
  log(notes.join('\n'));
  return derive(args, { log, now });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.dirname, 'impact-backfill.mjs')) {
  backfill(parseArgs()).then((rs) => {
    process.exitCode = rs.every((r) => r.ok) ? 0 : 1;
  });
}
