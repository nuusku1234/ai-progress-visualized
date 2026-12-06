// Estimated impact (automatic), version 1.1, item E6: builds scored items from the other data files.
//
// An item is either a MODEL (a model in Epoch AI's notable-models list, or one that set a record on METR,
// Epoch's Capabilities Index or a tracked benchmark), with the news items that name it attached, or a
// NEWS item (an official lab post or a Hacker News story) that names no such model.
// Scores come from the published formula in site/js/impact.js.
//
// Provisional, then final: an item younger than 90 days is provisional and re-scored on every update
// (its score when first seen and at 30 days are recorded). At 90 days its score is frozen as final,
// but only when every signal source is fresh; otherwise it waits.
//
// History kept in data/impact_history.json (not loaded by the page), pruned by this rule:
//   - news items are kept while their item is provisional, then dropped (the final item keeps what it needs);
//   - final items scoring 1 are kept only as a short key under their date (so they are counted, and not
//     scored again when a feed still lists the post); everything older than RETAIN_DAYS is dropped.
import { createHash } from 'node:crypto';
import { normalizeUrl } from './util.mjs';
import { IMPACT, scoreSignals, classifyItem, researchPoints } from '../../site/js/impact.js';

const DAY = 86400000;
export const RETAIN_DAYS = 400; // a little over the 12 months shown
export const SHOW_DAYS = 365;
export const SHOW_MIN_SCORE = 2; // score-1 items are counted on the page but not drawn
const MATCH_BEFORE_DAYS = 7; // a news item can name a model this long before Epoch's date
const MATCH_AFTER_DAYS = 45; // ... or this long after it
const MERGE_DAYS = 21; // two names for one model ("Gemini 3 Pro", "Gemini 3 Pro Preview") within this many days

// ---------------------------------------------------------------- names
const DASHES = /[‐-―−]/g;
/**
 * Model or title text as lowercase tokens; parentheses dropped, hyphens split words, so Epoch's "GPT-5.3 Codex"
 * and a title's "GPT-5.3-Codex" agree ("GPT-4 (Mar 2023)" -> ["gpt", "4"]). Decimals stay whole ("5.3").
 */
export function tokens(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(DASHES, ' ')
    .replace(/[^a-z0-9.+]+/g, ' ')
    .split(' ')
    .map((t) => t.replace(/^[.+]+|[.+]+$/g, ''))
    .filter(Boolean);
}
export const nameKey = (s) => tokens(s).join(' ');

/** A key is specific enough to look for in titles: two or more tokens (with a number, or 5+ letters), or one token with a digit (e.g. "o3"). */
function matchable(key) {
  const t = key.split(' ');
  return t.length >= 2 ? t.some((w) => /\d/.test(w)) || t.join('').length >= 5 : /\d/.test(t[0]) && /[a-z]/.test(t[0]) && t[0].length >= 2;
}

