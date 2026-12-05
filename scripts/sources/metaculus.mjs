// Metaculus community forecasts. Needs the optional METACULUS_TOKEN (a GitHub Actions secret).
// Without it, both datasets are written with status "needs-token" and no numbers.
// With a token whose account tier hides community forecasts (Metaculus' default "Restricted" tier sets
// every aggregation to null; see https://www.metaculus.com/api/), both are written with status
// "needs-access": not a failure, so the hourly job does not email the owner every hour.
// The token is read from the environment only and is never logged or written anywhere.
import path from 'node:path';
import { httpGet, readFixture, readYaml, readJsonIfExists, sleep } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';

const API = 'https://www.metaculus.com/api/posts/';
const SITE = 'https://www.metaculus.com/questions/';
const OUR_HISTORY_DAYS = 30;

export const name = 'metaculus';
export const datasets = [
  { dataset: 'forecasts', source: 'Metaculus community forecasts', sourceUrl: 'https://www.metaculus.com/', license: 'Metaculus terms of use (see SOURCES.md)', staleAfterHours: 6 },
  { dataset: 'agi_date', source: 'Metaculus community forecasts', sourceUrl: 'https://www.metaculus.com/questions/3479/', license: 'Metaculus terms of use (see SOURCES.md)', staleAfterHours: 30 },
];

export async function getRaw(args, env = process.env) {
  const cfg = readYaml('config/forecasts.yaml');
  const prevForecasts = readJsonIfExists(path.join(args.out, 'forecasts.json'));
  const token = env.METACULUS_TOKEN;
  if (args.fixtures) {
    // The saved sample is a real answer fetched without a token (it has no forecast numbers).
    return { cfg, token: false, posts: { 3479: readFixture('metaculus/post_3479_no_token.json', 'json') }, prevForecasts };
  }
  if (!token) return { cfg, token: false, posts: {}, prevForecasts };
  const posts = {};
  const errors = [];
  for (const q of cfg.questions) {
    try {
      posts[q.id] = await httpGet(`${API}${q.id}/`, { as: 'json', headers: { Authorization: `Token ${token}`, Accept: 'application/json' } });
    } catch (e) {
      errors.push(`question ${q.id}: ${e.message}`);
    }
    await sleep(1500);
  }
  if (errors.length === cfg.questions.length) throw new Error(`All Metaculus requests failed: ${errors[0]}`);
  return { cfg, token: true, posts, errors, prevForecasts };
}

// ---- Metaculus' internal 0..1 scale for date and numeric questions ----
export function unscale(x, s) {
  const { range_min: min, range_max: max, zero_point: zp } = s;
  if (zp === null || zp === undefined) return min + (max - min) * x;
  const r = (max - zp) / (min - zp);
  return min + ((max - min) * (r ** x - 1)) / (r - 1);
}

export function scale(v, s) {
  const { range_min: min, range_max: max, zero_point: zp } = s;
  if (zp === null || zp === undefined) return (v - min) / (max - min);
  const r = (max - zp) / (min - zp);
  return Math.log(((v - min) * (r - 1)) / (max - min) + 1) / Math.log(r);
}

/** Probability that the answer is below `value`, from a CDF given at evenly spaced points on the internal scale. */
export function cdfAt(cdf, x) {
  if (!Array.isArray(cdf) || cdf.length < 2) return null;
  if (x <= 0) return cdf[0];
  if (x >= 1) return cdf[cdf.length - 1];
  const pos = x * (cdf.length - 1);
  const i = Math.floor(pos);
  return cdf[i] + (cdf[i + 1] - cdf[i]) * (pos - i);
}

export const NO_CP = 'no community forecast visible (the account tier hides it)';

/** Open / closed / resolved, and the scheduled close date, as Metaculus reports them (always returned). */
export function questionState(post) {
  if (!post) return { state: 'unknown' };
  const q = post.question || {};
  const state = post.resolved ? 'resolved' : q.status || post.status || 'unknown';
  return { state, closes: (q.scheduled_close_time || post.scheduled_close_time || '').slice(0, 10) || null };
}

