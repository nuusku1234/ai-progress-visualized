// Official AI lab blogs (RSS/Atom): recent posts. One failing feed keeps its last good posts.
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { httpGet, readFixture, readYaml, readJsonIfExists, sleep } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';

const KEEP_DAYS = 30;
const MAX_PER_FEED = 20;

export const name = 'labs-rss';
export const datasets = [
  { dataset: 'lab_posts', source: 'Official AI lab blogs (RSS)', sourceUrl: 'https://openai.com/news/', license: 'Titles and links only; posts belong to each lab', staleAfterHours: 4 },
];

export function feedList() {
  const cfg = readYaml('config/labs.yaml');
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return [
    ...cfg.labs.filter((l) => l.feed).map((l) => ({ name: l.name, feed: l.feed, site: l.site, slug: slug(l.name) })),
    ...(cfg.extraFeeds || []).map((l) => ({ name: l.name, feed: l.feed, site: l.site, slug: slug(l.name) })),
  ];
}

export async function getRaw(args) {
  const feeds = feedList();
  const results = [];
  for (const f of feeds) {
    try {
      const xml = args.fixtures ? readFixture(`labs/${f.slug}.xml`) : await httpGet(f.feed);
      results.push({ ...f, xml });
    } catch (e) {
      results.push({ ...f, error: e.message });
    }
    if (!args.fixtures) await sleep(500);
  }
  const prev = readJsonIfExists(path.join(args.out, 'lab_posts.json'));
  return { results, prev };
}

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text' });
const text = (v) => (v && typeof v === 'object' ? v['#text'] ?? '' : v ?? '').toString().trim();

export function parseFeed(body) {
  const doc = xml.parse(body);
  if (doc.rss?.channel) {
    return [].concat(doc.rss.channel.item || []).map((i) => ({
      title: text(i.title),
      url: text(i.link) || text(i.guid),
      publishedAt: i.pubDate ? new Date(text(i.pubDate)).toISOString() : null,
    }));
  }
  if (doc.feed) {
    return [].concat(doc.feed.entry || []).map((e) => {
      const links = [].concat(e.link || []);
      const link = links.find((l) => !l['@rel'] || l['@rel'] === 'alternate') || links[0] || {};
      return { title: text(e.title), url: link['@href'] || '', publishedAt: new Date(text(e.published || e.updated)).toISOString() };
    });
  }
  throw new Error('not an RSS or Atom feed');
}

export function parse(raw, { now = new Date() } = {}) {
  const cutoff = now.getTime() - KEEP_DAYS * 86400000;
  const items = [];
  const feeds = [];
  const failed = [];
  for (const r of raw.results) {
    let posts = null;
    let error = r.error || null;
    if (!error) {
      try {
        posts = parseFeed(r.xml).filter((p) => p.title && p.url && p.publishedAt && !Number.isNaN(Date.parse(p.publishedAt)));
        if (!posts.length) throw new Error('feed has no dated items');
      } catch (e) {
        error = e.message;
      }
    }
    if (error) {
      failed.push(`${r.name}: ${error}`);
      // Keep the last good posts of this feed.
      const old = (raw.prev?.data?.items || []).filter((i) => i.source === r.name);
      items.push(...old);
      feeds.push({ name: r.name, feed: r.feed, ok: false, error: error.slice(0, 200) });
      continue;
    }
    const recent = posts
      .filter((p) => Date.parse(p.publishedAt) >= cutoff && Date.parse(p.publishedAt) <= now.getTime() + 86400000)
      .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1))
      .slice(0, MAX_PER_FEED)
      .map((p) => ({ id: `lab-${p.url}`, title: p.title, url: p.url, source: r.name, site: r.site, publishedAt: p.publishedAt }));
    items.push(...recent);
    feeds.push({ name: r.name, feed: r.feed, ok: true, newest: posts.reduce((m, p) => (p.publishedAt > m ? p.publishedAt : m), '') });
  }
  if (failed.length === raw.results.length) throw new Error(`All lab feeds failed: ${failed.join('; ')}`);
  items.sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
  return {
    lab_posts: {
      dataAsOf: items[0]?.publishedAt || null,
      status: failed.length ? 'stale' : 'ok',
      note: failed.length ? `Some feeds failed (showing their last good posts): ${failed.join('; ')}` : '',
      partialError: failed.length ? failed.join('; ') : undefined,
      data: { feeds, items },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
