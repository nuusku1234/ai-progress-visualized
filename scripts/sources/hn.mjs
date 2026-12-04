// Hacker News (via the official Algolia search API): popular recent stories about AI.
import { httpGet, readFixture, readYaml } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';

const API = 'https://hn.algolia.com/api/v1/search';

export const name = 'hn';
export const datasets = [
  { dataset: 'hn', source: 'Hacker News (Algolia API)', sourceUrl: 'https://news.ycombinator.com/', license: 'Public API; titles and links only', staleAfterHours: 4 },
];

export async function getRaw(args) {
  const cfg = readYaml('config/feed.yaml').hackerNews;
  if (args.fixtures) return { cfg, json: readFixture('hn/search.json', 'json') };
  const since = Math.floor(Date.now() / 1000) - cfg.lookbackHours * 3600;
  const url = `${API}?tags=story&numericFilters=${encodeURIComponent(`created_at_i>${since},points>=${cfg.minPoints}`)}&hitsPerPage=300`;
  return { cfg, json: await httpGet(url, { as: 'json' }) };
}

export function makeMatcher(terms) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Whole-word match, so "AI" does not match "said" or "Taiwan".
  const re = new RegExp(`(^|[^A-Za-z0-9])(${terms.map(esc).join('|')})(?=$|[^A-Za-z0-9])`, 'i');
  return (title) => re.test(title);
}

export function parse(raw) {
  const { cfg, json } = raw;
  if (!json || !Array.isArray(json.hits)) throw new Error('Hacker News API returned an unexpected format');
  const isAI = makeMatcher(cfg.terms);
  const items = json.hits
    .filter((h) => h.title && (h.points || 0) >= cfg.minPoints && isAI(h.title))
    .map((h) => ({
      id: `hn-${h.objectID}`,
      title: h.title,
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      discussionUrl: `https://news.ycombinator.com/item?id=${h.objectID}`,
      source: 'Hacker News',
      site: h.url ? new URL(h.url).hostname.replace(/^www\./, '') : 'news.ycombinator.com',
      points: h.points,
      comments: h.num_comments || 0,
      publishedAt: new Date(h.created_at_i * 1000).toISOString(),
    }))
    .sort((a, b) => b.points - a.points);
  const newest = items.reduce((m, i) => (i.publishedAt > m ? i.publishedAt : m), '');
  return {
    hn: {
      dataAsOf: newest || null,
      note: `Stories from the last ${cfg.lookbackHours} hours with at least ${cfg.minPoints} points whose title mentions AI.`,
      data: { checked: json.hits.length, items },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
