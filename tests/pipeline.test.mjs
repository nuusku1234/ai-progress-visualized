// Trend math, tickers, the meter, file writing rules, derive step, content lists, milestone bot, workflows.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import YAML from 'yaml';
import { fitExponential, exponentialEstimate, linearEstimate, meterComponents, meterValue, runningRecords } from '../site/js/trends.js';
import { runDataset, writeDataset, validateDataset } from '../scripts/lib/dataset.mjs';
import { buildFeed, buildLabReleases } from '../scripts/derive.mjs';
import { gatherCandidates, parseModelReply, prBody } from '../scripts/milestone-bot.mjs';
import { candidatesFileYaml, parseApproval } from '../scripts/lib/milestone-approval.mjs';
import { ROOT, readYaml } from '../scripts/lib/util.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'aipn-'));

test('exponential fit recovers a known doubling time', () => {
  const pts = [0, 100, 200, 300].map((d) => ({ date: new Date(Date.UTC(2024, 0, 1) + d * 864e5).toISOString().slice(0, 10), value: 5 * 2 ** (d / 150) }));
  const f = fitExponential(pts);
  assert.ok(Math.abs(f.doublingDays - 150) < 1e-6);
  assert.deepEqual(runningRecords([{ date: '2024-01-01', value: 2 }, { date: '2024-02-01', value: 1 }, { date: '2024-03-01', value: 3 }]).map((r) => r.value), [2, 3]);
});

test('F2: at the last measurement date, each trend estimate equals the measured value', () => {
  const anchor = { date: '2026-04-07', value: 1044.780145 };
  assert.equal(exponentialEstimate(anchor, 128.7, Date.parse('2026-04-07T00:00:00Z')), anchor.value);
  assert.equal(linearEstimate({ date: '2026-11-09', value: 172.87 }, 0.0465, Date.parse('2026-11-09T00:00:00Z')), 172.87);
  // One doubling time later it has doubled.
  assert.ok(Math.abs(exponentialEstimate(anchor, 128.7, Date.parse('2026-04-07T00:00:00Z') + 128.7 * 864e5) - 2 * anchor.value) < 1e-6);
});

test('F5: meter recomputed by hand', () => {
  const parts = meterComponents({ horizonMinutes: 1044.780145, eciTop: 172.87, agiBy2030Probability: 0.25 });
  // By hand: ln(1044.780145) = 6.95156; ln(120000) = 11.69525; 100 * 6.95156 / 11.69525 = 59.44
  assert.equal(parts[0].score.toFixed(2), '59.44');
  // (172.87 - 100) / (200 - 100) * 100 = 72.87
  assert.equal(parts[1].score.toFixed(2), '72.87');
  assert.equal(parts[2].score, 25);
  // (59.44 + 72.87 + 25) / 3 = 52.44
  assert.equal(meterValue(parts).toFixed(2), '52.44');
  // Without the Metaculus part: (59.44 + 72.87) / 2 = 66.15
  assert.equal(meterValue(meterComponents({ horizonMinutes: 1044.780145, eciTop: 172.87 })).toFixed(2), '66.15');
});

const META = { dataset: 'arena', source: 'Test', sourceUrl: 'https://example.org/', staleAfterHours: 24 };
const goodArena = { top: [1, 2, 3, 4, 5].map((rank) => ({ rank, model: `M${rank}`, rating: 1500 - rank })), publishedOn: '2026-11-22' };

test('a failing source keeps its last good data, is marked stale, and reports failure', async () => {
  const dir = tmp();
  const ok = await runDataset(dir, META, async () => ({ data: goodArena, dataAsOf: '2026-11-22' }), { log: () => {} });
  assert.equal(ok.ok, true);
  const bad = await runDataset(dir, META, async () => { throw new Error('HTTP 503 from example.org'); }, { log: () => {} });
  assert.equal(bad.ok, false);
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'arena.json'), 'utf8'));
  assert.equal(saved.status, 'stale');
  assert.match(saved.note, /503/);
  assert.deepEqual(saved.data, goodArena);
});

