// Version 1.2 (F7): the one-time catch-up milestone pull request.
import test from 'node:test';
import assert from 'node:assert/strict';
import YAML from 'yaml';
import fs from 'node:fs';
import path from 'node:path';
import { gatherCatchup, prBody } from '../scripts/milestone-bot.mjs';
import { ROOT, readYaml } from '../scripts/lib/util.mjs';

const cfg = readYaml('config/milestone-bot.yaml');
const item = (o) => ({ org: 'Lab', model: '', final: true, raw: o.score, parts: [], category: 'model', ...o });

test('catch-up: score 5+ plus up to 3 research results, at most 10, nothing old or already listed', () => {
  assert.deepEqual(cfg.catchup, { since: '2025-07-22', minScore: 5, researchMinScore: 3, researchSlots: 3, max: 10 });
  const items = [
    item({ title: 'Old model', url: 'https://a.example/old', date: '2025-07-01', score: 6 }),
    item({ title: 'Listed model', url: 'https://a.example/listed', date: '2026-01-01', score: 6 }),
    ...Array.from({ length: 12 }, (_, i) => item({ title: `Model ${i}`, url: `https://a.example/m${i}`, date: `2026-02-${String(i + 10)}`, score: 5, raw: 5 + i / 100 })),
    item({ title: 'Weak model', url: 'https://a.example/weak', date: '2026-03-01', score: 4 }),
    ...[4, 4, 3, 3, 2].map((s, i) => item({ title: `Result ${i}`, url: `https://b.example/r${i}`, date: '2026-04-01', score: s, category: 'research' })),
  ];
  const out = gatherCatchup({ impact: { data: { items } }, existing: [{ title: 'Listed model', url: 'https://a.example/listed' }], cfg });
  assert.equal(out.length, 10);
  assert.equal(out.filter((c) => /^Result/.test(c.title)).length, 3, 'three research slots');
  assert.ok(!out.some((c) => ['Old model', 'Listed model', 'Weak model', 'Result 4'].includes(c.title)));
  assert.deepEqual(out.map((c) => c.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(out.every((c, i) => i === 0 || out[i - 1].score >= c.score), 'highest first');
});

test('catch-up: pull request body says it is a catch-up and keeps the approval checklist', () => {
  const cands = [{ n: 1, kind: 'impact', title: 'Model A (Lab)', url: 'https://a.example', date: '2026-01-01', source: 'Lab, impact score', why: 'Impact score 5 of 7.' }];
  const body = prBody({ cands, picks: [], usedModel: false, today: '2026-12-05', catchup: cfg.catchup });
  assert.match(body, /One-time catch-up/);
  assert.match(body, /- \[ \] Model A \(Lab\) — https:\/\/a\.example\n {2}Sentence:/);
});

test('catch-up: the workflow is started by hand with a box, with no new permissions', () => {
  const wf = YAML.parse(fs.readFileSync(path.join(ROOT, '.github/workflows/weekly-milestones.yml'), 'utf8'));
  assert.equal(wf.on.workflow_dispatch.inputs.catchup.type, 'boolean');
  assert.equal(wf.on.workflow_dispatch.inputs.catchup.default, false);
  assert.deepEqual(wf.permissions, { contents: 'read' });
  const merge = fs.readFileSync(path.join(ROOT, 'scripts/milestone-merge.mjs'), 'utf8');
  assert.match(merge, /\(\?:catchup-\)\?/, 'merge step accepts catch-up branches');
});
