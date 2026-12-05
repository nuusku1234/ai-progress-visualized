// Checks every link in content/milestones.yaml, content/predictions.yaml, content/experts.yaml and config/labs.yaml.
// Prints a table and writes it to reports/v1/link-check.md. Exit code 1 if any link fails.
// Usage: node scripts/check-links.mjs [--out file]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, USER_AGENT, readYaml, sleep } from './lib/util.mjs';

const outArg = process.argv.indexOf('--out');
const outFile = outArg > 0 ? process.argv[outArg + 1] : path.join(ROOT, 'reports', 'v1', 'link-check.md');

const links = [];
for (const m of readYaml('content/milestones.yaml').milestones) links.push({ list: 'milestone', label: `${m.date} ${m.title}`, url: m.url });
for (const p of readYaml('content/predictions.yaml').predictions) links.push({ list: 'prediction', label: `${p.person} (${p.saidYear})`, url: p.url });
for (const x of readYaml('content/experts.yaml').experts) links.push({ list: 'expert forecast', label: x.name, url: x.url });
const labs = readYaml('config/labs.yaml');
for (const l of [...labs.labs, ...(labs.extraFeeds || [])]) {
  if (l.site) links.push({ list: 'lab page', label: l.name, url: l.site });
  if (l.feed) links.push({ list: 'lab feed', label: l.name, url: l.feed });
}

async function check(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, { method, redirect: 'follow', headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' }, signal: AbortSignal.timeout(30000) });
      if (method === 'HEAD' && (res.status === 405 || res.status === 403 || res.status >= 500)) continue; // some sites refuse HEAD
      return { status: res.status, finalUrl: res.url };
    } catch (e) {
      if (method === 'GET') return { status: 0, error: e.message };
    }
  }
  return { status: 0, error: 'no answer' };
}

const rows = [];
let lastHost = '';
for (const l of links) {
  const host = new URL(l.url).host;
  if (host === lastHost) await sleep(1000); // be gentle with one site
  lastHost = host;
  const r = await check(l.url);
  rows.push({ ...l, ...r });
  console.log(`${String(r.status).padEnd(4)} ${l.list.padEnd(10)} ${l.url}`);
}

const ok = (s) => s >= 200 && s < 400;
const bad = rows.filter((r) => !ok(r.status));
const md = [
  `# Link check`,
  ``,
  `Run: ${new Date().toISOString()} · ${rows.length} links · ${rows.length - bad.length} ok · ${bad.length} not ok`,
  ``,
  `| List | Entry | Status | URL |`,
  `|---|---|---|---|`,
  ...rows.map((r) => `| ${r.list} | ${r.label.replace(/\|/g, '/')} | ${r.status || r.error} | ${r.url}${r.finalUrl && r.finalUrl !== r.url ? ` → ${r.finalUrl}` : ''} |`),
  ``,
].join('\n');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, md);
console.log(`\n${rows.length - bad.length}/${rows.length} ok. Written to ${path.relative(ROOT, outFile)}`);
process.exitCode = bad.length ? 1 : 0;