test('a first-ever failure writes an error file with no data', async () => {
  const dir = tmp();
  const r = await runDataset(dir, META, async () => { throw new Error('boom'); }, { log: () => {} });
  assert.equal(r.status, 'error');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'arena.json'), 'utf8')).data, null);
});

test('files are rewritten only when data changed or the timestamp is getting old', () => {
  const dir = tmp();
  const ds = { ...META, license: '', fetchedAt: '2026-12-04T10:00:00.000Z', dataAsOf: '2026-11-22', status: 'ok', note: '', data: goodArena };
  assert.equal(writeDataset(dir, ds, new Date('2026-12-04T10:00:00Z')), 'written');
  assert.equal(writeDataset(dir, { ...ds, fetchedAt: '2026-12-04T11:00:00.000Z' }, new Date('2026-12-04T11:00:00Z')), 'unchanged');
  assert.equal(writeDataset(dir, { ...ds, fetchedAt: '2026-12-04T23:00:00.000Z' }, new Date('2026-12-04T23:00:00Z')), 'written', 'after half of staleAfterHours');
});

test('schema check rejects bad data', () => {
  const ds = { ...META, license: '', fetchedAt: '2026-12-04T10:00:00.000Z', dataAsOf: null, status: 'ok', note: '', data: { top: [], publishedOn: 'x' } };
  assert.throws(() => validateDataset(ds), /Schema check failed/);
  assert.throws(() => validateDataset({ ...ds, data: goodArena, status: 'fine' }), /Schema check failed/);
});

test('feed: lab posts win duplicates, per-lab cap, total cap', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  const cfg = { labPosts: { lookbackDays: 10, maxPerLab: 2 }, maxItems: 4 };
  const lab = (i, src = 'OpenAI') => ({ id: `lab-${i}`, title: `Post ${i}`, url: `https://openai.com/p${i}`, source: src, publishedAt: `2026-12-0${i}T00:00:00.000Z` });
  const labPosts = { data: { items: [lab(3), lab(2), lab(1)] } };
  const hn = { data: { items: [{ id: 'hn-1', title: 'Post 3', url: 'https://openai.com/p3?utm_source=hn', source: 'Hacker News', points: 500, publishedAt: '2026-12-04T00:00:00.000Z' },
    { id: 'hn-2', title: 'Other', url: 'https://x.test/a', source: 'Hacker News', points: 300, publishedAt: '2026-12-04T01:00:00.000Z' },
    { id: 'hn-3', title: 'Third', url: 'https://x.test/b', source: 'Hacker News', points: 300, publishedAt: '2026-12-01T01:00:00.000Z' }] } };
  const items = buildFeed(hn, labPosts, cfg, now);
  assert.equal(items.length, 4);
  assert.ok(!items.some((i) => i.id === 'hn-1'), 'HN link to the same post is dropped');
  assert.equal(items.filter((i) => i.source === 'OpenAI').length, 2);
});

test('lab releases: newest model across Epoch lists, with the list that dated it', () => {
  const labs = { labs: [{ name: 'Acme', epochNames: ['Acme AI'], site: 'https://acme.test' }] };
  const eci = { data: { models: [{ model: 'A1', org: 'Acme AI', date: '2026-10-01' }] } };
  const compute = { data: { recentModels: [{ model: 'A2', org: 'Acme AI,Uni', date: '2026-11-01' }] } };
  const [r] = buildLabReleases(labs, eci, compute, null, new Date('2026-11-11T00:00:00Z'));
  assert.equal(r.latestModel.model, 'A2');
  assert.equal(r.latestModel.datedBy, 'Epoch AI notable models');
  assert.equal(r.latestModel.daysAgo, 10);
});

