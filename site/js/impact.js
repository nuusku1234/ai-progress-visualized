// Estimated impact (automatic), version 1.1, item E6.
// The fixed, published formula. Shared by the data pipeline (scoring) and the page (which prints the
// formula from these same constants, so the page can never disagree with the code).
//
// score = 1 + records + notable + coverage + attention, rounded to the nearest whole number, 1 to 7.
// Expert-curated signals (records on METR, Epoch's Capabilities Index or a tracked benchmark, and Epoch's
// notable-models list) can add up to 2.75; attention signals (independent coverage, Hacker News points)
// up to 2.0. The highest possible total is 5.75, which rounds to 6: no mix of these signals gives 7,
// which the rubric reserves for changes to daily life for most people (the signals cannot see that).

export const IMPACT = {
  base: 1,
  records: {
    metr: 1.25, // a new frontier point on METR's task-length chart (any METR series, each kept separate)
    eci: 1.0, // a new top score on Epoch's Capabilities Index
    benchmark: 0.5, // a new best on one benchmark tracked on this page (each)
    benchmarkMax: 1.0,
    cap: 2.0,
  },
  notable: 0.75, // listed in Epoch AI's notable-models database
  coverage: { perExtraSource: 0.5, cap: 1.0 }, // independent source types beyond the first (3 types, so at most 1.0)
  attention: { minPoints: 100, fullPoints: 5000, cap: 1.0 }, // Hacker News points, log scale, capped
  min: 1,
  max: 7,
  provisionalDays: 90, // younger items are provisional (hollow dot) and re-scored on every update
  rescoreDays: 30, // the score at 30 days is recorded too
};

/** The highest total the formula can reach (computed, so the page and the tests never type it). */
export const MAX_TOTAL = IMPACT.base + IMPACT.records.cap + IMPACT.notable + IMPACT.coverage.cap + IMPACT.attention.cap;

// Independent source types for "coverage".
// Epoch AI and METR count as one type: their records are already scored above.
// arXiv is not used: its feeds give only today's titles, so there is no history to match.
export const SOURCE_TYPES = {
  lab: 'official lab blog',
  hn: 'Hacker News',
  records: 'Epoch AI or METR records',
};

/** Points from Hacker News: 0 at 100 points, the full cap at 5,000 points, on a log scale. */
export function attentionPoints(points) {
  const a = IMPACT.attention;
  if (!points || points < a.minPoints) return 0;
  return Math.min(a.cap, (a.cap * Math.log10(points / a.minPoints)) / Math.log10(a.fullPoints / a.minPoints));
}

/**
 * signals: { metrRecord: bool, eciRecord: bool, benchmarkRecords: [labels], notable: bool,
 *            sources: [types from SOURCE_TYPES], hnPoints: number }
 * Returns { score, raw, parts: [{ label, points }] } with every part that added something.
 */
export function scoreSignals(signals) {
  const r = IMPACT.records;
  const parts = [];
  let records = 0;
  if (signals.metrRecord) records += r.metr;
  if (signals.eciRecord) records += r.eci;
  const bench = Math.min(r.benchmarkMax, (signals.benchmarkRecords || []).length * r.benchmark);
  records += bench;
  const recordsCapped = Math.min(r.cap, records);
  if (recordsCapped > 0) {
    const what = [signals.metrRecord && 'METR task length', signals.eciRecord && "Epoch's Capabilities Index", ...(signals.benchmarkRecords || [])].filter(Boolean);
    parts.push({ label: `New record: ${what.join(', ')}`, points: recordsCapped });
  }
  if (signals.notable) parts.push({ label: "Listed in Epoch AI's notable models", points: IMPACT.notable });
  const types = [...new Set(signals.sources || [])];
  const coverage = Math.min(IMPACT.coverage.cap, Math.max(0, types.length - 1) * IMPACT.coverage.perExtraSource);
  if (coverage > 0) parts.push({ label: `Covered by ${types.length} independent source types (${types.map((t) => SOURCE_TYPES[t] || t).join(', ')})`, points: coverage });
  const att = attentionPoints(signals.hnPoints);
  if (att > 0) parts.push({ label: `${signals.hnPoints} points on Hacker News`, points: Math.round(att * 100) / 100 });
  const raw = IMPACT.base + parts.reduce((s, p) => s + p.points, 0);
  const score = Math.max(IMPACT.min, Math.min(IMPACT.max, Math.round(raw)));
  return { score, raw: Math.round(raw * 100) / 100, parts };
}

/** What the numbers mean. Fixed historical anchors: a guide for readers, never scored or plotted. */
export const RUBRIC = [
  { score: 1, text: 'Routine: a blog post, a small update, a story that drew little notice.' },
  { score: 2, text: 'Noticed: a notable model with little else, or a story many people read.' },
  { score: 3, text: 'Solid: a notable release that several independent sources covered.' },
  { score: 4, text: 'Big: a major release, often with a new record on a tracked measure.' },
  { score: 5, text: 'Major step, like AlphaGo beating Lee Sedol (2016).' },
  { score: 6, text: 'Turning point, like the launch of ChatGPT (2022).' },
  { score: 7, text: 'Reserved for changes to daily life for most people.' },
];
