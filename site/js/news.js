// Version 1.3 (F3, F8): which news a visitor sees first. Pure, shared by the page and the tests.
// The default list (12 items; the page shows 6, then "Show more" for the other 6):
//   1. real advances (new models, records, research results), biggest impact score first, then newest;
//   2. then other AI news about models, products, research and tools, ranked by Hacker News points that
//      count half as much for each day of age (an official lab post without Hacker News points counts as
//      100 points, the least a story needs to enter the feed).
// Business, finance, drama or controversy, policy, police and lawsuits, opinion, marketing and old reposts
// never enter the default list; they stay behind "Show all news".
//
// Version 1.4 (G3): news by time period, from the news archive (data/news.json, about a year). Short periods
// (last hour, today = the last 24 hours, 7 days) list the newest first, with real advances marked by their
// score. Long periods (30 days, 3 months, a year) list the biggest events first: impact score, then date,
// one entry per event (a model's lab post and its Hacker News threads are one event). The same stories are
// left out of the default list as in version 1.3; "Show all news" lists everything else in the period.

export const NEWS_DEFAULT = 12;
export const NEWS_FIRST = 6;
export const NEWS_LEFT_OUT = ['business', 'finance', 'drama', 'policy', 'opinion', 'marketing', 'old'];
export const LAB_POST_POINTS = 100;
const HALF_LIFE_HOURS = 24;
const HOUR = 3600e3;
const DAY = 24 * HOUR;

/** Points with age: points × 0.5^(hours old / 24). */
export function newsRank(item, nowMs) {
  const pts = item.kind === 'hn' ? item.points || 0 : Math.max(item.points || 0, LAB_POST_POINTS);
  const hours = Math.max(0, (nowMs - new Date(item.publishedAt).getTime()) / 3.6e6);
  return pts * 0.5 ** (hours / HALF_LIFE_HOURS);
}

/** Returns { top, rest } with a plain reason on each top item (why it made the list). Version 1.3 feed order. */
export function pickNews(items, nowMs, n = NEWS_DEFAULT) {
  const real = items.filter((i) => i.impact?.real)
    .sort((a, b) => (b.impact.score - a.impact.score) || (a.publishedAt < b.publishedAt ? 1 : -1))
    .map((i) => ({ ...i, why: `Real advance, impact score ${i.impact.score}: ${i.impact.rule}` }));
  const others = items.filter((i) => !i.impact?.real && !NEWS_LEFT_OUT.includes(i.impact?.category))
    .map((i) => ({ i, r: newsRank(i, nowMs) }))
    .sort((a, b) => b.r - a.r)
    .map(({ i, r }) => ({ ...i, why: `Other AI news (${i.impact?.category === 'product' ? 'product or tool' : 'models, research or tools'}): ${i.kind === 'hn' ? `${i.points} points` : `official ${i.source} post`}, ${Math.round(r)} after age` }));
  const top = [...real, ...others].slice(0, n);
  const ids = new Set(top.map((i) => i.id));
  return { top, rest: items.filter((i) => !ids.has(i.id)) };
}

// ---------------------------------------------------------------- version 1.4 (G3): periods
export const PERIODS = [
  { id: 'hour', label: 'Last hour', ms: HOUR, order: 'newest', empty: 'Nothing new in the last hour yet.' },
  { id: 'today', label: 'Today', ms: DAY, order: 'newest', empty: 'Nothing new today yet.' },
  { id: 'week', label: '7 days', ms: 7 * DAY, order: 'newest', empty: 'Nothing new in the last 7 days.' },
  { id: 'month', label: '30 days', ms: 30 * DAY, order: 'biggest', empty: 'Nothing in the last 30 days.' },
  { id: 'quarter', label: '3 months', ms: 90 * DAY, order: 'biggest', empty: 'Nothing in the last 3 months.' },
  { id: 'year', label: 'Year', ms: 365 * DAY, order: 'biggest', empty: 'Nothing in the last year.' },
];
export const DEFAULT_PERIOD = 'today';
/** A period may start this long before the oldest kept headline and still count as complete (rounding of days). */
const COVERAGE_SLACK = 2 * DAY;

export const isReal = (i) => i.category === 'model' || i.category === 'research';
export const timeOf = (at) => new Date(String(at).length === 10 ? `${at}T00:00:00Z` : at).getTime();
const newest = (a, b) => timeOf(b.at) - timeOf(a.at);
const biggest = (a, b) => b.score - a.score || newest(a, b);
/** Within one event, the entry that speaks for it: an official post first, then the most points, then the oldest. */
const lead = (a, b) => (a.kind === 'lab' ? 0 : 1) - (b.kind === 'lab' ? 0 : 1) || (b.points || 0) - (a.points || 0) || timeOf(a.at) - timeOf(b.at);

/**
 * The news for one period: { top (the default list, up to n), rest ("Show all news"), total, note }.
 * note is set when the archive cannot fill the period with every headline (older ones keep only items
 * that scored 2 or more).
 */
export function newsForPeriod(archive, periodId, nowMs, n = NEWS_DEFAULT) {
  const p = PERIODS.find((x) => x.id === periodId) || PERIODS.find((x) => x.id === DEFAULT_PERIOD);
  const start = nowMs - p.ms;
  const inPeriod = (archive?.items || []).filter((i) => { const t = timeOf(i.at); return t > start && t <= nowMs + 5 * 60e3; });
  let top;
  let rest;
  if (p.order === 'newest') {
    const sorted = [...inPeriod].sort(newest);
    top = sorted.filter((i) => !NEWS_LEFT_OUT.includes(i.category)).slice(0, n);
    const ids = new Set(top);
    rest = sorted.filter((i) => !ids.has(i));
  } else {
    // One entry per event, chosen by `lead`; events by impact score, then newest.
    const byEvent = new Map();
    for (const i of [...inPeriod].sort(lead)) if (!byEvent.has(i.event)) byEvent.set(i.event, i);
    const events = [...byEvent.values()].sort(biggest);
    top = events.filter((i) => !NEWS_LEFT_OUT.includes(i.category)).slice(0, n);
    const ids = new Set(top);
    rest = [...inPeriod].filter((i) => !ids.has(i)).sort(biggest);
  }
  const from = archive?.headlinesFrom ? timeOf(archive.headlinesFrom) : null;
  const note = from && start < from - COVERAGE_SLACK ? { before: archive.headlinesFrom } : null;
  return { period: p, top, rest, total: inPeriod.length, note };
}

/** How many stories in the default lists arrived after a moment (for "since your last visit"). */
export function newSince(archive, sinceMs, nowMs) {
  return (archive?.items || []).filter((i) => { const t = timeOf(i.at); return t > sinceMs && t <= nowMs && !NEWS_LEFT_OUT.includes(i.category); }).length;
}
