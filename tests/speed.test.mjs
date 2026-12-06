// Version 1.1: rates in plain arithmetic (E2), ladders (E3), projections (E4), compared with 5 years ago (E5).
// Every expected value below is recomputed here by hand from the saved source samples, not copied from the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import metr from '../scripts/sources/metr.mjs';
import epochModels from '../scripts/sources/epoch-models.mjs';
import epochCapacity from '../scripts/sources/epoch-capacity.mjs';
import {
  aboutTimes, doublingArithmetic, rateSentence, growthSentence, humanDuration, metrDoublingRange,
  heroTaskLength, heroCompute, heroChips, taskLadder, computeComparisons, projections,
} from '../site/js/speed.js';

const fx = { fixtures: true, out: 'tmp/test-none' };
const DAY = 86400000;
async function data() {
  const m = metr.parse(await metr.getRaw(fx)).metr_horizon.data;
  const c = epochModels.parse(await epochModels.getRaw(fx), { now: new Date('2026-12-05T00:00:00Z') }).epoch_compute.data;
  const k = epochCapacity.parse(await epochCapacity.getRaw(fx)).epoch_capacity.data;
  return { metr: m, compute: c, capacity: k };
}
const dayOf = (iso) => Date.parse(`${iso}T00:00:00Z`) / DAY;