const agg = (q) => q?.aggregations?.recency_weighted || null;
const center = (e) => (e ? (Array.isArray(e.centers) ? e.centers[0] : Array.isArray(e.means) ? e.means[0] : null) : null);
const toIso = (t) => (typeof t === 'number' ? new Date(t * 1000).toISOString() : t ? new Date(t).toISOString() : null);

/** The aggregate value that was current at time t (seconds). */
function entryAt(history, tSec) {
  let found = null;
  for (const h of history || []) {
    const start = typeof h.start_time === 'number' ? h.start_time : Date.parse(h.start_time) / 1000;
    if (start <= tSec) found = h;
    else break;
  }
  return found;
}

function displayValue(kind, x, scaling) {
  if (x === null || x === undefined) return null;
  if (kind === 'binary') return x;
  const v = unscale(x, scaling);
  return kind === 'date' ? new Date(v * 1000).toISOString().slice(0, 10) : v;
}

function change(kind, now, then) {
  if (now === null || then === null || now === undefined || then === undefined) return null;
  if (kind === 'binary') return now - then; // probability points
  if (kind === 'date') return Math.round((Date.parse(now) - Date.parse(then)) / 86400000); // days
  return now - then;
}

export function parseQuestion(q, post, now, ourHistory) {
  const question = post.question;
  const base = { id: q.id, label: q.label, kind: q.kind, title: post.title, url: `${SITE}${q.id}/`, forecasters: post.nr_forecasters ?? null };
  if (!question) return { ...base, skipped: 'group or unsupported question' };
  if (post.resolved || ['resolved', 'closed'].includes(post.status) || ['resolved', 'closed'].includes(question.status)) {
    return { ...base, skipped: `question is ${post.resolved ? 'resolved' : post.status || question.status}` };
  }
  const a = agg(question);
  const latest = a?.latest;
  const x = center(latest);
  if (x === null) return { ...base, skipped: NO_CP };
  const value = displayValue(q.kind, x, question.scaling);
  // 7-day change: from Metaculus' own history when given, else from our stored daily snapshots.
  const weekAgoSec = now.getTime() / 1000 - 7 * 86400;
  let then = null;
  let changeSource = null;
  if (a.history && a.history.length) {
    const e = entryAt(a.history, weekAgoSec);
    if (e) {
      then = displayValue(q.kind, center(e), question.scaling);
      changeSource = 'metaculus history';
    }
  }
  if (then === null && ourHistory) {
    const target = new Date(weekAgoSec * 1000).toISOString().slice(0, 10);
    const days = Object.keys(ourHistory).sort().filter((d) => d <= target);
    if (days.length) {
      then = ourHistory[days[days.length - 1]];
      changeSource = 'our daily snapshot';
    }
  }
  const out = {
    ...base,
    value,
    change7d: change(q.kind, value, then),
    changeSource,
    lowerQuartile: q.kind === 'binary' ? null : displayValue(q.kind, latest.interval_lower_bounds?.[0] ?? null, question.scaling),
    upperQuartile: q.kind === 'binary' ? null : displayValue(q.kind, latest.interval_upper_bounds?.[0] ?? null, question.scaling),
    forecastersOnLatest: latest.forecaster_count ?? null,
    updatedAt: toIso(latest.start_time),
  };
  if (q.kind === 'date' && Array.isArray(latest.forecast_values)) {
    out.probBefore2030 = cdfAt(latest.forecast_values, scale(Date.UTC(2030, 0, 1) / 1000, question.scaling));
  }
  return out;
}

