// "Make the speed graspable" (version 1.1): plain arithmetic of the trend rates, the "compared with
// 5 years ago" numbers, the human-scale ladders and the "if the trend holds" projections.
// Pure functions of the data files, shared by the page (browser) and the tests (Node). No page access.
// Rule: one comparison uses one measurement series only, and says which.
import { DAY_MS, fitValueAt } from './trends.js';

export const YEAR_DAYS = 365.25;
const MONTH_DAYS = YEAR_DAYS / 12; // METR states doubling times in months of this length (3.61 months = 110 days)

const intFmt = new Intl.NumberFormat('en-US');
const dateOf = (s) => new Date(`${String(s).slice(0, 10)}T00:00:00Z`);
const addDays = (date, days) => new Date(dateOf(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
const yearsBetween = (a, b) => (dateOf(b) - dateOf(a)) / DAY_MS / YEAR_DAYS;
const minusYears = (date, years) => {
  const d = dateOf(date);
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
};

/** A multiplier rounded for "about" sentences: 4.7, 10, 54, 340, 1,000, 33,000. */
export function aboutTimes(x) {
  if (!Number.isFinite(x)) return '–';
  if (x < 9.95) return x.toFixed(1).replace(/\.0$/, '');
  const digits = Math.floor(Math.log10(x)) + 1;
  const r = Math.round(x / 10 ** (digits - 2)) * 10 ** (digits - 2);
  return intFmt.format(r);
}

/** Growth implied by a doubling time. */
export function doublingArithmetic(doublingDays) {
  const perYear = 2 ** (YEAR_DAYS / doublingDays);
  return { perYear, perThreeYears: perYear ** 3 };
}

/** Doubling time implied by a growth factor over a number of days. */
export function doublingFromGrowth(factor, days) {
  return (days * Math.LN2) / Math.log(factor);
}

/**
 * E2: one computed line per trend card. Inputs come from the card's own data file.
 *   doublingDays: the fitted doubling time; range: { low, high } doubling days (95% range) or null;
 *   rangeSource: who gave the range (e.g. "METR's").
 */
export function rateSentence({ doublingDays, range = null, rangeSource = '', lead = null }) {
  const a = doublingArithmetic(doublingDays);
  const head = lead || `Doubling every ${Math.round(doublingDays)} days`;
  let s = `${head} means about ${aboutTimes(a.perYear)}× a year, about ${aboutTimes(a.perThreeYears)}× in three years.`;
  if (range) {
    const fast = doublingArithmetic(range.low).perYear;
    const slow = doublingArithmetic(range.high).perYear;
    s += ` ${rangeSource} 95% range for the doubling time is ${Math.round(range.low)} to ${Math.round(range.high)} days, or about ${aboutTimes(slow)}× to ${aboutTimes(fast)}× a year.`;
  }
  return s;
}

/** For a growth factor measured over one period (e.g. chips sold in the last year). */
export function growthSentence(factor, days) {
  const dd = doublingFromGrowth(factor, days);
  const perYear = 2 ** (YEAR_DAYS / dd);
  return `Growing ${aboutTimes(factor)}× in the last year means doubling about every ${Math.round(dd)} days; at that pace, about ${aboutTimes(perYear ** 3)}× in three years.`;
}

/** A length of time in plain words, for "would take about …". */
export function humanDuration(seconds) {
  const unit = (n, w) => `${aboutTimes(n)} ${w}${aboutTimes(n) === '1' ? '' : 's'}`;
  if (seconds < 90) return unit(seconds, 'second');
  if (seconds < 90 * 60) return unit(seconds / 60, 'minute');
  if (seconds < 36 * 3600) return unit(seconds / 3600, 'hour');
  if (seconds < 60 * 86400) return unit(seconds / 86400, 'day');
  if (seconds < 2 * YEAR_DAYS * 86400) return unit(seconds / (MONTH_DAYS * 86400), 'month');
  return unit(seconds / (YEAR_DAYS * 86400), 'year');
}

// ---------------------------------------------------------------- METR helpers
function seriesFrontier(metr, seriesId) {
  return metr.models.filter((m) => m.series === seriesId && m.isSota).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** The METR series' doubling-time range in days, from METR's own 95% range in months (or null). */
export function metrDoublingRange(fit) {
  if (!fit?.doublingMonthsLow95 || !fit?.doublingMonthsHigh95) return null;
  return { low: fit.doublingMonthsLow95 * MONTH_DAYS, high: fit.doublingMonthsHigh95 * MONTH_DAYS };
}

// ---------------------------------------------------------------- E5: compared with 5 years ago
export const HERO_YEARS = 5;

/** Pick the point nearest to `target` among points dated on or before `last`; ties go to the earlier one. */
function nearestTo(points, target) {
  return points.reduce((best, p) => (!best || Math.abs(dateOf(p.date) - dateOf(target)) < Math.abs(dateOf(best.date) - dateOf(target)) ? p : best), null);
}

/**
 * Task length: the newest frontier point of a series against its frontier point nearest to 5 years earlier.
 * If no single series spans 5 years, the series (among those measured in the last year) whose span comes
 * closest is used for the whole comparison, and `shortSpan` says so.
 */
export function heroTaskLength(metr) {
  const newestOverall = metr.models.reduce((m, x) => (x.date > m ? x.date : m), '');
  const options = metr.series
    .map((s) => {
      const pts = seriesFrontier(metr, s.id);
      if (pts.length < 2) return null;
      const last = pts[pts.length - 1];
      if (yearsBetween(last.date, newestOverall) > 1) return null; // a series that stopped long ago is not "now"
      const first = nearestTo(pts.filter((p) => p !== last), minusYears(last.date, HERO_YEARS));
      return { series: s, first, last, years: yearsBetween(first.date, last.date) };
    })
    .filter(Boolean)
    .sort((a, b) => Math.abs(HERO_YEARS - a.years) - Math.abs(HERO_YEARS - b.years) || b.years - a.years);
  if (!options.length) return null;
  const pick = (o) => ({
    seriesId: o.series.id,
    seriesLabel: o.series.label,
    from: { model: o.first.name, date: o.first.date, minutes: o.first.p50Minutes },
    to: { model: o.last.name, date: o.last.date, minutes: o.last.p50Minutes },
    factor: o.last.p50Minutes / o.first.p50Minutes,
    years: o.years,
    shortSpan: o.years < HERO_YEARS - 0.5,
  });
  const main = pick(options[0]);
  // The newest series, as a separate comparison, when the main one is an older series.
  const primary = options.find((o) => o.series.id === metr.primarySeries);
  return { ...main, newest: primary && primary !== options[0] ? pick(primary) : null };
}

/** Training compute: the largest model on record now against the largest on record 5 years before it. */
export function heroCompute(compute) {
  const models = [...compute.models].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const to = compute.largest;
  const target = minusYears(to.date, HERO_YEARS);
  let from = null;
  for (const m of models) if (m.date <= target && (!from || m.flop > from.flop)) from = m;
  if (!from) return null;
  return {
    from: { model: from.model, org: from.org, date: from.date, flop: from.flop },
    to: { model: to.model, org: to.org, date: to.date, flop: to.flop },
    factor: to.flop / from.flop,
    years: yearsBetween(from.date, to.date),
    shortSpan: false,
  };
}

/**
 * AI chips: computing power one chip designer sold in the latest 4 quarters against the 4 quarters ending
 * 5 years earlier, or the first 4 quarters Epoch's data has. One designer only (Nvidia by default), because
 * Epoch's data adds other designers in later years, so a total would compare different sets of companies.
 */
export function heroChips(capacity, designer = 'Nvidia') {
  const qs = capacity.quarters.filter((q) => Number.isFinite(q.byDesigner[designer]));
  if (qs.length < 8) return null;
  const cum = (i) => qs[i].byDesigner[designer];
  const yearSales = (i) => cum(i) - (i >= 4 ? cum(i - 4) : 0); // cumulative since the first quarter of the data
  const last = qs.length - 1;
  const targetEnd = minusYears(qs[last].date, HERO_YEARS);
  let first = qs.findIndex((q) => q.date >= targetEnd);
  if (first < 3) first = 3; // the first full year of data
  const startOf = (i) => (i >= 4 ? qs[i - 4].date : null);
  return {
    designer,
    from: { start: startOf(first) || qs[0].date, startIsDataStart: first < 4, end: qs[first].date, h100e: yearSales(first) },
    to: { start: qs[last - 4].date, end: qs[last].date, h100e: yearSales(last) },
    factor: yearSales(last) / yearSales(first),
    years: yearsBetween(qs[first].date, qs[last].date),
    shortSpan: yearsBetween(qs[first].date, qs[last].date) < HERO_YEARS - 0.5,
    shareOfLatest: yearSales(last) / (capacity.quarters[capacity.quarters.length - 1].total - capacity.quarters[capacity.quarters.length - 5].total),
  };
}

// ---------------------------------------------------------------- E3: task-length ladder
export const TASK_RUNGS = [
  { id: 'minutes', label: 'A few minutes', minutes: 5 },
  { id: 'hour', label: 'An hour', minutes: 60 },
  { id: 'workday', label: 'A workday (8 hours)', minutes: 8 * 60 },
  { id: 'workweek', label: 'A work week (40 hours)', minutes: 40 * 60 },
  { id: 'workmonth', label: 'A work month (about 167 hours)', minutes: 10000 },
  { id: 'workyear', label: 'A work year (about 2,000 hours)', minutes: 2000 * 60 },
];

/** Date when an exponential trend reaches `value`, if growth continues at `doublingDays` from the line's last date. */
function dateTrendReaches(fit, value, doublingDays) {
  const anchor = fitValueAt(fit, fit.to);
  return addDays(fit.to, doublingDays * Math.log2(value / anchor));
}

/**
 * Each rung: the first measured frontier point at or above it in METR's newest series, or (if none) the
 * date METR's trend line reaches it, with a range from METR's 95% range of the doubling time.
 */
export function taskLadder(metr, rungs = TASK_RUNGS) {
  const series = metr.series.find((s) => s.id === metr.primarySeries);
  const pts = seriesFrontier(metr, metr.primarySeries);
  const range = metrDoublingRange(metr.fit);
  return {
    seriesLabel: series.label,
    longestTaskMinutes: series.longestTaskMinutes || null,
    firstMeasured: pts[0] ? { model: pts[0].name, date: pts[0].date } : null,
    rungs: rungs.map((r) => {
      const hit = pts.find((p) => p.p50Minutes >= r.minutes);
      if (hit) return { ...r, reached: { model: hit.name, date: hit.date, minutes: hit.p50Minutes, atSeriesStart: hit === pts[0] } };
      const central = dateTrendReaches(metr.fit, r.minutes, metr.fit.doublingDays);
      const early = range ? dateTrendReaches(metr.fit, r.minutes, range.low) : null;
      const late = range ? dateTrendReaches(metr.fit, r.minutes, range.high) : null;
      return { ...r, projected: { central, early, late }, beyondTasks: series.longestTaskMinutes ? r.minutes > series.longestTaskMinutes : false };
    }),
  };
}

// ---------------------------------------------------------------- E3: training-compute comparison
export const COMPUTE_BASE_YEARS = [2012, 2016, 2020];

/** "If training the largest model of {year} had taken one second, training today's largest would take about …" */
export function computeComparisons(compute, years = COMPUTE_BASE_YEARS) {
  const to = compute.largest;
  return years
    .map((y) => {
      const inYear = compute.models.filter((m) => m.date.startsWith(`${y}-`));
      if (!inYear.length) return null;
      const base = inYear.reduce((a, b) => (b.flop > a.flop ? b : a));
      const ratio = to.flop / base.flop;
      return { year: y, base: { model: base.model, org: base.org, date: base.date, flop: base.flop }, to: { model: to.model, date: to.date, flop: to.flop }, ratio, seconds: ratio, duration: humanDuration(ratio) };
    })
    .filter(Boolean);
}

// ---------------------------------------------------------------- E4: if the trend holds
/** Year of an ISO date, for "around {year}". */
export const yearOf = (d) => Number(String(d).slice(0, 4));

/** METR's 95% range for one measured model, in hours, e.g. "13 to 2,645 hours". */
function measuredRange(metr, last) {
  const m = metr.models.find((x) => x.series === metr.primarySeries && x.name === last.model && x.date === last.date);
  if (!m?.p50Low || !m?.p50High) return null;
  return `${intFmt.format(Math.round(m.p50Low / 60))} to ${intFmt.format(Math.round(m.p50High / 60))} hours`;
}

/** Projections that rest only on a fitted trend with a stated range. */
export function projections({ metr, compute }) {
  const out = [];
  if (metr?.fit) {
    const ladder = taskLadder(metr);
    const month = ladder.rungs.find((r) => r.id === 'workmonth');
    const last = metr.lastMeasured;
    if (month?.projected) {
      out.push({
        id: 'workmonth',
        what: 'AI agents finish, half the time, tasks that take a person a work month (about 167 hours)',
        central: month.projected.central,
        early: month.projected.early,
        late: month.projected.late,
        basis: `METR's trend line for its ${ladder.seriesLabel} task suites: doubling every ${Math.round(metr.fit.doublingDays)} days (95% range ${Math.round(metrDoublingRange(metr.fit).low)} to ${Math.round(metrDoublingRange(metr.fit).high)} days)`,
        lastMeasured: { model: last.model, date: last.date, value: last.value },
        caveat: [
          month.beyondTasks ? `METR's longest task takes a person about ${Math.round(ladder.longestTaskMinutes / 60)} hours, so this could not be measured with today's tasks.` : '',
          measuredRange(metr, last) ? `The range covers only the growth rate. The last measurement itself is uncertain: METR's 95% range for ${last.model} is ${measuredRange(metr, last)}.` : '',
        ].filter(Boolean).join(' '),
      });
    }
    // Version 1.3 (F1): the work year, from the same rung logic and the same series.
    const year = ladder.rungs.find((r) => r.id === 'workyear');
    if (year?.projected) {
      out.push({
        id: 'workyear',
        what: 'AI agents finish, half the time, tasks that take a person a work year (about 2,000 hours)',
        central: year.projected.central,
        early: year.projected.early,
        late: year.projected.late,
        basis: `the same METR trend line (doubling every ${Math.round(metr.fit.doublingDays)} days)`,
        lastMeasured: { model: last.model, date: last.date, value: last.value },
        caveat: year.beyondTasks ? `METR's longest task takes a person about ${Math.round(ladder.longestTaskMinutes / 60)} hours, so a work year is far beyond what today's tasks can measure.` : '',
      });
    }
  }
  if (compute?.fit?.doublingDaysLow95) {
    const f = compute.fit;
    const target = compute.largest.flop * 100;
    out.push({
      id: 'compute100',
      what: `The largest training run uses 100 times the compute of ${compute.largest.model}`,
      central: dateTrendReaches(f, target, f.doublingDays),
      early: dateTrendReaches(f, target, f.doublingDaysLow95),
      late: dateTrendReaches(f, target, f.doublingDaysHigh95),
      basis: `Trend through Epoch AI's largest-at-release models since ${yearOf(f.from)}: about ${aboutTimes(f.growthPerYear)}× a year (95% range of the fit ${aboutTimes(2 ** (YEAR_DAYS / f.doublingDaysHigh95))}× to ${aboutTimes(2 ** (YEAR_DAYS / f.doublingDaysLow95))}×)`,
      lastMeasured: { model: compute.largest.model, date: compute.largest.date, value: compute.largest.flop },
      caveat: '',
    });
  }
  return out;
}

// ---------------------------------------------------------------- version 1.2 (F1): live counters
// Honest rate counters, like a world-population clock: each grows at a rate measured from a data file,
// from zero when the page opens or from midnight UTC. Pure functions; the page only animates them.
export const SECONDS_PER_YEAR = YEAR_DAYS * 86400;
const midnightUtc = (ms) => Math.floor(ms / DAY_MS) * DAY_MS;

/** AI chip sales over the latest four quarters (all chip makers), as a rate. Units: H100-equivalents. */
export function chipRate(capacity) {
  const q = capacity?.quarters || [];
  if (q.length < 5) return null;
  const last = q[q.length - 1];
  const yearAgo = q[q.length - 5];
  const days = (dateOf(last.date) - dateOf(yearAgo.date)) / DAY_MS;
  const sold = last.total - yearAgo.total;
  return { from: yearAgo.date, to: last.date, days, sold, perYear: (sold * YEAR_DAYS) / days, perSecond: sold / (days * 86400) };
}

/** New AI papers per second at the pace of the past 7 days of arXiv submissions. */
export function paperRate(arxiv) {
  const w = arxiv?.weekSubmitted;
  if (!w?.count) return null;
  const days = w.from && w.to ? Math.max(1, (dateOf(w.to) - dateOf(w.from)) / DAY_MS) : 7;
  return { from: w.from, to: w.to, days, count: w.count, perDay: w.count / days, perSecond: w.count / (days * 86400) };
}

/**
 * The next doubling of METR's trend, counted from the last measurement: the first date after now that is a
 * whole number of doubling times after it, and the task length the trend gives there.
 */
export function nextDoubling(metr, nowMs) {
  const last = metr?.lastMeasured;
  const dd = metr?.fit?.doublingDays;
  if (!last || !dd) return null;
  const start = dateOf(last.date).getTime();
  const k = Math.max(1, Math.floor((nowMs - start) / (dd * DAY_MS)) + 1);
  const at = start + k * dd * DAY_MS;
  return { at, k, minutes: last.value * 2 ** k, last, doublingDays: dd, msLeft: at - nowMs };
}

/** The newest model from the major labs on this page (from lab_releases), and when it came out. */
export function newestModel(labReleases) {
  const labs = labReleases?.labs || [];
  let best = null;
  for (const l of labs) if (l.latestModel && (!best || l.latestModel.date > best.date)) best = { ...l.latestModel, lab: l.lab };
  return best && { ...best, atMs: dateOf(best.date).getTime() };
}

/** Days, hours, minutes and seconds of a duration in milliseconds. */
export function dhms(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Counter values at a moment: openedMs is when the page opened. */
export function counterValues({ chips, papers }, nowMs, openedMs) {
  return {
    chipsSinceOpen: chips ? chips.perSecond * Math.max(0, nowMs - openedMs) / 1000 : null,
    chipsToday: chips ? chips.perSecond * (nowMs - midnightUtc(nowMs)) / 1000 : null,
    papersToday: papers ? papers.perSecond * (nowMs - midnightUtc(nowMs)) / 1000 : null,
  };
}

// ---------------------------------------------------------------- version 1.2 (F4): feel the exponential
// Human-scale marks for the doubling picture (minutes of a skilled person's work).
export const HUMAN_MARKS = [
  { id: 'coffee', label: 'a coffee break', minutes: 15 },
  { id: 'hour', label: 'an hour', minutes: 60 },
  { id: 'workday', label: 'a workday', minutes: 8 * 60 },
  { id: 'workweek', label: 'a work week', minutes: 40 * 60 },
  { id: 'workmonth', label: 'a work month', minutes: 10000 },
  { id: 'workyear', label: 'a work year', minutes: 2000 * 60 },
];

/**
 * Steps one doubling time apart, anchored on METR's last measurement (as the live countdown is):
 *   - up to that measurement, each step shows the longest task any frontier model in METR's newest series
 *     had been measured at by that date (real measurements, so the steps are uneven);
 *   - after it, each step doubles the last measurement: "if this pace continues".
 * From the first step after METR's first frontier model to the first step at or past a work year.
 * Each step names the human-scale marks it passed.
 */
export function doublingSteps(metr, { maxSteps = 40 } = {}) {
  const fit = metr?.fit;
  const last = metr?.lastMeasured;
  if (!fit || !last) return [];
  const dd = fit.doublingDays;
  const pts = seriesFrontier(metr, metr.primarySeries);
  if (!pts.length) return [];
  const firstK = Math.ceil((dateOf(pts[0].date) - dateOf(last.date)) / DAY_MS / dd);
  const steps = [];
  let passed = 0;
  for (let k = firstK; steps.length < maxSteps; k++) {
    const date = addDays(last.date, k * dd);
    let minutes;
    let model = null;
    if (k <= 0) {
      const best = pts.filter((p) => p.date <= date).reduce((a, b) => (!a || b.p50Minutes > a.p50Minutes ? b : a), null);
      minutes = best.p50Minutes;
      model = best.name;
    } else minutes = last.value * 2 ** k;
    const marks = [];
    const reached = [];
    while (passed < HUMAN_MARKS.length && minutes >= HUMAN_MARKS[passed].minutes) {
      const mark = HUMAN_MARKS[passed++];
      marks.push(mark);
      // A measured mark keeps the date the first top model actually reached it (as the task ladder shows),
      // which can fall between two squares.
      const first = k <= 0 ? pts.find((p) => p.p50Minutes >= mark.minutes) : null;
      reached.push(first ? { label: mark.label, date: first.date, model: first.name, minutes: first.p50Minutes } : { label: mark.label });
    }
    steps.push({ k, date, minutes, projected: k > 0, model, marks: marks.map((m) => m.label), reached });
    if (passed >= HUMAN_MARKS.length) break;
  }
  return steps;
}
