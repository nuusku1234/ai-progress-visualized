// Writing data files: shared header, schema validation, "keep last good data" on failure,
// and "write only when something changed" so the scheduled jobs commit only real changes.
import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import { ROOT, readJsonIfExists } from './util.mjs';

const headerSchema = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema', 'dataset.schema.json'), 'utf8'));
const dataSchemas = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema', 'data.schema.json'), 'utf8'));

const ajv = new Ajv({ allErrors: true, strict: false });
const validateHeader = ajv.compile(headerSchema);
const dataValidators = Object.fromEntries(
  Object.entries(dataSchemas.datasets).map(([name, s]) => [name, ajv.compile({ ...s, definitions: dataSchemas.definitions })]),
);

export function validateDataset(ds) {
  const errors = [];
  if (!validateHeader(ds)) errors.push(...validateHeader.errors.map((e) => `header ${e.instancePath} ${e.message}`));
  const v = dataValidators[ds.dataset];
  if (!v) errors.push(`no data schema for dataset "${ds.dataset}"`);
  else if (ds.data !== null && !v(ds.data)) {
    errors.push(...v.errors.slice(0, 8).map((e) => `data ${e.instancePath} ${e.message}`));
  }
  if (errors.length) {
    const err = new Error(`Schema check failed for ${ds.dataset}: ${errors.join('; ')}`);
    err.schemaErrors = errors;
    throw err;
  }
  return true;
}

function stable(ds) {
  // Only fields that mean the data really changed.
  return JSON.stringify({ status: ds.status, note: ds.note, dataAsOf: ds.dataAsOf, data: ds.data });
}

export function datasetPath(outDir, name) {
  return path.join(outDir, `${name}.json`);
}

/**
 * Write a dataset if its content changed, or if the stored copy is getting old
 * (so "updated X ago" on the page stays truthful without hourly no-op commits).
 * Returns 'written' | 'unchanged'.
 */
export function writeDataset(outDir, ds, now = new Date()) {
  validateDataset(ds);
  fs.mkdirSync(outDir, { recursive: true });
  const p = datasetPath(outDir, ds.dataset);
  const prev = readJsonIfExists(p);
  if (prev && stable(prev) === stable(ds) && prev.fetchedAt) {
    const ageH = (now - new Date(prev.fetchedAt)) / 3.6e6;
    // Refresh the timestamp once it has used half of its freshness budget.
    if (ageH < ds.staleAfterHours / 2) return 'unchanged';
  }
  fs.writeFileSync(p, JSON.stringify(ds, null, 1) + '\n');
  return 'written';
}

/**
 * Run one dataset producer with the failure rules:
 * - success: write data with status ok (or needs-token)
 * - failure: keep the last good data, mark it stale, record the error; report failure
 * meta: { dataset, source, sourceUrl, license, staleAfterHours }
 * produce: async () => ({ data, dataAsOf, status?, note? })
 */
export async function runDataset(outDir, meta, produce, { log = console.log, now = new Date() } = {}) {
  const base = {
    dataset: meta.dataset,
    source: meta.source,
    sourceUrl: meta.sourceUrl,
    license: meta.license || '',
    staleAfterHours: meta.staleAfterHours,
  };
  try {
    const r = await produce();
    const ds = {
      ...base,
      fetchedAt: now.toISOString(),
      dataAsOf: r.dataAsOf ?? null,
      status: r.status || 'ok',
      note: r.note || '',
      data: r.data,
    };
    if (r.partialError) ds.lastFailedAt = now.toISOString();
    const result = writeDataset(outDir, ds, now);
    log(`  ${meta.dataset}: ${ds.status} (${result})${r.partialError ? ` - partly failed: ${r.partialError}` : ''}`);
    // A partial failure (e.g. one of several feeds) still fails the job so the owner gets an email.
    return { dataset: meta.dataset, ok: !r.partialError, status: ds.status, error: r.partialError };
  } catch (e) {
    const msg = String(e && e.message ? e.message : e).slice(0, 300);
    const prev = readJsonIfExists(datasetPath(outDir, meta.dataset));
    let ds;
    if (prev && prev.data) {
      ds = { ...prev, ...base, fetchedAt: prev.fetchedAt, status: 'stale', note: `Last update failed: ${msg}`, lastFailedAt: now.toISOString() };
    } else {
      ds = { ...base, fetchedAt: null, dataAsOf: null, status: 'error', note: `Update failed and no earlier data exists: ${msg}`, lastFailedAt: now.toISOString(), data: null };
    }
    // lastFailedAt changes every run; write anyway so the page shows the failure.
    try {
      validateDataset(ds);
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(datasetPath(outDir, meta.dataset), JSON.stringify(ds, null, 1) + '\n');
    } catch (e2) {
      log(`  ${meta.dataset}: could not even write the stale marker: ${e2.message}`);
    }
    log(`  ${meta.dataset}: FAILED -> ${ds.status}: ${msg}`);
    return { dataset: meta.dataset, ok: false, status: ds.status, error: msg };
  }
}
