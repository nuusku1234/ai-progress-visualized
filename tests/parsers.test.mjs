// Parser tests against the saved raw samples in tests/fixtures/.
import test from 'node:test';
import assert from 'node:assert/strict';
import metr from '../scripts/sources/metr.mjs';
import { prettyModelName, pickResultsFile } from '../scripts/sources/metr.mjs';
import epochBenchmarks from '../scripts/sources/epoch-benchmarks.mjs';
import { prettyVersion } from '../scripts/sources/epoch-benchmarks.mjs';
import epochModels from '../scripts/sources/epoch-models.mjs';
import epochCapacity from '../scripts/sources/epoch-capacity.mjs';
import arena from '../scripts/sources/arena.mjs';
import hn, { makeMatcher } from '../scripts/sources/hn.mjs';
import labs, { parseFeed } from '../scripts/sources/labs-rss.mjs';
import arxiv, { weekQuery } from '../scripts/sources/arxiv.mjs';

const fx = { fixtures: true, out: 'tmp/test-none' };
const NOW = new Date('2026-12-04T19:00:00Z');

test('METR: current method only, older-method points flagged, fit matches METR', async () => {
  const { metr_horizon: r } = metr.parse(await metr.getRaw(fx));
  const d = r.data;
  assert.equal(d.methodology, 'METR-Horizon-v1.1');
  assert.equal(d.models.length, 26);
  assert.deepEqual(d.models.filter((m) => m.olderMethod).map((m) => m.id).sort(), ['davinci_002', 'gpt2', 'gpt_3_5_turbo_instruct']);
  // Our own fit reproduces METR's published doubling time (128.744 days since 2023).
  assert.ok(Math.abs(d.fit.doublingDays - d.metrPublishedDoublingDays.since2023) < 0.5, `fit ${d.fit.doublingDays}`);
  // D1 test: three models match METR's published file (p50 minutes).
  const by = Object.fromEntries(d.models.map((m) => [m.id, m.p50Minutes]));
  assert.equal(by.gpt_5_2025_08_07_inspect, 203.012577);
  assert.equal(by.claude_opus_4_5_inspect, 292.994594);
  assert.equal(by.gemini_3_pro, 224.325884);
  assert.deepEqual(d.lastMeasured, { date: '2026-04-07', value: 1044.780145, model: 'Claude Mythos Preview Early' });
});

test('METR: model names and results-file discovery', () => {
  assert.equal(prettyModelName('claude_3_5_sonnet_20241022_inspect'), 'Claude 3.5 Sonnet');
  assert.equal(prettyModelName('gpt_5_2025_08_07_inspect'), 'GPT-5');
  assert.equal(prettyModelName('gpt_5_1_codex_max_inspect'), 'GPT-5.1 Codex Max');
  assert.equal(prettyModelName('gpt2'), 'GPT-2');
  const html = '<a href="/assets/benchmark_results_1_0.yaml">old</a> <a href="/assets/benchmark_results_1_1.yaml">new</a>';
  assert.equal(pickResultsFile(html).version, '1.1');
  assert.equal(pickResultsFile('<p>nothing</p>'), null);
});

test('Epoch benchmarks: ECI top model and benchmark saturation', async () => {
  const r = epochBenchmarks.parse(await epochBenchmarks.getRaw(fx));
  // D2 test values (also checked by hand against epoch.ai, see the report).
  assert.equal(r.epoch_eci.data.top.model, 'Claude Fable 5.2');
  assert.equal(r.epoch_eci.data.top.value, 172.87);
  assert.ok(r.epoch_eci.data.fit.perYear > 5 && r.epoch_eci.data.fit.perYear < 40);
  const b = Object.fromEntries(r.epoch_benchmarks.data.benchmarks.map((x) => [x.id, x]));
  assert.equal(b.frontiermath.saturated, true, 'FrontierMath best 95.1% vs Epoch ceiling 95%');
  assert.equal(b.hle.saturated, false);
  assert.equal(Math.round(b.hle.best.value * 1000), 548);
  assert.equal(Math.round(b.rli.best.value * 1000), 413);
  assert.equal(b.critpt.best.value, 0.36);
  // Running records never go down.
  for (const x of Object.values(b)) for (let i = 1; i < x.records.length; i++) assert.ok(x.records[i].value > x.records[i - 1].value);
  assert.equal(prettyVersion('claude-fable-5-2_max'), 'Claude Fable 5.2 (max)');
});

