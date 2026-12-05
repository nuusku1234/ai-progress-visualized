// Version 1.1, E6: estimated impact (automatic). Formula, matching, provisional -> final, failing source.
// Inputs: tests/fixtures/impact/inputs.json (SYNTHETIC, shaped like the real data files).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IMPACT, MAX_TOTAL, scoreSignals, attentionPoints } from '../site/js/impact.js';
import { scoreImpact, buildItems, newsPool, tokens } from '../scripts/lib/impact.mjs';
import { validateDataset } from '../scripts/lib/dataset.mjs';

const inputs = () => JSON.parse(fs.readFileSync('tests/fixtures/impact/inputs.json', 'utf8'));
const at = (iso) => new Date(iso);
const byTitle = (page, t) => page.items.find((i) => i.title === t);

test('formula: weights, caps, and why 7 is never reached', () => {
  assert.equal(attentionPoints(99), 0);
  assert.equal(attentionPoints(100), 0);
  assert.ok(Math.abs(attentionPoints(1500) - Math.log10(15) / Math.log10(50)) < 1e-12);
  assert.equal(attentionPoints(1e6), IMPACT.attention.cap, 'capped, so viral drama cannot dominate');
  // A minor post: one source, no records, no attention.
  assert.equal(scoreSignals({ sources: ['lab'] }).score, 1);
  // Expert signals outweigh attention: a METR record alone beats the largest possible attention.
  assert.ok(IMPACT.records.metr > IMPACT.attention.cap);
  // Everything at its maximum: 1 + 2 + 0.75 + 1 + 1 = 5.75 -> 6. The formula can never give 7.
  assert.equal(MAX_TOTAL, 5.75);
  const all = scoreSignals({ metrRecord: true, eciRecord: true, benchmarkRecords: ['A', 'B', 'C'], notable: true, sources: ['lab', 'hn', 'records'], hnPoints: 1e6 });
  assert.equal(all.raw, 5.75);
  assert.equal(all.score, 6);
  // A notable model with nothing else: 1.75 -> 2.
  assert.equal(scoreSignals({ notable: true, sources: ['records'] }).score, 2);
});