test('E2: doubling arithmetic and the plain-words rate line', () => {
  const a = doublingArithmetic(110);
  assert.ok(Math.abs(a.perYear - 2 ** (365.25 / 110)) < 1e-12);
  assert.ok(Math.abs(a.perYear - 9.99) < 0.01, '110 days is about 10x a year');
  assert.ok(Math.abs(a.perThreeYears - 997.5) < 1, 'about 1,000x in three years');
  assert.equal(aboutTimes(9.9975), '10');
  assert.equal(aboutTimes(999.26), '1,000');
  assert.equal(aboutTimes(4.7466), '4.7');
  assert.equal(aboutTimes(54.3), '54');
  assert.equal(aboutTimes(106.9), '110');
  assert.equal(rateSentence({ doublingDays: 109.963 }), 'Doubling every 110 days means about 10× a year, about 1,000× in three years.');
  // METR's 95% range 2.08267 to 4.93514 months = 63.4 to 150.2 days = about 54x to 5.4x a year.
  const s = rateSentence({ doublingDays: 109.963, range: metrDoublingRange({ doublingMonthsLow95: 2.08267, doublingMonthsHigh95: 4.93514 }), rangeSource: "METR's" });
  assert.match(s, /METR's 95% range for the doubling time is 63 to 150 days, or about 5\.4× to 54× a year\.$/);
  // Chips: 2.59x in 365 days -> doubling every 365*ln2/ln2.59 = 266 days; 2.59^3 = 17.4.
  assert.equal(growthSentence(2.5927, 365), 'Growing 2.6× in the last year means doubling about every 266 days; at that pace, about 17× in three years.');
});

test('E2: plain durations', () => {
  assert.equal(humanDuration(2993.6), '50 minutes');
  assert.equal(humanDuration(1.5667e9), '50 years');
  assert.equal(humanDuration(141994), '1.6 days');
  assert.equal(humanDuration(1), '1 second');
});

test('E5: compared with 5 years ago, recomputed by hand from the samples', async () => {
  const { metr: m, compute, capacity } = await data();
  // Task length: no METR series spans 5 years; Time Horizon 1.1 comes closest (GPT-4 to Claude Mythos Preview Early).
  const t = heroTaskLength(m);
  assert.equal(t.seriesId, 'th11');
  assert.equal(t.from.model, 'GPT-4');
  assert.equal(t.to.model, 'Claude Mythos Preview Early');
  assert.ok(Math.abs(t.factor - 1044.780145 / 3.987428) < 1e-9);
  assert.equal(Math.round(t.factor), 262);
  assert.ok(t.shortSpan && Math.abs(t.years - 3.07) < 0.01);
  assert.equal(t.newest.seriesId, 'th2', 'the newest series is shown as its own comparison');
  assert.equal(Math.round(2416.33 / 7.11244), Math.round(t.newest.factor));
  // Compute: largest on record now (GPT-6 Astra, 9.4e26) vs largest on record on 2021-09-03 (FLAN 137B, 2.047e24).
  const c = heroCompute(compute);
  assert.equal(c.to.model, 'GPT-6 Astra');
  assert.equal(c.from.model, 'FLAN 137B');
  assert.equal(Math.round(9.4e26 / 2.047e24), Math.round(c.factor));
  assert.equal(Math.round(c.factor), 459);
  // Chips: Nvidia sales in 2022 (cumulative at 2022-12-31) vs the year to 2026-06-30.
  const k = heroChips(capacity);
  assert.equal(k.from.h100e, 289671);
  assert.equal(k.to.h100e, 20987084 - 8317762);
  assert.equal(Math.round(k.factor), 44);
  assert.ok(k.shortSpan, 'the chip data starts in 2022, so the span is shorter than 5 years');
});

test('E3: task-length ladder uses one series; reached rungs and projected rungs', async () => {
  const { metr: m } = await data();
  const L = taskLadder(m);
  assert.equal(L.seriesLabel, 'TH1.1 + TH2');
  const r = Object.fromEntries(L.rungs.map((x) => [x.id, x]));
  assert.equal(r.minutes.reached.model, 'GPT-4o');
  assert.ok(r.minutes.reached.atSeriesStart);
  assert.equal(r.hour.reached.model, 'GPT-5');
  assert.equal(r.workday.reached.model, 'Claude Opus 4.7');
  assert.equal(r.workweek.reached.model, 'GPT-6 Astra');
  // Work month (10,000 minutes) by hand from METR's line: log2(v) = a + b * days since 1970.
  const f = m.fit;
  const central = new Date(((Math.log2(10000) - f.log2Intercept) / f.log2PerDay) * DAY).toISOString().slice(0, 10);
  assert.ok(Math.abs(dayOf(r.workmonth.projected.central) - dayOf(central)) <= 1, `${r.workmonth.projected.central} vs ${central}`);
  // Range: from the line's value on its last date, at METR's fastest and slowest doubling times.
  const anchor = 2 ** (f.log2Intercept + f.log2PerDay * dayOf(f.to));
  const early = dayOf(f.to) + 2.08267 * (365.25 / 12) * Math.log2(10000 / anchor);
  const late = dayOf(f.to) + 4.93514 * (365.25 / 12) * Math.log2(10000 / anchor);
  assert.ok(Math.abs(dayOf(r.workmonth.projected.early) - early) <= 1);
  assert.ok(Math.abs(dayOf(r.workmonth.projected.late) - late) <= 1);
  assert.ok(r.workyear.beyondTasks, 'a work year is longer than the longest task METR has');
  assert.ok(!r.workmonth.beyondTasks);
});

test('E3: training compute made into time', async () => {
  const { compute } = await data();
  const cs = computeComparisons(compute);
  assert.deepEqual(cs.map((c) => c.year), [2012, 2016, 2020]);
  assert.equal(cs[0].base.model, 'Unsupervised High-level Feature Learner');
  assert.equal(cs[0].duration, '50 years'); // 9.4e26 / 6e17 = 1.57e9 seconds
  assert.equal(cs[1].base.model, 'GNMT');
  assert.equal(cs[1].duration, '1.6 days'); // 9.4e26 / 6.62e21 = 141,994 seconds
  assert.equal(cs[2].base.model, 'GPT-3 175B (davinci)');
  assert.equal(cs[2].duration, '50 minutes'); // 9.4e26 / 3.14e23 = 2,994 seconds
});

test('E4: projections reproduced by hand', async () => {
  const { metr: m, compute } = await data();
  assert.ok(compute.fit.doublingDaysLow95 < compute.fit.doublingDays && compute.fit.doublingDays < compute.fit.doublingDaysHigh95, 'the compute fit has a 95% range');
  const ps = projections({ metr: m, compute });
  assert.deepEqual(ps.map((p) => p.id), ['workmonth', 'workyear', 'compute100']);
  const c = ps[2];
  // Version 1.3: the work year, by hand from METR's trend line: 2,000 hours = 120,000 minutes.
  const y = ps[1];
  const fy = m.fit;
  const anchor = 2 ** (fy.log2Intercept + fy.log2PerDay * (Date.parse(`${fy.to}T00:00:00Z`) / DAY));
  const yearCentral = new Date(Date.parse(`${fy.to}T00:00:00Z`) + fy.doublingDays * Math.log2(120000 / anchor) * DAY).toISOString().slice(0, 10);
  assert.ok(Math.abs(dayOf(y.central) - dayOf(yearCentral)) <= 1, `${y.central} vs ${yearCentral}`);
  assert.ok(y.early < y.central && y.central < y.late && y.central > ps[0].central);
  const f = compute.fit;
  const target = 100 * 9.4e26;
  const central = new Date(((Math.log2(target) - f.log2Intercept) / f.log2PerDay) * DAY).toISOString().slice(0, 10);
  assert.ok(Math.abs(dayOf(c.central) - dayOf(central)) <= 1, `${c.central} vs ${central}`);
  assert.ok(c.early < c.central && c.central < c.late);
  assert.match(ps[0].caveat, /13 to 2,645 hours/, "the measurement's own range is stated");
});
