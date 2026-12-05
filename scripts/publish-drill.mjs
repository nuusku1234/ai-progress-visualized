// Drill for npm run publish (version 1.2, F10). Never touches the real GitHub remote.
// For each case it builds a throwaway setup inside tmp/publish-drill/: a fake "GitHub" (a bare repository),
// a "bot" copy that pushes data commits to the fake GitHub, and a "local" copy (the owner's folder) whose
// origin is the fake GitHub. It then runs scripts/publish.mjs --no-push in the local copy and checks the result.
// The working-tree versions of scripts/publish.mjs and scripts/build.mjs are used, so this tests uncommitted work too.
// Usage: node scripts/publish-drill.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { ROOT } from './lib/util.mjs';

const BASE = path.join(ROOT, 'tmp', 'publish-drill');
const env = { ...process.env, GIT_AUTHOR_NAME: 'Drill', GIT_AUTHOR_EMAIL: 'drill@example.invalid', GIT_COMMITTER_NAME: 'Drill', GIT_COMMITTER_EMAIL: 'drill@example.invalid' };

function sh(cwd, cmd, args, allowFail = false) {
  const r = spawnSync(cmd, args, { cwd, env, encoding: 'utf8' });
  if (r.status !== 0 && !allowFail) throw new Error(`${cmd} ${args.join(' ')} failed in ${cwd}:\n${r.stdout}\n${r.stderr}`);
  return r;
}
const git = (cwd, ...a) => sh(cwd, 'git', a).stdout.trim();
const edit = (file, from, to) => {
  const s = fs.readFileSync(file, 'utf8');
  assert.ok(s.includes(from), `${file} has ${from}`);
  fs.writeFileSync(file, s.replace(from, to));
};
const commitAll = (cwd, msg) => { git(cwd, 'add', '-A'); git(cwd, 'commit', '-q', '-m', msg); };

function setup(name) {
  const dir = path.join(BASE, name);
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  fs.mkdirSync(dir, { recursive: true });
  const remote = path.join(dir, 'github.git');
  git(dir, 'clone', '-q', '--bare', '--branch', 'main', ROOT, remote);
  // Seed the fake GitHub with today's working copy of the publish helper and build script.
  const seed = path.join(dir, 'seed');
  git(dir, 'clone', '-q', remote, seed);
  for (const f of ['scripts/publish.mjs', 'scripts/build.mjs', 'package.json']) fs.copyFileSync(path.join(ROOT, f), path.join(seed, f));
  if (git(seed, 'status', '--porcelain')) { commitAll(seed, 'Drill: publish helper'); git(seed, 'push', '-q', 'origin', 'main'); }
  const local = path.join(dir, 'local');
  const bot = path.join(dir, 'bot');
  git(dir, 'clone', '-q', remote, local);
  git(dir, 'clone', '-q', remote, bot);
  return { dir, remote, local, bot };
}

function publish(local) {
  const r = sh(local, process.execPath, ['scripts/publish.mjs', '--no-push'], true);
  return { code: r.status, out: `${r.stdout}\n${r.stderr}` };
}

const hnLine = (f) => fs.readFileSync(f, 'utf8').match(/"fetchedAt": "[^"]*"/)[0];
const results = [];
function caseRun(name, fn) {
  process.stdout.write(`\n### ${name}\n`);
  try { const log = fn(); results.push({ name, ok: true }); console.log(log); }
  catch (e) { results.push({ name, ok: false }); console.log(`FAILED: ${e.message}`); }
}

caseRun('1. No conflict: owner changed a doc, the bot changed data', () => {
  const { local, bot } = setup('no-conflict');
  edit(path.join(bot, 'data', 'hn.json'), hnLine(path.join(bot, 'data', 'hn.json')), '"fetchedAt": "2099-01-01T00:00:00.000Z"');
  commitAll(bot, 'Update hourly data'); git(bot, 'push', '-q', 'origin', 'main');
  fs.appendFileSync(path.join(local, 'SOURCES.md'), '\nDrill line.\n');
  commitAll(local, 'Owner: doc change');
  const r = publish(local);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Combined without conflicts/);
  assert.match(r.out, /would now do: git push origin main/);
  assert.match(hnLine(path.join(local, 'data', 'hn.json')), /2099-01-01/, 'bot data is in');
  assert.equal(git(local, 'status', '--porcelain', '--untracked-files=no'), '');
  return r.out;
});