test('fixtures: a minor post, a record-setting release, a viral non-progress story', () => {
  const { page } = scoreImpact(inputs(), null, { now: at('2026-06-10T12:00:00Z') });
  // Big release: METR record + ECI record (2.25, capped at 2) + notable 0.75 + 3 source types 1.0
  // + 1,500 Hacker News points 0.69 = 5.44 -> 5. Its title is the lab's own post, matched by the model name.
  const x = byTitle(page, 'Model X 2 (Lab X)');
  assert.ok(x, 'the lab post and the Hacker News story are attached to the model');
  assert.equal(x.postTitle, 'Introducing Model X 2', "the lab's own headline is kept as the post's title, not shown as ours");
  assert.equal(x.score, 5);
  assert.ok(Math.abs(x.raw - (1 + 2 + 0.75 + 1 + Math.log10(15) / Math.log10(50))) < 0.01);
  assert.equal(x.final, false, 'new items are provisional');
  assert.match(x.parts[0].label, /METR task length, Epoch's Capabilities Index/);
  // Viral non-progress story: 4,000 points only -> 1.94 -> 2, but version 1.2 (F2) keeps it off the page:
  // it is not a model, a record or a research result. It is counted under its exclusion rule.
  assert.equal(byTitle(page, 'AI startup CEO leaves after a board fight'), undefined);
  assert.ok(page.excluded.business >= 1, 'excluded as business ("ceo")');
  // Minor post: excluded too, and counted.
  assert.equal(byTitle(page, 'Our new office in Paris'), undefined);
  assert.ok(Object.values(page.excluded).reduce((a, b) => a + b, 0) >= 2);
  // A short model name in a title ("Zeta-9" for "Zeta-9 Pro") is matched when no other model shares it.
  const z = page.items.find((i) => i.model === 'Zeta-9 Pro');
  assert.ok(z.parts.some((p) => /Hacker News/.test(p.label)));
  assert.equal(z.score, 3); // 1 + 0.75 + 0.5 + 0.35
});

test('matching: names as tokens, and a version is not a prefix match', () => {
  assert.deepEqual(tokens('GPT‑6 Astra (Sep 2026)'), ['gpt', '6', 'astra']);
  assert.deepEqual(tokens('Introducing GPT-5.3-Codex'), tokens('Introducing GPT-5.3 Codex'), 'hyphen and space agree');
  const D = inputs();
  D.hn.data.items = [{ id: 'hn-9', title: 'Model X 2.5 leaked', url: 'https://news.test/x25', points: 900, publishedAt: '2026-06-03T00:00:00.000Z' }];
  D.lab_posts.data.items = [];
  const items = buildItems(D, newsPool([], D), { now: at('2026-06-10T00:00:00Z'), from: '2025-01-01' });
  const x = items.find((i) => i.model === 'Model X 2');
  assert.deepEqual(x.newsIds, [], '"Model X 2.5" is not "Model X 2"');
});

test('provisional -> re-scored at 30 days -> final at 90 days, then frozen', () => {
  const D = inputs();
  const r1 = scoreImpact(D, null, { now: at('2026-06-10T12:00:00Z') });
  const id = byTitle(r1.page, 'Model X 2 (Lab X)').id;
  assert.equal(r1.history.provisional[id].firstScore, 5);
  const r2 = scoreImpact(D, r1.history, { now: at('2026-07-05T12:00:00Z') }); // 34 days old
  assert.equal(r2.history.provisional[id].day30Score, 5);
  const r3 = scoreImpact(D, r2.history, { now: at('2026-09-05T12:00:00Z') }); // 96 days old
  const f = r3.page.items.find((i) => i.id === id);
  assert.equal(f.final, true);
  assert.equal(f.firstScore, 5);
  assert.equal(f.day30Score, 5);
  assert.ok(!(id in r3.history.provisional));
  // Its news left the pool; the final item keeps what the page needs.
  assert.ok(!r3.history.news.some((n) => n.id === 'hn-1'));
  // Frozen: later changes to the evidence do not move a final score.
  const D2 = inputs();
  D2.metr_horizon.data.models = [];
  const r4 = scoreImpact(D2, r3.history, { now: at('2026-09-10T12:00:00Z') });
  assert.equal(r4.page.items.find((i) => i.id === id).score, 5);
  // Final items that scored 1 are kept only as a short key under their date, still counted on the page,
  // and not scored again while a feed still lists them.
  assert.equal(r4.history.finals.filter((x) => x.score === 1).length, 0);
  const keys1 = Object.values(r4.history.finalScore1).flat().length;
  assert.ok(keys1 >= 1);
  assert.ok(r4.page.minor >= 1, 'counted as a minor item');
  const r5 = scoreImpact(D2, r4.history, { now: at('2026-09-11T12:00:00Z') });
  assert.equal(Object.values(r5.history.finalScore1).flat().length, keys1, 'not counted twice');
});

test('one signal source failing: scores still produced, marked as based on fewer signals, nothing made final', () => {
  const D = inputs();
  D.metr_horizon = { status: 'error', data: null };
  const r = scoreImpact(D, null, { now: at('2026-09-05T12:00:00Z') }); // old enough to be final, but METR is missing
  const x = byTitle(r.page, 'Model X 2 (Lab X)');
  assert.equal(x.score, 4, 'without the METR record: 1 + 1.0 + 0.75 + 1.0 + 0.69 = 4.44');
  assert.equal(x.final, false, 'not made final while a source is missing');
  assert.deepEqual(x.missing, ['METR']);
  assert.deepEqual(r.page.inputs.missing, ['METR']);
  // A source that is stale (last good data kept) also blocks finalizing and is named.
  const S = inputs();
  S.epoch_eci.status = 'stale';
  const r2 = scoreImpact(S, null, { now: at('2026-09-05T12:00:00Z') });
  assert.deepEqual(byTitle(r2.page, 'Model X 2 (Lab X)').missing, ["Epoch's Capabilities Index"]);
});

test('impact files pass the schema', () => {
  const { history, page } = scoreImpact(inputs(), null, { now: at('2026-06-10T12:00:00Z') });
  const head = { source: 's', sourceUrl: 'https://x.test', fetchedAt: '2026-06-10T12:00:00.000Z', dataAsOf: null, status: 'ok', note: '', staleAfterHours: 72 };
  assert.ok(validateDataset({ dataset: 'impact', ...head, data: page }));
  assert.ok(validateDataset({ dataset: 'impact_history', ...head, data: history }));
});
