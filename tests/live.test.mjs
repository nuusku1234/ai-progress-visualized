// Version 1.2, F1 and F4: live rate counters and the doubling picture. Every expected value is worked out
// by hand in the comments, from small synthetic inputs shaped like the real data files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chipRate, paperRate, nextDoubling, newestModel, dhms, counterValues, doublingSteps } from '../site/js/speed.js';

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);
const ms = (iso) => Date.parse(iso);

test('chips: sales over the latest four quarters, as a steady rate', () => {
  const quarters = ['2025-03-31', '2025-06-30', '2025-09-30', '2025-12-31', '2026-03-31', '2026-06-30'].map((date, i) => ({ date, total: [9, 12, 16, 20, 25, 31.5][i] * 1e6 }));
  const r = chipRate({ quarters });
  // 2025-06-30 to 2026-06-30 = 365 days; sold = 31.5M - 12M = 19.5M; per second = 19.5e6 / (365 * 86400) = 0.61834...
  assert.equal(r.days, 365);
  assert.equal(r.sold, 19.5e6);
  close(r.perSecond, 19.5e6 / 31536000);
  close(r.perYear, 19.5e6 * 365.25 / 365);
  // Since the page opened 10 s ago: 6.18; since midnight UTC at 13:00: 46,800 s x 0.61834 = 28,938.
  const v = counterValues({ chips: r }, ms('2026-12-05T13:00:00Z'), ms('2026-12-05T12:59:50Z'));
  close(v.chipsSinceOpen, 10 * 19.5e6 / 31536000);
  close(v.chipsToday, 46800 * 19.5e6 / 31536000);
  assert.equal(chipRate({ quarters: quarters.slice(0, 4) }), null, 'needs five quarters');
});

test('papers: the past 7 days of submissions as a daily pace; never a weekend zero', () => {
  const r = paperRate({ weekSubmitted: { from: '2026-11-28', to: '2026-12-05', count: 2484 } });
  // 2,484 / 7 = 354.86 a day; at 06:00 UTC a quarter of a day has passed: 88.71.
  close(r.perDay, 2484 / 7);
  const v = counterValues({ papers: r }, ms('2026-12-05T06:00:00Z'), ms('2026-12-05T06:00:00Z'));
  close(v.papersToday, 2484 / 7 / 4);
  assert.ok(v.papersToday > 0, 'a Saturday morning still shows the measured pace, not 0');
});

test('doubling countdown: whole doubling times after the last measurement, rolling over', () => {
  const metr = { lastMeasured: { date: '2026-09-03', value: 2400, model: 'M', series: 'S' }, fit: { doublingDays: 110 } };
  // 2026-09-03 + 110 days = 2026-12-22 (00:00 UTC), at 4,800 minutes.
  const a = nextDoubling(metr, ms('2026-12-05T00:00:00Z'));
  assert.equal(new Date(a.at).toISOString(), '2026-12-22T00:00:00.000Z');
  assert.equal(a.minutes, 4800);
  assert.deepEqual(dhms(a.msLeft), { d: 17, h: 0, m: 0, s: 0 });
  // One second after it passes, the next one is 220 days after the measurement: 2027-04-11, 9,600 minutes.
  const b = nextDoubling(metr, ms('2026-12-22T00:00:01Z'));
  assert.equal(new Date(b.at).toISOString(), '2027-04-11T00:00:00.000Z');
  assert.equal(b.minutes, 9600);
});

test('newest model: the latest date among the labs', () => {
  const m = newestModel({ labs: [{ lab: 'A', latestModel: { model: 'a1', date: '2026-11-09' } }, { lab: 'B', latestModel: { model: 'b1', date: '2026-11-18' } }, { lab: 'C', latestModel: null }] });
  assert.equal(m.model, 'b1');
  assert.equal(m.atMs, ms('2026-11-18T00:00:00Z'));
});

test('doubling picture: measured best up to the last measurement, then doubling it', () => {
  const metr = {
    primarySeries: 's',
    fit: { doublingDays: 100 },
    lastMeasured: { date: '2026-01-01', value: 400 },
    models: [
      { series: 's', isSota: true, date: '2025-06-01', p50Minutes: 10, name: 'A' },
      { series: 's', isSota: true, date: '2025-09-01', p50Minutes: 100, name: 'B' },
      { series: 's', isSota: true, date: '2026-01-01', p50Minutes: 400, name: 'C' },
      { series: 'old', isSota: true, date: '2020-01-01', p50Minutes: 1, name: 'Old series, never mixed' },
    ],
  };
  const s = doublingSteps(metr);
  // First step: the first multiple of 100 days back from 2026-01-01 on or after 2025-06-01 is k = -2: 2026-01-01 minus 200 days = 2025-06-15.
  assert.equal(s[0].k, -2);
  assert.equal(s[0].date, '2025-06-15');
  assert.equal(s[0].minutes, 10); // only A measured by then
  assert.equal(s[1].minutes, 100); // 2025-09-23: B
  // B passed a coffee break (15 min) and an hour; the labels keep B's own date, not the square's date.
  assert.deepEqual(s[1].reached.map((r) => [r.label, r.date, r.model]), [['a coffee break', '2025-09-01', 'B'], ['an hour', '2025-09-01', 'B']]);
  assert.equal(s[2].minutes, 400); // 2026-01-01: C, the last measurement
  assert.equal(s[2].projected, false);
  assert.equal(s[3].minutes, 800);
  assert.equal(s[3].projected, true);
  // Stops at the first step at or past a work year (120,000 minutes): 400 x 2^9 = 204,800.
  assert.equal(s[s.length - 1].minutes, 400 * 2 ** 9);
  assert.ok(s[s.length - 1].marks.includes('a work year'));
  assert.ok(s[1].marks.includes('a coffee break') && s[1].marks.includes('an hour'));
});