caseRun('2. Data conflict: both sides changed the same data lines', () => {
  const { local, bot } = setup('data-conflict');
  for (const [side, stamp] of [[bot, '2099-02-02T00:00:00.000Z'], [local, '2098-01-01T00:00:00.000Z']]) {
    for (const f of ['hn.json', 'feed.json']) edit(path.join(side, 'data', f), hnLine(path.join(side, 'data', f)), `"fetchedAt": "${stamp}"`);
  }
  commitAll(bot, 'Update hourly data'); git(bot, 'push', '-q', 'origin', 'main');
  fs.appendFileSync(path.join(local, 'SOURCES.md'), '\nDrill line.\n');
  commitAll(local, 'Owner: data rerun and a doc change');
  const r = publish(local);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Only data files conflict \(2\)/);
  assert.match(hnLine(path.join(local, 'data', 'hn.json')), /2099-02-02/, "GitHub's hn.json kept");
  const feed = fs.readFileSync(path.join(local, 'data', 'feed.json'), 'utf8');
  assert.ok(!/^(<<<<<<<|=======|>>>>>>>)/m.test(feed), 'no conflict markers');
  JSON.parse(feed); // the derive step rewrote it as valid JSON
  assert.match(fs.readFileSync(path.join(local, 'SOURCES.md'), 'utf8'), /Drill line/, "owner's change kept");
  assert.equal(git(local, 'log', '-1', '--format=%P').split(' ').length, 2, 'a merge commit');
  assert.equal(git(local, 'status', '--porcelain', '--untracked-files=no'), '');
  return r.out;
});

caseRun('3. Code conflict: both sides changed the same line of the page', () => {
  const { local, bot } = setup('code-conflict');
  const line = '<p class="tagline">';
  edit(path.join(bot, 'site', 'index.html'), line, `${line}Bot words. `);
  commitAll(bot, 'Someone edited the page on GitHub'); git(bot, 'push', '-q', 'origin', 'main');
  edit(path.join(local, 'site', 'index.html'), line, `${line}Owner words. `);
  commitAll(local, 'Owner: page edit');
  const before = git(local, 'rev-parse', 'HEAD');
  const r = publish(local);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /site\/index\.html/);
  assert.match(r.out, /a person has to decide/);
  assert.match(r.out, /Nothing was sent to GitHub/);
  assert.equal(git(local, 'rev-parse', 'HEAD'), before, 'local commits unchanged');
  assert.equal(sh(local, 'git', ['rev-parse', '-q', '--verify', 'MERGE_HEAD'], true).status, 1, 'merge undone');
  assert.equal(git(local, 'status', '--porcelain', '--untracked-files=no'), '');
  return r.out;
});

caseRun('4. Mixed conflict: data and code both conflict, so it stops', () => {
  const { local, bot } = setup('mixed-conflict');
  const line = '<p class="tagline">';
  for (const [side, word, stamp] of [[bot, 'Bot', '2099-03-03T00:00:00.000Z'], [local, 'Owner', '2098-03-03T00:00:00.000Z']]) {
    edit(path.join(side, 'site', 'index.html'), line, `${line}${word} words. `);
    edit(path.join(side, 'data', 'hn.json'), hnLine(path.join(side, 'data', 'hn.json')), `"fetchedAt": "${stamp}"`);
    commitAll(side, `${word} change`);
  }
  git(bot, 'push', '-q', 'origin', 'main');
  const r = publish(local);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /site\/index\.html/);
  assert.equal(git(local, 'status', '--porcelain', '--untracked-files=no'), '');
  return r.out;
});

caseRun('5. Unsaved changes: refuses before touching anything', () => {
  const { local } = setup('dirty');
  fs.appendFileSync(path.join(local, 'SOURCES.md'), '\nNot committed.\n');
  const r = publish(local);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /not committed yet/);
  return r.out;
});

console.log('\nSummary:');
for (const r of results) console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name}`);
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
