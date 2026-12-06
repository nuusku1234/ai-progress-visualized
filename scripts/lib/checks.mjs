// Version 1.3 (F6): one small status file per scheduled job, written on every run.
//   data/checks_hourly.json, data/checks_daily.json
// For each dataset the job produced: the time of its last successful check (lastOkAt), the last run's
// result, and its status. The page shows "Updated" from lastOkAt, so a source that had nothing new does not
// look old, and a card turns stale only when its checks fail or stop. The file changes on every run (a few
// hundred bytes), so the data commit and redeploy happen every run; that is what keeps "Updated" true.
import fs from 'node:fs';
import path from 'node:path';
import { readJsonIfExists } from './util.mjs';
import { validateDataset } from './dataset.mjs';

const STALE_AFTER = { hourly: 3, daily: 30 };

export function checksName(job) {
  return `checks_${job}`;
}

/** Merge one run's results into the job's status file. results: [{ dataset, ok, status }]. */
export function buildChecks(prev, job, results, now = new Date()) {
  const at = now.toISOString();
  const datasets = { ...(prev?.data?.datasets || {}) };
  for (const r of results) {
    const before = datasets[r.dataset] || {};
    datasets[r.dataset] = {
      lastRunAt: at,
      lastRunOk: !!r.ok,
      status: r.status || (r.ok ? 'ok' : 'error'),
      lastOkAt: r.ok ? at : before.lastOkAt || null,
    };
  }
  const failed = results.filter((r) => !r.ok).map((r) => r.dataset);
  return {
    dataset: checksName(job),
    source: `This site's ${job} update job`,
    sourceUrl: 'https://github.com/nuusku1234/ai-progress-visualized/actions',
    license: '',
    fetchedAt: at,
    dataAsOf: at,
    status: failed.length ? 'stale' : 'ok',
    note: failed.length ? `Failed in the last run: ${failed.join(', ')}` : '',
    staleAfterHours: STALE_AFTER[job] || 30,
    data: { job, ranAt: at, datasets },
  };
}

export function writeChecks(outDir, job, results, now = new Date()) {
  const p = path.join(outDir, `${checksName(job)}.json`);
  const ds = buildChecks(readJsonIfExists(p), job, results, now);
  validateDataset(ds);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(p, JSON.stringify(ds, null, 1) + '\n');
  return ds;
}
