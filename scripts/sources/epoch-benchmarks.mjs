// Epoch AI "Capabilities & benchmarking" hub: Epoch Capabilities Index (ECI) and benchmark scores.
// One download (benchmark_data.zip, CC BY 4.0) feeds two datasets.
import fs from 'node:fs';
import path from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { parse as parseCsv } from 'csv-parse/sync';
import { httpGet, FIXTURES, readYaml, toNumber } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';
import { runningRecords, fitLinear } from '../../site/js/trends.js';

const ZIP_URL = 'https://epoch.ai/data/benchmark_data.zip';
const ECI_FILE = 'eci_scores.csv';
const SATURATION_MARGIN = 0.02;
const ECI_FIT_FROM = '2024-01-01';

export const name = 'epoch-benchmarks';
export const datasets = [
  { dataset: 'epoch_eci', source: 'Epoch AI, Capabilities Index', sourceUrl: 'https://epoch.ai/benchmarks/eci', license: 'CC BY 4.0', staleAfterHours: 72 },
  { dataset: 'epoch_benchmarks', source: 'Epoch AI, Benchmarking Hub', sourceUrl: 'https://epoch.ai/benchmarks', license: 'CC BY 4.0', staleAfterHours: 72 },
];

function wantedFiles() {
  const cfg = readYaml('config/benchmarks.yaml');
  return { cfg, files: [ECI_FILE, 'benchmark_metadata.csv', 'model_metadata.csv', ...cfg.benchmarks.map((b) => b.file)] };
}

export async function getRaw(args) {
  const { cfg, files } = wantedFiles();
  const out = {};
  if (args.fixtures) {
    for (const f of files) out[f] = fs.readFileSync(path.join(FIXTURES, 'epoch_benchmarks', f), 'utf8');
    return { cfg, files: out };
  }
  const zip = unzipSync(await httpGet(ZIP_URL, { as: 'buffer' }));
  for (const [p, bytes] of Object.entries(zip)) {
    const base = p.split('/').pop();
    if (files.includes(base)) out[base] = strFromU8(bytes);
  }
  for (const f of files) if (!out[f]) throw new Error(`File ${f} is missing from Epoch's benchmark download`);
  return { cfg, files: out };
}

const csv = (text) => parseCsv(text, { columns: true, relax_column_count: true, skip_empty_lines: true, bom: true });

/** "claude-fable-5-2_max" -> "Claude Fable 5.2 (max)" when Epoch gives no display name. */
export function prettyVersion(v) {
  const [base, setting] = String(v).split('_');
  const words = base.replace(/(\d)-(\d)(?=-|$)/g, '$1.$2').split('-').map((w) => (/^gpt$/i.test(w) ? 'GPT' : w.charAt(0).toUpperCase() + w.slice(1)));
  const s = words.join(' ').replace(/^GPT (\d)/, 'GPT-$1');
  return setting && setting !== 'unknown' ? `${s} (${setting})` : s;
}

export function parse(raw) {
  const { cfg, files } = raw;

  // ---- ECI ----
  const eciRows = csv(files[ECI_FILE])
    .map((r) => ({
      model: r['Display name'] || r.Model,
      org: r.Organization || '',
      date: String(r.date || '').slice(0, 10),
      value: toNumber(r.eci),
      ciLow: toNumber(r.eci_ci_low),
      ciHigh: toNumber(r.eci_ci_high),
      openWeights: /open/i.test(r['Accessibility group'] || ''),
    }))
    .filter((r) => r.date && r.value !== null);
  if (eciRows.length < 20) throw new Error(`ECI file has only ${eciRows.length} usable rows`);
  eciRows.sort((a, b) => (a.date < b.date ? -1 : 1));
  const records = runningRecords(eciRows);
  const top = records[records.length - 1];
  const fit = fitLinear(records.filter((r) => r.date >= ECI_FIT_FROM));

  // ---- Benchmarks ----
  const meta = Object.fromEntries(csv(files['benchmark_metadata.csv']).map((r) => [r.benchmark, r]));
  const names = Object.fromEntries(
    csv(files['model_metadata.csv']).filter((r) => r.model_version).map((r) => [r.model_version, r.display_name || r.model_group]),
  );
  const benchmarks = cfg.benchmarks.map((b) => {
    const rows = csv(files[b.file]);
    if (rows.length && !(b.column in rows[0])) throw new Error(`Column "${b.column}" not found in ${b.file}`);
    const points = rows
      .map((r) => ({
        model: String(names[r['Model version']] || r.Name || prettyVersion(r['Model version'])).replace(/ \(unknown( thinking)?\)$/i, ''),
        org: r.Organization || '',
        date: String(r['Release date'] || '').slice(0, 10),
        value: toNumber(r[b.column]),
      }))
      .filter((p) => p.date && p.value !== null)
      .sort((x, y) => (x.date < y.date ? -1 : 1));
    if (!points.length) throw new Error(`No scores in ${b.file}`);
    const recs = runningRecords(points);
    const best = recs[recs.length - 1];
    const m = meta[b.metadataName] || {};
    const ceiling = toNumber(m.score_ceiling) ?? 1;
    const randomBaseline = toNumber(m.random_baseline) ?? 0;
    return {
      id: b.id,
      label: b.label,
      about: b.about,
      ceiling,
      randomBaseline,
      saturated: best.value >= ceiling - SATURATION_MARGIN,
      best,
      lastDate: points[points.length - 1].date,
      points,
      records: recs,
    };
  });

  const maxDate = (arr) => arr.reduce((m, x) => (x > m ? x : m), '');
  return {
    epoch_eci: {
      dataAsOf: maxDate(eciRows.map((r) => r.date)),
      data: { models: eciRows, records, top, fit: fit && { ...fit, basis: `record-setting models since ${ECI_FIT_FROM}` } },
    },
    epoch_benchmarks: {
      dataAsOf: maxDate(benchmarks.map((b) => b.lastDate)),
      data: { saturationMargin: SATURATION_MARGIN, benchmarks },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