test('Epoch models: training compute matches the database for 3 models; growth per year', async () => {
  const { epoch_compute: r } = epochModels.parse(await epochModels.getRaw(fx), { now: NOW });
  const by = Object.fromEntries(r.data.models.map((m) => [m.model, m.flop]));
  assert.equal(by['GPT-6 Astra'], 9.4e26);
  assert.equal(by['GPT-4.5'], 3.8e26);
  assert.equal(by['GPT-4 (Mar 2023)'], 2.1e25);
  assert.equal(r.data.largest.model, 'GPT-6 Astra');
  assert.ok(r.data.fit.growthPerYear > 3 && r.data.fit.growthPerYear < 7, `growth ${r.data.fit.growthPerYear}`);
});

test('Epoch capacity: largest data center and quarterly totals', async () => {
  const { epoch_capacity: r } = epochCapacity.parse(await epochCapacity.getRaw(fx));
  assert.equal(r.data.dataCenters[0].name, 'Colossus 2');
  assert.equal(r.data.dataCenters[0].owner, 'SpaceXAI');
  assert.equal(r.data.dataCenters[0].powerMW, 1246);
  assert.ok(!r.data.quarters.some((q) => q.date === '2026-09-30'), 'incomplete quarter is skipped');
  assert.deepEqual(r.data.skippedIncompleteQuarters, ['2026-09-30']);
  assert.ok(r.data.growthLastYear.factor > 1);
});

test('Arena: top 5 of the default text leaderboard', async () => {
  const { arena: r } = arena.parse(await arena.getRaw(fx));
  assert.deepEqual(r.data.top.slice(0, 5).map((x) => x.model), [
    'Gemini 4 Carbon (High)', 'Gemini 4 Argon (High)', 'Gemini 4 Neon (High)', 'Muse Wonder (Max)', 'Claude Opus 5.5 (High)',
  ]);
  assert.equal(r.dataAsOf, '2026-11-22');
  assert.throws(() => arena.parse({ rows: [] }));
});

test('Hacker News: whole-word AI matching and points threshold', async () => {
  const isAI = makeMatcher(['AI', 'LLM', 'OpenAI']);
  assert.ok(isAI('Why AI is hard'));
  assert.ok(isAI('OpenAI ships a thing'));
  assert.ok(isAI('Local LLM benchmarks'));
  assert.ok(!isAI('She said it was fine'));
  assert.ok(!isAI('Taiwan travel guide'));
  const { hn: r } = hn.parse(await hn.getRaw(fx));
  assert.ok(r.data.items.length > 5);
  assert.ok(r.data.items.every((i) => i.points >= 100));
  assert.ok(r.data.items.every((i) => i.url.startsWith('http')));
});

test('Lab feeds: RSS and Atom parse; a broken feed keeps its last good posts and fails the run', async () => {
  const raw = await labs.getRaw(fx);
  const ok = labs.parse(raw, { now: NOW }).lab_posts;
  assert.equal(ok.status, 'ok');
  assert.ok(ok.data.feeds.every((f) => f.ok));
  const old = ok.data.items.filter((i) => i.source === 'OpenAI');
  const broken = { ...raw, prev: { data: { items: ok.data.items } }, results: raw.results.map((r) => (r.name === 'OpenAI' ? { ...r, xml: '<html>blocked</html>' } : r)) };
  const st = labs.parse(broken, { now: NOW }).lab_posts;
  assert.equal(st.status, 'stale');
  assert.match(st.partialError, /OpenAI/);
  assert.equal(st.data.items.filter((i) => i.source === 'OpenAI').length, old.length);
  const atom = parseFeed('<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>T</title><link href="https://x.test/a"/><updated>2026-12-01T00:00:00Z</updated></entry></feed>');
  assert.deepEqual(atom, [{ title: 'T', url: 'https://x.test/a', publishedAt: '2026-12-01T00:00:00.000Z' }]);
});

test('arXiv: announced papers counted once (new + cross-lists), weekly total', async () => {
  const { arxiv: r } = arxiv.parse(await arxiv.getRaw(fx));
  assert.equal(r.data.latestAnnouncement.date, '2026-12-04');
  assert.equal(r.data.latestAnnouncement.byType.new, 298);
  assert.equal(r.data.latestAnnouncement.byType.cross, 214);
  assert.equal(r.data.latestAnnouncement.count, 512);
  assert.equal(r.data.weekSubmitted.count, 2861);
  assert.match(weekQuery(new Date()), /max_results=1$/, 'max_results=0 makes the arXiv API fail');
});
