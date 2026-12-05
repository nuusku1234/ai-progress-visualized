// Metaculus: the real no-token sample, plus a SYNTHETIC answer built here in code to test the
// with-token path (the project has no token, so no real with-token sample exists). Synthetic values
// are only used in this test and never shown on the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import mc, { scale, unscale, cdfAt, parseQuestion, agiHistory, NO_CP, questionState } from '../scripts/sources/metaculus.mjs';
import { readFixture } from '../scripts/lib/util.mjs';

const NOW = new Date('2026-12-04T12:00:00Z');
const sec = (iso) => Date.parse(iso) / 1000;

test('without a token: needs-token state, questions listed, no numbers', async () => {
  const raw = await mc.getRaw({ fixtures: false, out: 'tmp/test-none' }, {});
  const r = mc.parse(raw, { now: NOW });
  assert.equal(r.forecasts.status, 'needs-token');
  assert.equal(r.agi_date.status, 'needs-token');
  assert.ok(r.forecasts.data.questions.length >= 6 && r.forecasts.data.questions.length <= 10);
  assert.ok(r.forecasts.data.questions.every((q) => q.value === undefined));
});

test('the real no-token sample has no forecast numbers (why the token is needed)', () => {
  const post = readFixture('metaculus/post_3479_no_token.json', 'json');
  assert.equal(post.question.aggregations.recency_weighted.latest, null);
  assert.equal(parseQuestion({ id: 3479, label: 'x', kind: 'date' }, post, NOW, null).skipped, NO_CP);
});

test('scale and unscale are inverse, for linear and log date scales', () => {
  const real = readFixture('metaculus/post_3479_no_token.json', 'json').question.scaling; // has a zero point
  const lin = { range_min: 1598313600, range_max: 3471292800, zero_point: null };
  for (const s of [real, lin]) {
    for (const x of [0, 0.1, 0.5, 0.93, 1]) assert.ok(Math.abs(scale(unscale(x, s), s) - x) < 1e-9);
  }
  assert.equal(cdfAt([0, 0.5, 1], 0.25), 0.25);
});

function synthetic(kind, history, latest, extra = {}) {
  const base = readFixture('metaculus/post_3479_no_token.json', 'json');
  return {
    ...base, ...extra,
    question: { ...base.question, type: kind, aggregations: { recency_weighted: { history, latest } } },
  };
}

test('binary question: probability and 7-day change from history', () => {
  const h = [
    { start_time: sec('2026-11-20T00:00:00Z'), centers: [0.30] },
    { start_time: sec('2026-11-29T00:00:00Z'), centers: [0.34] },
  ];
  const latest = { start_time: sec('2026-12-04T00:00:00Z'), centers: [0.40], forecaster_count: 100 };
  const r = parseQuestion({ id: 1, label: 'Test', kind: 'binary' }, synthetic('binary', h, latest), NOW, null);
  assert.equal(r.value, 0.40);
  assert.ok(Math.abs(r.change7d - 0.10) < 1e-9, 'compares with the forecast current 7 days ago (0.30)');
  assert.equal(r.changeSource, 'metaculus history');
});

test('date question: median date, change in days, chance before 2030, our own history fallback', () => {
  const s = readFixture('metaculus/post_3479_no_token.json', 'json').question.scaling;
  const x2030 = scale(Date.UTC(2030, 0, 1) / 1000, s);
  const x2033 = scale(Date.UTC(2033, 0, 1) / 1000, s);
  const cdf = Array.from({ length: 201 }, (_, i) => Math.min(1, i / 200 / x2033 * 0.5)); // made-up CDF
  const latest = { start_time: sec('2026-12-04T00:00:00Z'), centers: [x2033], forecast_values: cdf, interval_lower_bounds: [x2030], interval_upper_bounds: [x2033] };
  const r = parseQuestion({ id: 3479, label: 'Test', kind: 'date' }, synthetic('date', [], latest), NOW, { '2026-11-27': '2034-01-01' });
  assert.equal(r.value, '2033-01-01');
  assert.equal(r.changeSource, 'our daily snapshot');
  assert.equal(r.change7d, -365, 'one year sooner than a week ago');
  assert.ok(r.probBefore2030 > 0 && r.probBefore2030 < 0.5);
});

test('resolved and closed questions are skipped', () => {
  const p = synthetic('binary', [], { centers: [0.5] }, { status: 'resolved', resolved: true });
  assert.match(parseQuestion({ id: 9, label: 'Old', kind: 'binary' }, p, NOW, null).skipped, /resolved/);
});

test('AGI history: one point per month', () => {
  const s = readFixture('metaculus/post_3479_no_token.json', 'json').question.scaling;
  const x = scale(Date.UTC(2031, 5, 1) / 1000, s);
  const h = [
    { start_time: sec('2025-01-02T00:00:00Z'), centers: [x] },
    { start_time: sec('2025-01-20T00:00:00Z'), centers: [x] },
    { start_time: sec('2025-02-10T00:00:00Z'), centers: [x] },
  ];
  const series = agiHistory(synthetic('date', h, null));
  assert.equal(series.length, 2);
  assert.equal(series[0].median, '2031-06-01');
});

test('v1.1 E9: a working token on the default "Restricted" tier gives needs-access, not a failure', async () => {
  // A real answer fetched with this project's token on 2026-12-05 (account fields removed).
  const post = readFixture('metaculus/post_46082_restricted_token.json', 'json');
  assert.equal(post.question.aggregations.recency_weighted.latest, null, 'the gateway hides the community forecast');
  assert.deepEqual(questionState(post), { state: 'open', closes: '2026-12-31' });
  const raw = await mc.getRaw({ fixtures: false, out: 'tmp/test-none' }, {});
  const posts = Object.fromEntries(raw.cfg.questions.map((q) => [q.id, post]));
  const r = mc.parse({ ...raw, token: true, posts, errors: [] }, { now: NOW });
  assert.equal(r.forecasts.status, 'needs-access');
  assert.equal(r.agi_date.status, 'needs-access');
  assert.ok(r.forecasts.data.questions.every((q) => q.value === undefined && q.state === 'open'));
  // A real failure still fails: every request failed.
  assert.throws(() => mc.parse({ ...raw, token: true, posts: {}, errors: ['x'] }, { now: NOW }));
});