/** Median AGI date over time, one point per month (the last forecast of each month). */
export function agiHistory(post) {
  const q = post.question;
  const hist = agg(q)?.history || [];
  const byMonth = new Map();
  for (const h of hist) {
    const t = toIso(h.start_time);
    const x = center(h);
    if (!t || x === null) continue;
    byMonth.set(t.slice(0, 7), { date: t.slice(0, 10), median: displayValue('date', x, q.scaling) });
  }
  const latest = agg(q)?.latest;
  if (latest && center(latest) !== null) {
    const t = toIso(latest.start_time) || new Date().toISOString();
    byMonth.set(t.slice(0, 7), { date: t.slice(0, 10), median: displayValue('date', center(latest), q.scaling) });
  }
  return [...byMonth.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function parse(raw, { now = new Date() } = {}) {
  const { cfg } = raw;
  const agiQs = cfg.questions.filter((q) => q.agiQuestion);
  if (!raw.token) {
    const listed = cfg.questions.map((q) => ({ id: q.id, label: q.label, kind: q.kind, url: `${SITE}${q.id}/` }));
    const note = 'Needs a Metaculus API token (METACULUS_TOKEN). Without it Metaculus shows no forecast numbers.';
    return {
      forecasts: { status: 'needs-token', note, dataAsOf: null, data: { platform: cfg.platform, questions: listed, skipped: [], history: {} } },
      agi_date: { status: 'needs-token', note, dataAsOf: null, data: { questions: agiQs.map((q) => ({ id: q.id, label: q.label, url: `${SITE}${q.id}/`, series: [] })) } },
    };
  }
  const prevHist = raw.prevForecasts?.data?.history || {};
  const questions = [];
  const skipped = [];
  for (const q of cfg.questions) {
    const post = raw.posts[q.id];
    if (!post) {
      skipped.push({ id: q.id, label: q.label, reason: 'request failed' });
      continue;
    }
    const r = parseQuestion(q, post, now, prevHist[q.id]);
    if (r.skipped) skipped.push({ id: q.id, label: q.label, url: r.url, reason: r.skipped });
    else questions.push(r);
  }
  // Every question was fetched, none failed, and all came back without a community forecast: the account's
  // API tier hides them (checked live 2026-12-05). Show the questions and why, without failing the job.
  const tierHidden = skipped.filter((x) => x.reason === NO_CP);
  if (!questions.length && tierHidden.length && !skipped.some((x) => x.reason === 'request failed')) {
    const note = 'The Metaculus token works, but its account tier does not include community forecasts (Metaculus hides them by default). Access must be granted by Metaculus.';
    const listed = cfg.questions.map((q) => ({ id: q.id, label: q.label, kind: q.kind, url: `${SITE}${q.id}/`, ...questionState(raw.posts[q.id]) }));
    return {
      forecasts: { status: 'needs-access', note, dataAsOf: null, data: { platform: cfg.platform, questions: listed, skipped, history: prevHist } },
      agi_date: { status: 'needs-access', note, dataAsOf: null, data: { questions: agiQs.map((q) => ({ id: q.id, label: q.label, url: `${SITE}${q.id}/`, series: [] })) } },
    };
  }
  if (!questions.length) throw new Error(`No usable Metaculus questions (${skipped.map((s) => `${s.id}: ${s.reason}`).join('; ')})`);
  // Our own daily snapshot per question, for 7-day changes when Metaculus gives no history.
  const today = now.toISOString().slice(0, 10);
  const cutoff = new Date(now.getTime() - OUR_HISTORY_DAYS * 86400000).toISOString().slice(0, 10);
  const history = {};
  for (const q of questions) {
    const h = { ...(prevHist[q.id] || {}), [today]: q.value };
    history[q.id] = Object.fromEntries(Object.entries(h).filter(([d]) => d >= cutoff));
  }
  const failedRequests = raw.errors || [];
  return {
    forecasts: {
      dataAsOf: questions.reduce((m, q) => (q.updatedAt && q.updatedAt > m ? q.updatedAt : m), '') || null,
      partialError: failedRequests.length ? failedRequests.join('; ') : undefined,
      status: failedRequests.length ? 'stale' : 'ok',
      note: failedRequests.length ? `Some questions could not be fetched: ${failedRequests.join('; ')}` : '',
      data: { platform: cfg.platform, questions, skipped, history },
    },
    agi_date: {
      dataAsOf: today,
      data: {
        questions: agiQs
          .filter((q) => raw.posts[q.id])
          .map((q) => ({ id: q.id, label: q.label, url: `${SITE}${q.id}/`, series: agiHistory(raw.posts[q.id]) })),
      },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
