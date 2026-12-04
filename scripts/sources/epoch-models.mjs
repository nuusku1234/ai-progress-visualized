// Epoch AI "Notable AI models": training compute over time, and recent releases per lab.
import { parse as parseCsv } from 'csv-parse/sync';
import { httpGet, readFixture, toNumber } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';
import { fitExponential, runningRecords } from '../../site/js/trends.js';

const CSV_URL = 'https://epoch.ai/data/notable_ai_models.csv';
const FIT_FROM = '2018-01-01';
const RECENT_FROM_YEARS = 3;

export const name = 'epoch-models';
export const datasets = [
  { dataset: 'epoch_compute', source: 'Epoch AI, Notable AI Models', sourceUrl: 'https://epoch.ai/data/ai-models', license: 'CC BY 4.0', staleAfterHours: 72 },
];

export async function getRaw(args) {
  return args.fixtures ? readFixture('epoch_models/notable_ai_models.csv') : httpGet(CSV_URL);
}

export function parse(raw, { now = new Date() } = {}) {
  const rows = parseCsv(raw, { columns: true, relax_column_count: true, skip_empty_lines: true, bom: true });
  if (!rows.length || !('Training compute (FLOP)' in rows[0])) throw new Error('Epoch models CSV has an unexpected format');
  const all = rows
    .map((r) => ({
      model: r.Model,
      org: r.Organization || '',
      date: String(r['Publication date'] || '').slice(0, 10),
      flop: toNumber(r['Training compute (FLOP)']),
      frontier: String(r['Frontier model']).toLowerCase() === 'true',
      domain: r.Domain || '',
    }))
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date));
  const withCompute = all.filter((r) => r.flop > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (withCompute.length < 100) throw new Error(`Only ${withCompute.length} models with training compute`);

  const fitPts = withCompute.filter((r) => r.frontier && r.date >= FIT_FROM).map((r) => ({ date: r.date, value: r.flop }));
  const fit = fitExponential(fitPts);
  const records = runningRecords(withCompute.map((r) => ({ ...r, value: r.flop })));
  const largest = records[records.length - 1];

  const cutoff = new Date(now);
  cutoff.setFullYear(cutoff.getFullYear() - RECENT_FROM_YEARS);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  const recentModels = all
    .filter((r) => r.date >= cutoffStr)
    .map(({ model, org, date }) => ({ model, org, date }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  return {
    epoch_compute: {
      dataAsOf: all.reduce((m, r) => (r.date > m ? r.date : m), ''),
      data: {
        models: withCompute.map(({ model, org, date, flop, frontier }) => ({ model, org, date, flop, frontier })),
        fit: fit && { ...fit, basis: `Epoch "frontier" models since ${FIT_FROM}` },
        largest: { model: largest.model, org: largest.org, date: largest.date, flop: largest.flop },
        recentModels,
      },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
