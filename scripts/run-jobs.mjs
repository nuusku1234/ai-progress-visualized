// Runs a group of sources, then the derive step.
//   node scripts/run-jobs.mjs hourly|daily|all [--fixtures] [--out dir] [--break <source name>]
// --break is for the failure drill only: that one source fails as if its site were down.
// A failing source never stops the others. The exit code is 1 if any source failed,
// so the GitHub Actions run is marked failed and GitHub emails the owner.
import fs from 'node:fs';
import { parseArgs } from './lib/util.mjs';
import { runSource } from './lib/source-runner.mjs';
import { derive } from './derive.mjs';
import { writeChecks } from './lib/checks.mjs';
import metr from './sources/metr.mjs';
import epochBenchmarks from './sources/epoch-benchmarks.mjs';
import epochModels from './sources/epoch-models.mjs';
import epochCapacity from './sources/epoch-capacity.mjs';
import arena from './sources/arena.mjs';
import hn from './sources/hn.mjs';
import labsRss from './sources/labs-rss.mjs';
import arxiv from './sources/arxiv.mjs';

export const GROUPS = {
  hourly: [hn, labsRss, arxiv],
  daily: [metr, epochBenchmarks, epochModels, epochCapacity, arena],
};
GROUPS.all = [...GROUPS.daily, ...GROUPS.hourly];

export async function runGroup(group, args, opts = {}) {
  if (!GROUPS[group]) throw new Error(`Unknown group "${group}". Use: ${Object.keys(GROUPS).join(', ')}`);
  // "all" runs both jobs' sources (local use); each job still gets its own status file.
  const jobs = group === 'all' ? ['daily', 'hourly'] : [group];
  const byJob = {};
  const results = [];
  for (const job of jobs) {
    byJob[job] = [];
    for (const s of GROUPS[job]) {
      const src = args.break === s.name ? { ...s, getRaw: async () => { throw new Error(`failure drill: ${s.name} made to fail on purpose`); } } : s;
      let rs;
      try {
        rs = await runSource(src, args, opts);
      } catch (e) {
        // runSource handles its own errors; this is a last safety net.
        rs = [{ dataset: src.name, ok: false, status: 'error', error: e.message }];
      }
      byJob[job].push(...rs);
      results.push(...rs);
    }
  }
  const derived = await derive(args, opts);
  results.push(...derived);
  // Version 1.3 (F6): record this run's successful checks, one small file per job.
  for (const job of jobs) {
    try {
      writeChecks(args.out, job, [...byJob[job], ...derived], opts.now || new Date());
    } catch (e) {
      results.push({ dataset: `checks_${job}`, ok: false, status: 'error', error: e.message });
    }
  }
  return results;
}

async function main() {
  const args = parseArgs();
  const group = args.rest[0] || 'all';
  const results = await runGroup(group, args);
  const failed = results.filter((r) => !r.ok);
  const lines = results.map((r) => `| ${r.dataset} | ${r.ok ? 'ok' : 'FAILED'} | ${r.status} | ${(r.error || '').replace(/\|/g, '/')} |`);
  const summary = [`### Data update: ${group}${args.fixtures ? ' (fixtures)' : ''}`, '', '| dataset | run | status | error |', '|---|---|---|---|', ...lines, ''].join('\n');
  console.log('\n' + summary);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
  if (failed.length) {
    console.error(`${failed.length} dataset(s) failed: ${failed.map((f) => f.dataset).join(', ')}`);
    process.exitCode = 1;
  }
}

main();
