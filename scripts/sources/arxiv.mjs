// arXiv: how many new AI papers (cs.AI, cs.LG, cs.CL) were announced today and submitted this week.
// "Today" follows arXiv's announcement schedule (Sunday-Thursday evenings US Eastern; none on weekends).
// Each paper is counted once, even when it is listed in several of the three categories.
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { httpGet, readFixture, readJsonIfExists, sleep } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';

const CATS = ['cs.AI', 'cs.LG', 'cs.CL'];
const RSS = `https://rss.arxiv.org/rss/${CATS.join('+')}`;
const API = 'https://export.arxiv.org/api/query';
const HISTORY_DAYS = 60;

export const name = 'arxiv';
export const datasets = [
  { dataset: 'arxiv', source: 'arXiv (RSS and API)', sourceUrl: 'https://arxiv.org/list/cs.AI/new', license: 'Metadata is free to use (CC0); thank you to arXiv for use of its open access interoperability', staleAfterHours: 6 },
];

function ymd(d) {
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

export function weekQuery(now) {
  const from = new Date(now.getTime() - 7 * 86400000);
  const cats = CATS.map((c) => `cat:${c}`).join(' OR ');
  return `${API}?search_query=${encodeURIComponent(`(${cats}) AND submittedDate:[${ymd(from)}0000 TO ${ymd(now)}2359]`)}&max_results=1`; // max_results=0 returns HTTP 500 (seen 2026-12-04); one entry is enough to read totalResults.
}

export async function getRaw(args, now = new Date()) {
  const prev = readJsonIfExists(path.join(args.out, 'arxiv.json'));
  if (args.fixtures) return { rss: readFixture('arxiv/rss.xml'), api: readFixture('arxiv/api.xml'), prev, weekFrom: '2026-11-27', weekTo: '2026-12-04' };
  const rss = await httpGet(RSS);
  await sleep(3500); // arXiv asks for at most one request every 3 seconds.
  const api = await httpGet(weekQuery(now));
  return { rss, api, prev, weekFrom: new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10), weekTo: now.toISOString().slice(0, 10) };
}

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text' });

export function countAnnounced(rssText) {
  const doc = xml.parse(rssText);
  const ch = doc.rss?.channel;
  if (!ch) throw new Error('arXiv RSS has an unexpected format');
  const items = [].concat(ch.item || []);
  const ids = new Set();
  const byType = {};
  for (const it of items) {
    const type = String(it['arxiv:announce_type'] ?? '').trim();
    byType[type] = (byType[type] || 0) + 1;
    // New papers and papers cross-listed into these categories; replacements are old papers.
    if (type !== 'new' && type !== 'cross') continue;
    const m = String(it.link || '').match(/abs\/([^v\s]+)/);
    if (m) ids.add(m[1]);
  }
  const announced = ch.pubDate ? new Date(ch.pubDate).toISOString().slice(0, 10) : null;
  // The pubDate is midnight US Eastern; take its calendar date in New York.
  const announcedDate = ch.pubDate ? String(ch.pubDate).match(/\d{1,2} \w{3} \d{4}/)?.[0] : null;
  const date = announcedDate ? new Date(`${announcedDate} 12:00 UTC`).toISOString().slice(0, 10) : announced;
  return { date, count: ids.size, byType };
}

export function parseWeek(apiText) {
  const m = apiText.match(/<opensearch:totalResults[^>]*>(\d+)</);
  if (!m) throw new Error('arXiv API answer has no total');
  return Number(m[1]);
}

export function parse(raw) {
  const today = countAnnounced(raw.rss);
  const weekSubmitted = parseWeek(raw.api);
  const history = { ...(raw.prev?.data?.history || {}) };
  if (today.date && today.count > 0) history[today.date] = today.count;
  const keep = Object.keys(history).sort().slice(-HISTORY_DAYS);
  const trimmed = Object.fromEntries(keep.map((k) => [k, history[k]]));
  // Version 1.2 (F8): arXiv announces nothing on weekends and holidays, and its feed then lists 0 papers.
  // A 0 is never the headline: the latest announcement stays the last day that had papers.
  let latest = today;
  if (!(today.count > 0)) {
    const last = Object.keys(trimmed).sort().pop();
    if (last) latest = { date: last, count: trimmed[last], byType: {}, quietDay: today.date };
  }
  return {
    arxiv: {
      dataAsOf: latest.date,
      data: {
        categories: CATS,
        latestAnnouncement: latest,
        weekSubmitted: { from: raw.weekFrom, to: raw.weekTo, count: weekSubmitted },
        history: trimmed,
      },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