function containsSeq(hay, needle) {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

const ageDays = (date, now) => Math.floor((now.getTime() - Date.parse(String(date).length === 10 ? `${date}T00:00:00Z` : date)) / DAY);
const day = (d) => String(d).slice(0, 10);

// ---------------------------------------------------------------- inputs
/** Which signal sources are usable now. A file that is missing or has no data gives no signals. */
export function inputState(D) {
  const want = { metr_horizon: 'METR', epoch_eci: "Epoch's Capabilities Index", epoch_benchmarks: 'Epoch benchmarks', epoch_compute: "Epoch's notable models", hn: 'Hacker News', lab_posts: 'lab blogs' };
  const missing = [];
  const notFresh = [];
  for (const [k, label] of Object.entries(want)) {
    if (!D[k]?.data) missing.push(label);
    else if (D[k].status !== 'ok') notFresh.push(label);
  }
  return { missing, notFresh, allFresh: !missing.length && !notFresh.length };
}

/** Every model that can be an item, with its expert signals. */
export function modelSignals(D, { from }) {
  const byKey = new Map();
  const get = (name, org, date) => {
    const key = nameKey(name);
    if (!key) return null;
    if (!byKey.has(key)) byKey.set(key, { key, model: name.replace(/\s*\(.*?\)\s*/g, ' ').trim(), org: org || '', date: day(date), notable: false, metrRecord: false, metrMeasured: false, eciRecord: false, eciListed: false, benchmarkRecords: new Set(), benchListed: false });
    const m = byKey.get(key);
    if (day(date) < m.date) m.date = day(date);
    if (!m.org && org) m.org = org;
    return m;
  };
  for (const m of D.epoch_compute?.data?.recentModels || []) if (m.date >= from) get(m.model, m.org, m.date).notable = true;
  const eci = D.epoch_eci?.data;
  for (const m of eci?.models || []) if (m.date >= from) get(m.model, m.org, m.date).eciListed = true;
  for (const r of eci?.records || []) if (r.date >= from) get(r.model, r.org, r.date).eciRecord = true;
  for (const b of D.epoch_benchmarks?.data?.benchmarks || []) {
    for (const p of b.points || []) if (p.date >= from) get(p.model, p.org, p.date).benchListed = true;
    for (const r of [...(b.records || []), b.best].filter(Boolean)) if (r.date >= from) get(r.model, r.org, r.date).benchmarkRecords.add(b.label);
  }
  const metr = D.metr_horizon?.data;
  for (const m of metr?.models || []) {
    if (m.date < from || m.series === 'th10') continue;
    const x = get(m.name, '', m.date);
    x.metrMeasured = true;
    if (m.isSota) x.metrRecord = true;
  }
  // Merge two names for one model: one name's tokens start the other's, dated within MERGE_DAYS.
  const list = [...byKey.values()].sort((a, b) => a.key.length - b.key.length);
  const merged = [];
  for (const m of list) {
    const t = m.key.split(' ');
    const into = merged.find((x) => {
      const xt = x.key.split(' ');
      return xt.length < t.length && xt.every((w, i) => w === t[i]) && Math.abs(Date.parse(x.date) - Date.parse(m.date)) <= MERGE_DAYS * DAY;
    });
    if (into) {
      into.aliases.push(m.key);
      for (const f of ['notable', 'metrRecord', 'metrMeasured', 'eciRecord', 'eciListed', 'benchListed']) into[f] = into[f] || m[f];
      m.benchmarkRecords.forEach((b) => into.benchmarkRecords.add(b));
      if (m.date < into.date) into.date = m.date;
      if (!into.org) into.org = m.org;
    } else merged.push({ ...m, aliases: [m.key] });
  }
  // Only models with an expert signal are items of their own; others can still be named in news.
  return merged.filter((m) => m.notable || m.metrRecord || m.eciRecord || m.benchmarkRecords.size);
}

/** News items (official lab posts and Hacker News stories) from the history pool plus the current files. */
export function newsPool(prevNews, D) {
  const byId = new Map((prevNews || []).map((n) => [n.id, n]));
  for (const i of D.hn?.data?.items || []) {
    const old = byId.get(i.id);
    byId.set(i.id, { id: i.id, kind: 'hn', title: i.title, url: i.url, discussionUrl: i.discussionUrl, source: 'Hacker News', date: i.publishedAt, points: Math.max(i.points || 0, old?.points || 0) });
  }
  for (const i of D.lab_posts?.data?.items || []) byId.set(i.id, { id: i.id, kind: 'lab', title: i.title, url: i.url, source: i.source, date: i.publishedAt });
  return [...byId.values()];
}

// ---------------------------------------------------------------- items
/** Group news and models into items with their signals (no scores yet). */
export function buildItems(D, news, { now, from }) {
  const models = modelSignals(D, { from });
  const keys = models.flatMap((m) => m.aliases.filter(matchable).map((k) => ({ m, k: k.split(' ') })));
  // Short names: "GPT-5.6" for Epoch's "GPT-5.6 Sol". A name cut after its first token with a digit is also
  // looked for, but only when no other model within the matching window shares it (so "GPT-6" is not used
  // while both "GPT-6 Astra" and "GPT-6 Sol" exist).
  const shortOf = (k) => {
    const t = k.split(' ');
    const i = t.findIndex((w) => /\d/.test(w));
    return i >= 0 && i < t.length - 1 ? t.slice(0, i + 1).join(' ') : null;
  };
  for (const m of models) {
    const short = shortOf(m.key);
    if (!short || !matchable(short)) continue;
    const near = models.filter((o) => o !== m && Math.abs(Date.parse(o.date) - Date.parse(m.date)) <= (MATCH_BEFORE_DAYS + MATCH_AFTER_DAYS) * DAY && (shortOf(o.key) === short || o.key === short));
    if (!near.length) keys.push({ m, k: short.split(' '), short: true });
  }
  keys.sort((a, b) => b.k.length - a.k.length || b.k.join(' ').length - a.k.join(' ').length);
  const items = new Map(models.map((m) => [`model:${m.key}`, { id: `model:${m.key}`, kind: 'model', model: m, news: [] }]));
  // News items about the same page (a Hacker News link to a lab post) are one news item.
  const groups = new Map();
  for (const n of news.filter((x) => day(x.date) >= from)) {
    const g = normalizeUrl(n.url);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(n);
  }
  for (const group of groups.values()) {
    const t = tokens(group.map((n) => n.title).join(' | '));
    const d = Date.parse(group[0].date);
    const hit = keys.find(({ m, k }) => containsSeq(t, k) && d >= Date.parse(m.date) - MATCH_BEFORE_DAYS * DAY && d <= Date.parse(m.date) + MATCH_AFTER_DAYS * DAY);
    if (hit) items.get(`model:${hit.m.key}`).news.push(...group);
    else {
      const lead = group.find((n) => n.kind === 'lab') || group[0];
      items.set(lead.id, { id: lead.id, kind: 'news', news: group });
    }
  }
  return [...items.values()].map((it) => describe(it, now));
}

const EPOCH_MODELS_URL = 'https://epoch.ai/data/ai-models';

function describe(it, now) {
  // The lab post most plainly about the model leads: a title that starts with the model's name (after an opener
  // such as "Introducing") first, then the fewest words besides the name, then the earliest.
  const name = it.model ? tokens(it.model.model) : [];
  const leads = (n) => {
    const t = tokens(n.title);
    const i = /^(introducing|announcing|meet|launching)$/.test(t[0]) ? 1 : 0;
    return name.length > 0 && name.every((w, k) => t[i + k] === w) ? 0 : 1;
  };
  const extra = (n) => tokens(n.title).length - name.length;
  const lab = it.news.filter((n) => n.kind === 'lab').sort((a, b) => leads(a) - leads(b) || extra(a) - extra(b) || (a.date < b.date ? -1 : 1));
  const hn = it.news.filter((n) => n.kind === 'hn').sort((a, b) => (b.points || 0) - (a.points || 0));
  const sources = [];
  if (lab.length) sources.push('lab');
  if (hn.length) sources.push('hn');
  const m = it.model;
  if (m && (m.notable || m.eciListed || m.eciRecord || m.benchListed || m.benchmarkRecords.size || m.metrMeasured)) sources.push('records');
  const lead0 = lab[0] || hn[0] || null;
  const cls = classifyItem({ kind: m ? 'model' : 'news', title: m ? m.model : lead0.title, url: lead0?.url || '', labPost: lead0?.kind === 'lab', hnPoints: hn[0]?.points || 0, nowYear: Number(String(lead0?.date || now.toISOString()).slice(0, 4)) });
  const signals = {
    research: cls.category === 'research' ? { primary: cls.primary } : null,
    metrRecord: !!m?.metrRecord,
    eciRecord: !!m?.eciRecord,
    benchmarkRecords: m ? [...m.benchmarkRecords].sort() : [],
    notable: !!m?.notable,
    sources,
    hnPoints: hn[0]?.points || 0,
  };
  const lead = lab[0] || hn[0] || null;
  const date = m ? m.date : day(lead.date);
  return {
    id: it.id,
    kind: it.kind,
    date,
    title: m ? (lab[0]?.title || `${m.model}${m.org ? ` (${m.org})` : ''}`) : lead.title,
    url: m ? (lab[0]?.url || EPOCH_MODELS_URL) : lead.url,
    model: m ? m.model : null,
    org: m ? m.org : lead.kind === 'lab' ? lead.source : '',
    discussionUrl: hn[0]?.discussionUrl || null,
    newsIds: it.news.map((n) => n.id),
    category: cls.category,
    rule: cls.rule,
    signals,
    age: ageDays(date, now),
  };
}

// ---------------------------------------------------------------- scoring with history
/**
 * prev: the previous impact_history data ({ news, finals, provisional, backfill }) or null.
 * Returns { history, page } where page is what the page draws.
 */
export function scoreImpact(D, prev, { now = new Date(), backfill = null } = {}) {
  const from = new Date(now.getTime() - RETAIN_DAYS * DAY).toISOString().slice(0, 10);
  const inputs = inputState(D);
  const finals = new Map((prev?.finals || []).filter((f) => f.date >= from).map((f) => [f.id, upgradeFinal(f, now)]));
  const score1 = {}; // date -> short keys of final items that scored 1
  for (const [d, ks] of Object.entries(prev?.finalScore1 || {})) if (d >= from) score1[d] = [...ks];
  const done1 = new Set(Object.values(score1).flat());
  const provPrev = prev?.provisional || {};
  const pool = newsPool(prev?.news, D).filter((n) => day(n.date) >= from);
  const built = buildItems(D, pool, { now, from });
  const provisional = {};
  const out = [];
  const nowIso = now.toISOString();
  for (const it of built) {
    if (finals.has(it.id) || done1.has(shortKey(it.id))) continue; // frozen
    const s = scoreSignals(it.signals);
    const p = provPrev[it.id] || { firstSeen: nowIso.slice(0, 10), firstScore: s.score };
    const rec = { ...p };
    if (it.age >= IMPACT.rescoreDays && rec.day30Score === undefined) rec.day30Score = s.score;
    const scored = { ...it, score: s.score, raw: s.raw, parts: s.parts };
    if (it.age >= IMPACT.provisionalDays && inputs.allFresh) {
      // Items first seen when already older than 90 days (the backfill) are scored as final directly.
      // An item first seen when already 90 days old (the backfill, or a model Epoch lists late) is final at once.
      finals.set(it.id, { ...strip(scored), final: true, finalizedAt: nowIso.slice(0, 10), firstScore: rec.firstScore, day30Score: rec.day30Score ?? null, scoredLate: !provPrev[it.id] });
      continue;
    }
    provisional[it.id] = rec;
    out.push({ ...strip(scored), final: false, firstScore: rec.firstScore, day30Score: rec.day30Score ?? null, missing: [...inputs.missing, ...inputs.notFresh] });
  }
  // Prune: final items scoring 1 keep only a short key under their date; news of final items leaves the pool.
  for (const f of finals.values()) if (f.score <= 1) (score1[f.date] ||= []).push(shortKey(f.id));
  const finalList = [...finals.values()].filter((f) => f.score > 1).sort((a, b) => (a.date < b.date ? -1 : 1));
  const finalNews = new Set([...finals.values()].flatMap((f) => f.newsIds || []));
  const keptNews = pool.filter((n) => !finalNews.has(n.id)).sort((a, b) => (a.date < b.date ? -1 : 1));
  const history = { news: keptNews, finals: finalList, finalScore1: Object.fromEntries(Object.keys(score1).sort().map((d) => [d, score1[d].sort()])), provisional, backfill: backfill || prev?.backfill || null };

  const showFrom = new Date(now.getTime() - SHOW_DAYS * DAY).toISOString().slice(0, 10);
  const all = [...finalList, ...out].filter((i) => i.date >= showFrom);
  // Version 1.2 (F2): only real advances (new models, records, research results) reach the page.
  const real = all.filter((i) => i.category === 'model' || i.category === 'research');
  const drawn = real.filter((i) => i.score >= SHOW_MIN_SCORE).sort((a, b) => (a.date < b.date ? -1 : 1));
  const counts = {};
  for (const i of real) counts[i.score] = (counts[i.score] || 0) + 1;
  const excluded = {};
  for (const i of all) if (!real.includes(i)) excluded[i.category || 'other'] = (excluded[i.category || 'other'] || 0) + 1;
  let minor = 0; // final items that scored 1, kept only as keys (not classified)
  for (const [d, ks] of Object.entries(score1)) if (d >= showFrom) minor += ks.length;
  // Every news item still in the pool, with the score and class of the item it belongs to (for the news feed).
  const newsIndex = {};
  for (const i of [...finalList, ...out]) for (const id of i.newsIds || []) newsIndex[id] = { score: i.score, category: i.category, rule: i.rule, item: pageTitle(i).title, itemId: i.id, final: !!i.final };
  const page = {
    items: drawn.map((i) => ({ id: i.id, date: i.date, ...pageTitle(i), url: i.url, discussionUrl: i.discussionUrl, org: i.org, ...(i.model ? { model: i.model } : {}), ...(i.finalizedAt ? { finalizedAt: i.finalizedAt } : {}), category: i.category, rule: i.rule, score: i.score, raw: i.raw, final: i.final, parts: i.parts, firstScore: i.firstScore, day30Score: i.day30Score, ...(i.rescoredIn ? { rescoredIn: i.rescoredIn } : {}), ...(i.missing?.length ? { missing: i.missing } : {}) })),
    counts,
    excluded,
    minor,
    showFrom,
    inputs,
    backfill: history.backfill,
  };
  // Version 1.4 (G3): every scored item (final and provisional), for the news archive.
  return { history, page, newsIndex, items: [...finalList, ...out] };
}

/**
 * Version 1.2 (F2): final items scored before the "real advance" rules get their class, and a research result
 * gets the research part it would have today. The score changes once (marked rescoredIn: '1.2'); later runs
 * find the class already set and change nothing, so this is safe to run on any copy of the history.
 */
export function upgradeFinal(f, now = new Date()) {
  if (f.category) return f;
  const isModel = String(f.id).startsWith('model:') || f.kind === 'model';
  const hnPart = (f.parts || []).find((p) => / points on Hacker News$/.test(p.label));
  const hnPoints = hnPart ? Number(hnPart.label.match(/^(\d+)/)?.[1] || 0) : 0;
  const cls = classifyItem({ kind: isModel ? 'model' : 'news', title: isModel ? f.model || f.title : f.title, url: f.url, labPost: !isModel && !!f.org, hnPoints, nowYear: Number(String(f.date).slice(0, 4)) });
  const out = { ...f, category: cls.category, rule: cls.rule };
  if (cls.category !== 'research' || (f.parts || []).some((p) => /^Research result/.test(p.label))) return out;
  const recordsPts = (f.parts || []).find((p) => /^New record/.test(p.label))?.points || 0;
  const part = researchPoints({ primary: cls.primary }, recordsPts);
  if (!part) return out;
  const raw = Math.round((f.raw + part.points) * 100) / 100;
  return { ...out, parts: [...f.parts.slice(0, recordsPts ? 1 : 0), part, ...f.parts.slice(recordsPts ? 1 : 0)], raw, score: Math.max(IMPACT.min, Math.min(IMPACT.max, Math.round(raw))), scoreBefore: f.score, rescoredIn: '1.2' };
}

/**
 * A model item is named plainly, "Model (Lab)", so a lab's launch headline is never shown as our own words;
 * the lab post it links to keeps its title as postTitle.
 */
function pageTitle(i) {
  if (!i.model) return { title: i.title };
  const title = `${i.model}${i.org ? ` (${i.org})` : ''}`;
  return i.title && i.title !== title ? { title, postTitle: i.title } : { title };
}

function strip(it) {
  const { age, signals, ...rest } = it;
  return rest;
}

/** A short, stable key for an item id (ids of lab posts are long URLs). */
function shortKey(id) {
  return createHash('sha1').update(id).digest('base64url').slice(0, 10);
}