test('seed milestones and predictions: counts, fields, https sources', () => {
  const m = readYaml('content/milestones.yaml').milestones;
  assert.ok(m.length >= 15, `${m.length} milestones`);
  for (const e of m) {
    assert.ok(e.date && e.title && e.text && e.checked, JSON.stringify(e));
    assert.match(e.url, /^https:\/\//);
    assert.ok(e.text.split(/[.!?](\s|$)/).filter((s) => s.trim()).length <= 2, `one sentence: ${e.text}`);
  }
  const p = readYaml('content/predictions.yaml').predictions;
  for (const e of p) {
    assert.ok(e.person && e.saidYear && e.targetYear && e.predicts);
    assert.match(e.url, /^https:\/\//);
  }
});

test('milestone bot (v1.1): only high impact scores, at most 5, highest first, score shown', () => {
  const cfg = readYaml('config/milestone-bot.yaml');
  assert.equal(cfg.maxCandidates, 5);
  const now = new Date('2026-12-04T12:00:00Z');
  const item = (id, score, extra = {}) => ({ id, title: `Item ${id}`, url: `https://lab.test/${id}`, date: '2026-12-02', org: 'Lab', score, raw: score, final: false, parts: [{ label: 'signal', points: 1 }], ...extra });
  const impact = { data: { items: [
    item('a', 5), item('b', 6), item('c', 4), // provisional: only 5 and up qualify
    item('d', 4, { final: true, date: '2026-09-01', finalizedAt: '2026-12-01' }), // final 4, made final this week
    item('e', 5, { final: true, date: '2026-06-01', finalizedAt: '2026-09-01' }), // final long ago: not again
    item('f', 5, { date: '2026-11-01' }), // provisional but older than a week
    item('g', 5), item('h', 5), item('i', 5), item('j', 5), // more than 5 qualify
    item('k', 7, { url: 'https://example.com/known' }), // already on the timeline
  ] } };
  const cands = gatherCandidates({ impact, existing: [{ url: 'https://example.com/known', title: 'x' }], cfg, now });
  assert.equal(cands.length, 5);
  assert.equal(cands[0].title, 'Item b', 'highest score first');
  assert.ok(cands.every((c) => (c.final ? c.score >= 4 : c.score >= 5)));
  assert.ok(!cands.some((c) => ['Item c', 'Item e', 'Item f', 'Item k'].includes(c.title)));
  const d = gatherCandidates({ impact: { data: { items: [impact.data.items[3]] } }, existing: [], cfg, now });
  assert.equal(d[0].title, 'Item d', 'a final score of 4 made final this week qualifies');
  assert.equal(gatherCandidates({ impact: { data: { items: [item('z', 4)] } }, existing: [], cfg, now }).length, 0, 'none qualify: no candidates (no pull request)');
  const backfilled = item('y', 6, { final: true, date: '2026-02-01', finalizedAt: '2026-12-03' });
  assert.equal(gatherCandidates({ impact: { data: { items: [backfilled] } }, existing: [], cfg, now }).length, 0, 'an item made final at once (backfill) is not proposed');
  const picks = parseModelReply('```json\n{"picks":[{"n":1,"title":"Model X","sentence":"Lab releases Model X.","why":"major release"},{"n":99,"sentence":"invented"}]}\n```', cands, 5);
  assert.equal(picks.length, 1, 'unknown candidate numbers are ignored');
  assert.throws(() => parseModelReply('OK', cands, 5), 'a non-JSON reply (as the retired endpoint gives) fails, so the bot falls back');
  const plain = prBody({ cands, picks: [], usedModel: false, modelError: 'off', today: '2026-12-04', siteTitle: 'AI Progress, Visualized' });
  assert.match(plain, /^Weekly milestone candidates for AI Progress, Visualized, 2026-12-04\./);
  assert.match(plain, /^- \[ \] Item b — https:\/\/lab\.test\/b\n  Sentence:$/m);
  assert.match(plain, /^1\. \*\*Score 6\*\* Item b: 2026-12-02\. Impact score 6 of 7 \(provisional\)/m);
  const withModel = prBody({ cands, picks, usedModel: true, modelError: '', today: '2026-12-04' });
  assert.match(withModel, /^- \[ \] Item b — https:\/\/lab\.test\/b\n  Sentence: Lab releases Model X\.$/m);
  // An untouched description adds nothing.
  const file = YAML.parse(candidatesFileYaml(cands, '2026-12-04'));
  assert.equal(file.candidates.length, 5);
  assert.equal(file.candidates[0].score, 6);
  assert.equal(parseApproval(plain, file.candidates).approved.length, 0);
});

test('workflows: pinned actions, schedules, scripts that exist, required permissions', () => {
  const dir = path.join(ROOT, '.github', 'workflows');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yml'));
  assert.deepEqual(files.sort(), ['deploy.yml', 'milestone-approval.yml', 'update-daily.yml', 'update-hourly.yml', 'weekly-milestones.yml']);
  const cronOk = (c) => /^(\S+\s+){4}\S+$/.test(c);
  for (const f of files) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const wf = YAML.parse(text);
    assert.ok(wf.name && wf.on && wf.jobs, f);
    for (const s of wf.on.schedule || []) assert.ok(cronOk(s.cron), `${f} cron ${s.cron}`);
    for (const [id, job] of Object.entries(wf.jobs)) {
      for (const n of [].concat(job.needs || [])) assert.ok(wf.jobs[n], `${f}: ${id} needs unknown job ${n}`);
      for (const st of job.steps || []) {
        if (st.uses) assert.match(st.uses, /^actions\/[\w-]+@[0-9a-f]{40}$/, `${f}: actions pinned to a commit`);
        for (const m of String(st.run || '').matchAll(/scripts\/[\w./-]+/g)) assert.ok(fs.existsSync(path.join(ROOT, m[0])), `${f}: ${m[0]} exists`);
      }
      if (job.uses) assert.ok(fs.existsSync(path.join(ROOT, job.uses)), `${f}: ${job.uses}`);
    }
    assert.ok(!/secrets\.(?!METACULUS_TOKEN)/.test(text), `${f}: only the METACULUS_TOKEN secret is used`);
  }
  const hourly = YAML.parse(fs.readFileSync(path.join(dir, 'update-hourly.yml'), 'utf8'));
  assert.equal(hourly.jobs.update.permissions.contents, 'write');
  assert.equal(hourly.jobs.deploy.permissions.pages, 'write');
  const bot = YAML.parse(fs.readFileSync(path.join(dir, 'weekly-milestones.yml'), 'utf8'));
  assert.equal(bot.jobs.propose.permissions['pull-requests'], 'write');
  // The merge workflow: only merged bot pull requests from this repository, and only the two permissions it needs.
  const approvalText = fs.readFileSync(path.join(dir, 'milestone-approval.yml'), 'utf8');
  const approval = YAML.parse(approvalText);
  assert.deepEqual(approval.on, { pull_request: { types: ['closed'], branches: ['main'] } });
  assert.deepEqual(approval.permissions, { contents: 'read' });
  assert.deepEqual(approval.jobs.add.permissions, { contents: 'write', 'pull-requests': 'write' });
  assert.match(approval.jobs.add.if, /merged == true/);
  assert.match(approval.jobs.add.if, /startsWith\(github\.event\.pull_request\.head\.ref, 'milestone-bot\/'\)/);
  assert.match(approval.jobs.add.if, /head\.repo\.full_name == github\.repository/);
  assert.ok(!/\$\{\{\s*github\.event\.pull_request\.(body|title|head\.ref)/.test(approvalText), 'pull-request text is never pasted into a shell line');
});

test('a milestone whose placeholder text was not replaced is refused', async () => {
  const { validateEntries } = await import('../scripts/derive.mjs');
  const ok = { date: '2026-12-03', title: 'X', text: 'A real sentence.', url: 'https://x.test/' };
  assert.doesNotThrow(() => validateEntries([ok], ['date', 'title', 'text', 'url'], 'milestone'));
  assert.throws(() => validateEntries([{ ...ok, text: 'WRITE ONE PLAIN SENTENCE' }], ['date', 'title', 'text', 'url'], 'milestone'), /placeholder/);
  assert.throws(() => validateEntries([{ ...ok, url: 'http://x.test/' }], ['date', 'title', 'text', 'url'], 'milestone'), /https/);
});
