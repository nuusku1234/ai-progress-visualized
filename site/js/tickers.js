// What a trend ticker shows, as plain data (no page access), so it can be tested in Node.
// Owner's rule (fix run 1): a measurement more than 90 days old is shown as "last measured";
// the trend estimate then moves to one small "If the trend held" line and stops ticking.
import { esc, fmtDate, fmtMinutes, fmtMinutesPrecise, fmtHoursAbout, sci } from './format.js';
import { exponentialEstimate, linearEstimate, tickerMode } from './trends.js';

/**
 * spec: { last: { date, value }, measuredText, whoHtml (model, date), rateHtml, precise(t), about(t) }
 * Returns { mode, tag, measuredHtml, value(t), estimateText }.
 *   mode 'ticking': value(t) is the ticking estimate; estimateText is null.
 *   mode 'held':    value(t) is the measured value (constant); estimateText is the small line.
 */
export function tickerView(spec, nowMs) {
  const mode = tickerMode(spec.last.date, nowMs);
  if (mode === 'ticking') {
    return {
      mode,
      tag: 'trend estimate',
      measuredHtml: `Last measured: <strong>${esc(spec.measuredText)}</strong> (${spec.whoHtml}). ${spec.rateHtml}.`,
      value: (t) => spec.precise(t),
      estimateText: null,
    };
  }
  return {
    mode,
    tag: `last measured, ${fmtDate(spec.last.date)}`,
    measuredHtml: `${spec.whoHtml}. ${spec.rateHtml}.`,
    value: () => spec.measuredText,
    estimateText: `If the trend held: about ${spec.about(nowMs)} today (not measured).`,
  };
}

/** The three trend tickers' specs, built from the data files. Missing data gives null. */
export function tickerSpecs(D) {
  const out = {};
  const m = D.metr_horizon;
  if (m?.data?.fit && m.data.lastMeasured) {
    const last = m.data.lastMeasured;
    const dd = m.data.fit.doublingDays;
    out.horizon = {
      last,
      measuredText: fmtMinutes(last.value),
      whoHtml: `${esc(last.model)}, released ${esc(fmtDate(last.date))}${last.series ? `, METR ${esc(last.series)} tasks` : ''}`,
      rateHtml: `Doubling every ${Math.round(dd)} days`,
      precise: (t) => fmtMinutesPrecise(exponentialEstimate(last, dd, t)),
      about: (t) => fmtHoursAbout(exponentialEstimate(last, dd, t)),
    };
  }
  const c = D.epoch_compute;
  if (c?.data?.fit && c.data.largest) {
    const last = { date: c.data.largest.date, value: c.data.largest.flop };
    const dd = c.data.fit.doublingDays;
    out.compute = {
      last,
      measuredText: `${sci(last.value, 1)} FLOP`,
      whoHtml: `${esc(c.data.largest.model)}, ${esc(fmtDate(last.date))}`,
      rateHtml: `Growing about ${c.data.fit.growthPerYear.toFixed(1)}× a year`,
      precise: (t) => `${sci(exponentialEstimate(last, dd, t), 8)} FLOP`,
      about: (t) => `${sci(exponentialEstimate(last, dd, t), 1)} FLOP`,
    };
  }
  const e = D.epoch_eci;
  if (e?.data?.fit && e.data.top) {
    const last = { date: e.data.top.date, value: e.data.top.value };
    out.eci = {
      last,
      measuredText: last.value.toFixed(1),
      whoHtml: `${esc(e.data.top.model)}, ${esc(fmtDate(last.date))}`,
      rateHtml: `Rising about ${e.data.fit.perYear.toFixed(0)} points a year`,
      precise: (t) => linearEstimate(last, e.data.fit.perDay, t).toFixed(6),
      about: (t) => linearEstimate(last, e.data.fit.perDay, t).toFixed(1),
    };
  }
  return out;
}
