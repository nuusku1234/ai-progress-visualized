// Builds the derived data files from the fetched ones (no network):
//   feed.json          Hacker News + official lab posts, deduplicated
//   lab_releases.json  latest model per major lab, with the source that dated it
//   milestones.json    from content/milestones.yaml (owner-editable)
//   predictions.json   from content/predictions.yaml (owner-editable)
//   meter.json         the playful "singularity meter"
//   impact.json        estimated impact (automatic), scored items for the page (version 1.1, E6)
//   impact_history.json  what the impact scores need to remember (news pool, final scores); not loaded by the page
//   news.json          version 1.4 (G3): the news archive behind the page's time filters (about a year)
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs, readYaml, readJsonIfExists, normalizeUrl } from './lib/util.mjs';
import { runDataset } from './lib/dataset.mjs';
import { meterComponents, meterValue } from '../site/js/trends.js';
import { scoreImpact } from './lib/impact.mjs';
import { classifyItem } from '../site/js/impact.js';

export const IMPACT_HISTORY_META = { dataset: 'impact_history', source: 'Computed from Epoch AI, METR, Hacker News and official lab blogs', sourceUrl: 'https://epoch.ai/data/ai-models', license: 'Titles and links only; Epoch AI data CC BY 4.0', staleAfterHours: 72 };
const IMPACT_META = { dataset: 'impact', source: 'Computed from Epoch AI, METR, Hacker News and official lab blogs', sourceUrl: 'https://epoch.ai/data/ai-models', license: 'Titles and links only; Epoch AI data CC BY 4.0', staleAfterHours: 72 };

const NEWS_META = { dataset: 'news', source: 'Hacker News and official lab blogs, scored by this site', sourceUrl: 'https://news.ycombinator.com/', license: 'Titles and links only', staleAfterHours: 4 };

const DAY = 86400000;

function load(dir, name) {
  return readJsonIfExists(path.join(dir, `${name}.json`));
}

function inputStatus(...files) {
  const bad = files.filter((f) => !f || f.status !== 'ok');
  return bad.length ? { status: 'stale', note: `Built from inputs that are not fresh: ${bad.map((f) => (f ? f.dataset : 'missing file')).join(', ')}` } : { status: 'ok', note: '' };
}

const titleKey = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 70);

/**
 * Version 1.2 (F6): each item carries the impact score and class of the impact item it belongs to
 * (newsIndex from scoreImpact), and the list is sorted by that score, then by recency. The page shows the
 * top items that are real advances first and the rest behind "Show all news".
 */
export function buildFeed(hn, labPosts, cfg, now = new Date(), newsIndex = {}) {
  const labCutoff = now.getTime() - cfg.labPosts.lookbackDays * DAY;
  const perLab = {};
  const labs = (labPosts?.data?.items || [])
    .filter((i) => Date.parse(i.publishedAt) >= labCutoff)
    .filter((i) => (perLab[i.source] = (perLab[i.source] || 0) + 1) <= cfg.labPosts.maxPerLab)
    .map((i) => ({ ...i, kind: 'lab' }));
  const stories = (hn?.data?.items || []).map((i) => ({ ...i, kind: 'hn' }));
  const seenUrl = new Map();
  const seenTitle = new Map();
  const seenWords = new Map();
  const out = [];
  // Version 1.3: the same words in another order ("Anthropic and OpenAI" / "OpenAI and Anthropic") are the same story.
  const wordsKey = (t) => [...new Set(titleKey(t).split(' '))].sort().join(' ');
  // Official posts first, so a Hacker News link to the same post is the one dropped; its points and
  // discussion link are kept on the official post (version 1.3), so the news order can use them.
  for (const it of [...labs, ...stories]) {
    const u = normalizeUrl(it.url);
    const t = titleKey(it.title);
    const w = wordsKey(it.title);
    const dup = seenUrl.get(u) || seenTitle.get(t) || seenWords.get(w);
    if (dup) {
      if (it.kind === 'hn' && dup.kind === 'lab' && !dup.points) Object.assign(dup, { points: it.points, discussionUrl: it.discussionUrl });
      continue;
    }
    const copy = { ...it };
    seenUrl.set(u, copy);
    seenTitle.set(t, copy);
    seenWords.set(w, copy);
    out.push(copy);
  }
  const nowYear = now.getUTCFullYear();
  const withImpact = out.map((it) => {
    const x = newsIndex[it.id];
    // Each item's class (version 1.3): from the impact item it belongs to, else from the same published rules.
    const c = x ? null : classifyItem({ kind: 'news', title: it.title, url: it.url, labPost: it.kind === 'lab', hnPoints: it.points || 0, nowYear });
    return { ...it, impact: x
      ? { score: x.score, real: x.category === 'model' || x.category === 'research', rule: x.rule, category: x.category }
      : { score: 1, real: false, rule: 'Not scored yet', category: c.category } };
  });
  withImpact.sort((a, b) => b.impact.score - a.impact.score || (a.publishedAt < b.publishedAt ? 1 : -1));
  return withImpact.slice(0, cfg.maxItems);
}

