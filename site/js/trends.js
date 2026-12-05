// Trend math shared by the data pipeline (Node) and the page (browser).
// Keep it small and dependency-free.

export const DAY_MS = 86400000;

export function toDays(date) {
  return new Date(date).getTime() / DAY_MS;
}

/** Ordinary least squares on (x, y). */
export function linearFit(xs, ys) {
  const n = xs.length;
  if (n < 2) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i]; sy += ys[i];
    sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; syy += ys[i] * ys[i];
  }
  const den = n * sxx - sx * sx;
  if (den === 0) return null;
  const slope = (n * sxy - sx * sy) / den;
  const intercept = (sy - slope * sx) / n;
  const ssTot = syy - (sy * sy) / n;
  let ssRes = 0;
  for (let i = 0; i < n; i++) ssRes += (ys[i] - (slope * xs[i] + intercept)) ** 2;
  // Standard error of the slope (for a 95% range of the growth rate).
  const sxxC = sxx - (sx * sx) / n;
  const slopeSe = n > 2 && sxxC > 0 ? Math.sqrt(ssRes / (n - 2) / sxxC) : null;
  return { slope, intercept, r2: ssTot > 0 ? 1 - ssRes / ssTot : 1, n, slopeSe };
}

/** Two-sided 95% quantile of Student's t with df degrees of freedom (Cornish-Fisher; within 0.1% for df >= 5). */
export function t95(df) {
  const z = 1.959964;
  return z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2) + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3);
}

/**
 * Fit exponential growth: log2(value) = a + b * days.
 * Returns doubling time in days and growth factor per year.
 * points: [{ date: 'YYYY-MM-DD', value: number > 0 }]
 */
export function fitExponential(points) {
  const pts = points.filter((p) => p.value > 0);
  const fit = linearFit(pts.map((p) => toDays(p.date)), pts.map((p) => Math.log2(p.value)));
  if (!fit || fit.slope <= 0) return null;
  // 95% range of the doubling time from the slope's standard error (faster growth = shorter doubling).
  const half = fit.slopeSe ? t95(fit.n - 2) * fit.slopeSe : null;
  const range = half && fit.slope - half > 0 ? { doublingDaysLow95: 1 / (fit.slope + half), doublingDaysHigh95: 1 / (fit.slope - half) } : {};
  return {
    ...range,
    log2PerDay: fit.slope,
    log2Intercept: fit.intercept,
    doublingDays: 1 / fit.slope,
    growthPerYear: 2 ** (fit.slope * 365.25),
    r2: fit.r2,
    n: fit.n,
    from: pts[0].date,
    to: pts[pts.length - 1].date,
  };
}

/** Value of an exponential fit line at a date. */
export function fitValueAt(fit, date) {
  return 2 ** (fit.log2Intercept + fit.log2PerDay * toDays(date));
}

/** Linear fit: value = a + b * days. */
export function fitLinear(points) {
  const fit = linearFit(points.map((p) => toDays(p.date)), points.map((p) => p.value));
  if (!fit) return null;
  return { perDay: fit.slope, intercept: fit.intercept, perYear: fit.slope * 365.25, r2: fit.r2, n: fit.n,
    from: points[0].date, to: points[points.length - 1].date };
}

/**
 * Points that set a new record when sorted by date (the "frontier").
 * items: [{ date, value, ... }]
 */
export function runningRecords(items) {
  const sorted = [...items].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.value - a.value));
  const out = [];
  let best = -Infinity;
  for (const it of sorted) {
    if (it.value > best) {
      best = it.value;
      out.push(it);
    }
  }
  return out;
}

/**
 * Trend estimate anchored at the last real measurement:
 * at the anchor date it equals the measured value exactly, then grows at the fitted rate.
 */
export function exponentialEstimate(anchor, doublingDays, atMs) {
  const days = (atMs - new Date(anchor.date).getTime()) / DAY_MS;
  return anchor.value * 2 ** (days / doublingDays);
}

export function linearEstimate(anchor, perDay, atMs) {
  const days = (atMs - new Date(anchor.date).getTime()) / DAY_MS;
  return anchor.value + perDay * days;
}

// ---- Old measurements (owner's decision, fix run 1) ----
// A ticker whose last real measurement is more than this many days old stops ticking:
// the measured value becomes the big number, and the trend estimate becomes one small "if the trend held" line.
export const MAX_TICKING_AGE_DAYS = 90;

/** Whole days between a measurement's date (YYYY-MM-DD, UTC) and now. */
export function measurementAgeDays(date, atMs) {
  return Math.floor((atMs - new Date(`${String(date).slice(0, 10)}T00:00:00Z`).getTime()) / DAY_MS);
}

/** 'ticking' (v1 behavior: the estimate is the big number) or 'held' (the measurement is the big number). */
export function tickerMode(date, atMs) {
  return measurementAgeDays(date, atMs) > MAX_TICKING_AGE_DAYS ? 'held' : 'ticking';
}

// ---- Singularity meter (a playful composite, documented in DECISIONS.md) ----
export const METER = {
  // METR 50% time horizon on a log scale: 1 minute = 0, one work-year (2,000 hours) = 100.
  horizonMinMinutes: 1,
  horizonMaxMinutes: 2000 * 60,
  // Epoch Capabilities Index: 100 = 0, 200 = 100 (straight line).
  eciMin: 100,
  eciMax: 200,
};

const clamp = (x) => Math.max(0, Math.min(100, x));

export function meterComponents({ horizonMinutes, eciTop, agiBy2030Probability }) {
  const parts = [];
  if (horizonMinutes > 0) {
    parts.push({
      id: 'horizon',
      label: 'METR time horizon',
      input: horizonMinutes,
      score: clamp((100 * Math.log(horizonMinutes / METER.horizonMinMinutes)) / Math.log(METER.horizonMaxMinutes / METER.horizonMinMinutes)),
    });
  }
  if (Number.isFinite(eciTop)) {
    parts.push({
      id: 'eci',
      label: 'Epoch Capabilities Index (top model)',
      input: eciTop,
      score: clamp((100 * (eciTop - METER.eciMin)) / (METER.eciMax - METER.eciMin)),
    });
  }
  if (Number.isFinite(agiBy2030Probability)) {
    parts.push({
      id: 'agi2030',
      label: 'Metaculus: chance of weakly general AI before 2030',
      input: agiBy2030Probability,
      score: clamp(100 * agiBy2030Probability),
    });
  }
  return parts;
}

export function meterValue(parts) {
  if (!parts.length) return null;
  return parts.reduce((s, p) => s + p.score, 0) / parts.length;
}
