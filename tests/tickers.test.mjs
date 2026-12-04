// C2: old measurements do not become headline estimates.
import test from 'node:test';
import assert from 'node:assert/strict';
import metr from '../scripts/sources/metr.mjs';
import epochModels from '../scripts/sources/epoch-models.mjs';
import epochBenchmarks from '../scripts/sources/epoch-benchmarks.mjs';
import { tickerMode, measurementAgeDays, MAX_TICKING_AGE_DAYS, meterComponents } from '../site/js/trends.js';
import { tickerSpecs, tickerView } from '../site/js/tickers.js';

const fx = { fixtures: true, out: 'tmp/test-none' };
const at = (iso) => new Date(iso).getTime();

async function fixtureData(now) {
  const m = metr.parse(await metr.getRaw(fx));
  const c = epochModels.parse(await epochModels.getRaw(fx), { now: new Date(now) });
  const b = epochBenchmarks.parse(await epochBenchmarks.getRaw(fx));
  return { metr_horizon: m.metr_horizon, epoch_compute: c.epoch_compute, epoch_eci: b.epoch_eci };
}

test('ticker mode: 90 days or less keeps ticking, more than 90 days is held', () => {
  assert.equal(MAX_TICKING_AGE_DAYS, 90);
  assert.equal(measurementAgeDays('2026-09-03', at('2026-12-02T12:00:00Z')), 90);
  assert.equal(tickerMode('2026-09-03', at('2026-12-02T12:00:00Z')), 'ticking');
  assert.equal(tickerMode('2026-09-03', at('2026-12-03T00:00:00Z')), 'held');
  assert.equal(tickerMode('2026-11-09', at('2026-12-04T19:00:00Z')), 'ticking');
});

test('fresh measurement: big number is the ticking trend estimate (v1 behavior)', async () => {
  // Fixture data on the day METR published its newest data: every measurement is under 90 days old.
  const now = at('2026-11-20T12:00:00Z');
  const specs = tickerSpecs(await fixtureData(now));
  for (const key of ['horizon', 'compute', 'eci']) {
    const v = tickerView(specs[key], now);
    assert.equal(v.mode, 'ticking', key);
    assert.equal(v.tag, 'trend estimate');
    assert.equal(v.estimateText, null);
    assert.match(v.measuredHtml, /^Last measured: <strong>/);
    // It moves: a later time gives a different number.
    assert.notEqual(v.value(now), v.value(now + 3600e3), key);
  }
  // At the measurement's own date the estimate equals the measurement.
  const h = specs.horizon;
  assert.equal(tickerView(h, at('2026-09-03T00:00:00Z')).value(at('2026-09-03T00:00:00Z')), '40 h 16 min 19.800 s');
});

test('old measurement: big number is the measured value, estimate is one small line', async () => {
  // Fixture data on 2026-12-04: METR (GPT-6 Astra, released 2026-09-03) and compute (GPT-6 Astra, 2026-09-03)
  // are 92 days old; Epoch's index (Claude Fable 5.2, 2026-11-09) is 25 days old.
  const now = at('2026-12-04T19:00:00Z');
  const specs = tickerSpecs(await fixtureData(now));
  const h = tickerView(specs.horizon, now);
  assert.equal(h.mode, 'held');
  assert.equal(h.value(now), '40 h');
  assert.equal(h.value(now + 3600e3), '40 h', 'does not tick');
  assert.equal(h.tag, 'last measured, Sep 3, 2026');
  assert.equal(h.measuredHtml, 'GPT-6 Astra, released Sep 3, 2026, METR TH1.1 + TH2 tasks. Doubling every 110 days.');
  assert.equal(h.estimateText, 'If the trend held: about 72 hours today (not measured).');
  const c = tickerView(specs.compute, now);
  assert.equal(c.mode, 'held');
  assert.equal(c.value(now), '9.4 × 10²⁶ FLOP');
  assert.match(c.estimateText, /^If the trend held: about 1\.\d × 10²⁷ FLOP today \(not measured\)\.$/);
  const e = tickerView(specs.eci, now);
  assert.equal(e.mode, 'ticking', 'a 25-day-old measurement keeps ticking');
  // Same wording as version 1 for a ticking card.
  assert.equal(e.measuredHtml, 'Last measured: <strong>172.9</strong> (Claude Fable 5.2, Nov 9, 2026). Rising about 17 points a year.');
});

test('singularity meter uses measured values only, never trend estimates', async () => {
  const D = await fixtureData(at('2026-12-04T19:00:00Z'));
  const parts = meterComponents({ horizonMinutes: D.metr_horizon.data.lastMeasured.value, eciTop: D.epoch_eci.data.top.value });
  assert.equal(parts.find((p) => p.id === 'horizon').input, 2416.33);
  assert.equal(parts.find((p) => p.id === 'eci').input, 172.87);
  // The derive step reads exactly these measured fields (no estimate function is imported there).
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('scripts/derive.mjs', 'utf8');
  assert.match(src, /horizonMinutes: metr\?\.data\?\.lastMeasured\?\.value/);
  assert.match(src, /eciTop: eci\?\.data\?\.top\?\.value/);
  assert.doesNotMatch(src, /Estimate\(/);
});