/**
 * Version 1.4 (G3): the news archive behind the time filters (Last hour … Year), news.json.
 * Two parts, both scored with the same impact rules as the timeline:
 *   1. every headline still in the impact history's news pool (official lab posts and Hacker News stories with
 *      at least 100 points; the pool keeps a headline while its item is less than 90 days old), deduplicated as
 *      in the feed (a Hacker News link to a lab post is one entry, with its points);
 *   2. older items, from the final scores (the history keeps only items scoring 2 or more after 90 days), one
 *      entry each. A model known only from Epoch AI's or METR's records links to Epoch AI's model data.
 * Each entry carries the score and class of the impact item ("event") it belongs to, so the page can show one
 * entry per event in the long periods. Titles and links only, as in the feed.
 */
const EPOCH_MODELS = 'https://epoch.ai/data/ai-models';
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const hnId = (u) => Number(String(u || '').match(/[?&]id=(\d+)/)?.[1]) || undefined;
const eventKey = (id) => createHash('sha1').update(String(id)).digest('base64url').slice(0, 8);
export const NEWS_ARCHIVE_DAYS = 365;

export function buildNewsArchive({ news = [], items = [], newsIndex = {} }, now = new Date()) {
  const from = new Date(now.getTime() - NEWS_ARCHIVE_DAYS * DAY).toISOString().slice(0, 10);
  const day = (d) => String(d).slice(0, 10);
  const pool = news.filter((n) => day(n.date) >= from);
  const inPool = new Set(pool.map((n) => n.id));
  const labs = pool.filter((n) => n.kind === 'lab').sort((a, b) => (a.date < b.date ? 1 : -1));
  const stories = pool.filter((n) => n.kind === 'hn').sort((a, b) => (b.points || 0) - (a.points || 0));
  const seen = [new Map(), new Map(), new Map()];
  const wordsKey = (t) => [...new Set(titleKey(t).split(' '))].sort().join(' ');
  const out = [];
  const covered = new Set();
  const nowYear = now.getUTCFullYear();
  for (const n of [...labs, ...stories]) {
    const keys = [normalizeUrl(n.url), titleKey(n.title), wordsKey(n.title)];
    const dup = keys.map((k, i) => seen[i].get(k)).find(Boolean);
    if (dup) {
      // A Hacker News copy of a post already listed: keep its points and discussion on that entry.
      if (n.kind === 'hn' && !dup.points) Object.assign(dup, { points: n.points, hn: hnId(n.discussionUrl) });
      continue;
    }
    const x = newsIndex[n.id];
    const c = x ? null : classifyItem({ kind: 'news', title: n.title, url: n.url, labPost: n.kind === 'lab', hnPoints: n.points || 0, nowYear });
    const e = {
      title: n.title, url: n.url, source: n.kind === 'lab' ? n.source : host(n.url) || 'Hacker News', kind: n.kind, at: n.date,
      ...(n.points ? { points: n.points } : {}), ...(hnId(n.discussionUrl) ? { hn: hnId(n.discussionUrl) } : {}),
      score: x ? x.score : 1, category: x ? x.category : c.category, ...(x?.final ? { final: true } : {}), event: eventKey(x ? x.itemId : n.id),
    };
    keys.forEach((k, i) => seen[i].set(k, e));
    if (x) covered.add(x.itemId);
    out.push(e);
  }
  // Items whose headlines are no longer in the pool (final ones), or that never had one (records only).
  for (const i of items) {
    if (covered.has(i.id) || i.date < from || (i.newsIds || []).some((id) => inPool.has(id))) continue;
    const pts = Number((i.parts || []).find((p) => / points on Hacker News$/.test(p.label))?.label.match(/^(\d+)/)?.[1]) || 0;
    const records = !i.url || i.url === EPOCH_MODELS;
    out.push({
      title: i.title, url: i.url || EPOCH_MODELS, source: records ? 'Epoch AI records' : i.org || host(i.url), kind: records ? 'records' : i.org ? 'lab' : 'hn', at: i.date,
      ...(pts ? { points: pts } : {}), ...(hnId(i.discussionUrl) ? { hn: hnId(i.discussionUrl) } : {}),
      score: i.score, category: i.category || 'other', ...(i.final ? { final: true } : {}), event: eventKey(i.id),
    });
  }
  out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : b.score - a.score));
  const headlines = pool.map((n) => n.date).sort();
  return {
    from,
    // Every headline is kept from here on; before it, only items that scored 2 or more.
    headlinesFrom: headlines.length ? day(headlines[0]) : day(now.toISOString()),
    items: out,
  };
}

export function buildLabReleases(labsCfg, eci, compute, labPosts, now = new Date()) {
  const matches = (org, names) => {
    const parts = String(org || '').split(/\s*,\s*/);
    return names.some((n) => parts.includes(n));
  };
  return labsCfg.labs.map((lab) => {
    const cands = [
      ...(eci?.data?.models || []).filter((m) => matches(m.org, lab.epochNames)).map((m) => ({ model: m.model, date: m.date, datedBy: 'Epoch AI Capabilities Index', datedByUrl: 'https://epoch.ai/benchmarks/eci' })),
      ...(compute?.data?.recentModels || []).filter((m) => matches(m.org, lab.epochNames)).map((m) => ({ model: m.model, date: m.date, datedBy: 'Epoch AI notable models', datedByUrl: 'https://epoch.ai/data/ai-models' })),
    ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const latest = cands[0] || null;
    const post = (labPosts?.data?.items || []).find((i) => i.source === lab.name) || null;
    return {
      lab: lab.name,
      site: lab.site,
      latestModel: latest && { ...latest, daysAgo: Math.floor((now - Date.parse(latest.date)) / DAY) },
      latestPost: post && { title: post.title, url: post.url, publishedAt: post.publishedAt },
    };
  });
}

export function validateEntries(list, fields, kind) {
  const errors = [];
  list.forEach((e, i) => {
    for (const f of fields) if (!e[f]) errors.push(`${kind} #${i + 1} is missing "${f}"`);
    if (e.url && !/^https:\/\//.test(e.url)) errors.push(`${kind} #${i + 1} url must start with https://`);
    // The milestone bot's candidates carry this placeholder; never publish one the owner did not finish.
    if (/WRITE ONE PLAIN SENTENCE/.test(String(e.text))) errors.push(`${kind} #${i + 1} (${e.title}) still has the placeholder text`);
  });
  if (errors.length) throw new Error(errors.join('; '));
}

export async function derive(args, { log = console.log, now = new Date() } = {}) {
  const dir = args.out;
  log(`[derive] -> ${dir}`);
  const hn = load(dir, 'hn');
  const labPosts = load(dir, 'lab_posts');
  const eci = load(dir, 'epoch_eci');
  const compute = load(dir, 'epoch_compute');
  const metr = load(dir, 'metr_horizon');
  const benchmarks = load(dir, 'epoch_benchmarks');
  const feedCfg = readYaml('config/feed.yaml');
  const labsCfg = readYaml('config/labs.yaml');
  const results = [];

  // Estimated impact (automatic). Scores with whatever signal sources are available; items scored while a
  // source is missing or not fresh say so, and none of them is made final until all sources are fresh.
  const prevHistory = load(dir, 'impact_history');
  let impact = null;
  try {
    impact = scoreImpact({ hn, lab_posts: labPosts, epoch_compute: compute, epoch_eci: eci, epoch_benchmarks: benchmarks, metr_horizon: metr }, prevHistory?.data || null, { now });
  } catch (e) {
    impact = { error: e };
  }
  const fewer = impact.page ? [...impact.page.inputs.missing, ...impact.page.inputs.notFresh] : [];
  const impactStatus = fewer.length ? { status: 'stale', note: `Scored with fewer signals: ${fewer.join(', ')} not available or not fresh. Affected items are marked; none becomes final until all sources are fresh.` } : { status: 'ok', note: '' };
  results.push(await runDataset(dir, { dataset: 'feed', source: 'Hacker News and official lab blogs', sourceUrl: 'https://news.ycombinator.com/', staleAfterHours: 4 }, async () => {
    if (!hn && !labPosts) throw new Error('no feed inputs yet');
    const items = buildFeed(hn, labPosts, feedCfg, now, impact.newsIndex || {});
    return { ...inputStatus(hn, labPosts), dataAsOf: items.reduce((m, i) => (i.publishedAt > m ? i.publishedAt : m), '') || null, data: { items } };
  }, { log, now }));


  results.push(await runDataset(dir, { dataset: 'lab_releases', source: 'Epoch AI model data and official lab blogs', sourceUrl: 'https://epoch.ai/data/ai-models', license: 'CC BY 4.0 (Epoch AI)', staleAfterHours: 72 }, async () => {
    if (!eci && !compute) throw new Error('no Epoch model data yet');
    const labs = buildLabReleases(labsCfg, eci, compute, labPosts, now);
    const st = inputStatus(eci, compute);
    return { ...st, dataAsOf: [eci?.dataAsOf, compute?.dataAsOf].filter(Boolean).sort().pop() || null, data: { labs } };
  }, { log, now }));

  results.push(await runDataset(dir, { dataset: 'milestones', source: 'Hand-checked list (content/milestones.yaml)', sourceUrl: 'https://en.wikipedia.org/wiki/Timeline_of_artificial_intelligence', staleAfterHours: 8760 }, async () => {
    const m = readYaml('content/milestones.yaml');
    validateEntries(m.milestones, ['date', 'title', 'text', 'url'], 'milestone');
    const items = [...m.milestones].map((e) => ({ ...e, date: String(e.date) })).sort((a, b) => (a.date < b.date ? -1 : 1));
    return { dataAsOf: items[items.length - 1].date, data: { items } };
  }, { log, now }));

  results.push(await runDataset(dir, { dataset: 'predictions', source: 'Hand-checked list (content/predictions.yaml)', sourceUrl: 'https://en.wikipedia.org/wiki/Artificial_general_intelligence', staleAfterHours: 8760 }, async () => {
    const p = readYaml('content/predictions.yaml');
    validateEntries(p.predictions, ['person', 'saidYear', 'predicts', 'targetYear', 'url'], 'prediction');
    const items = p.predictions.map((e) => ({ ...e, saidYear: Number(e.saidYear), targetYear: Number(e.targetYear) })).sort((a, b) => a.targetYear - b.targetYear);
    return { dataAsOf: String(Math.max(...items.map((i) => i.saidYear))), data: { items } };
  }, { log, now }));

  results.push(await runDataset(dir, { dataset: 'experts', source: 'Hand-checked list (content/experts.yaml)', sourceUrl: 'https://80000hours.org/2025/03/when-do-experts-expect-agi-to-arrive/', staleAfterHours: 8760 }, async () => {
    const x = readYaml('content/experts.yaml');
    validateEntries(x.experts, ['name', 'publisher', 'year', 'says', 'why', 'url', 'checked'], 'expert forecast');
    const items = x.experts.map((e) => ({ name: e.name, publisher: e.publisher, year: Number(e.year), says: e.says, why: e.why, view: e.view || '', url: e.url, checked: String(e.checked) }));
    return { dataAsOf: items.map((i) => i.checked).sort().pop(), data: { items } };
  }, { log, now }));

  results.push(await runDataset(dir, { dataset: 'meter', source: 'Computed from METR and Epoch AI data', sourceUrl: 'https://metr.org/time-horizons/', staleAfterHours: 72 }, async () => {
    // The meter uses real measured values only, never trend estimates: METR's last measured model and Epoch's top-scoring model.
    const measured = {
      horizon: metr?.data?.lastMeasured && { model: metr.data.lastMeasured.model, date: metr.data.lastMeasured.date },
      eci: eci?.data?.top && { model: eci.data.top.model, date: eci.data.top.date },
    };
    const parts = meterComponents({
      horizonMinutes: metr?.data?.lastMeasured?.value,
      eciTop: eci?.data?.top?.value,
    }).map((p) => ({ ...p, measured: measured[p.id] || null }));
    if (!parts.length) throw new Error('no meter inputs yet');
    const missing = [];
    return {
      ...inputStatus(metr, eci),
      dataAsOf: [metr?.dataAsOf, eci?.dataAsOf].filter(Boolean).sort().pop() || null,
      data: {
        value: meterValue(parts),
        components: parts.map((p) => ({ ...p, score: Math.round(p.score * 10) / 10 })),
        missing,
        inputs: { horizonModel: metr?.data?.lastMeasured?.model, horizonDate: metr?.data?.lastMeasured?.date, eciModel: eci?.data?.top?.model, eciDate: eci?.data?.top?.date },
      },
    };
  }, { log, now }));

  results.push(await runDataset(dir, NEWS_META, async () => {
    if (impact.error) throw impact.error;
    const data = buildNewsArchive({ news: impact.history.news, items: impact.items, newsIndex: impact.newsIndex }, now);
    return { ...inputStatus(hn, labPosts), dataAsOf: data.items[0]?.at || null, data };
  }, { log, now }));
  results.push(await runDataset(dir, IMPACT_HISTORY_META, async () => {
    if (impact.error) throw impact.error;
    return { dataAsOf: now.toISOString().slice(0, 10), data: impact.history };
  }, { log, now }));
  results.push(await runDataset(dir, IMPACT_META, async () => {
    if (impact.error) throw impact.error;
    return { ...impactStatus, dataAsOf: impact.page.items.reduce((m, i) => (i.date > m ? i.date : m), '') || null, data: impact.page };
  }, { log, now }));

  return results;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  derive(parseArgs()).then((rs) => {
    process.exitCode = rs.every((r) => r.ok) ? 0 : 1;
  });
}
