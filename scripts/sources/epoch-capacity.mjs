// Epoch AI compute capacity: the largest AI data centers, and the total AI chip compute sold over time.
// Two Epoch downloads (both CC BY 4.0): data_centers.zip and ai_chip_sales.zip.
import { unzipSync, strFromU8 } from 'fflate';
import { parse as parseCsv } from 'csv-parse/sync';
import { httpGet, readFixture, toNumber } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';

const DC_ZIP = 'https://epoch.ai/data/data_centers/data_centers.zip';
const SALES_ZIP = 'https://epoch.ai/data/ai_chip_sales.zip';
const TOP_N = 10;

export const name = 'epoch-capacity';
export const datasets = [
  { dataset: 'epoch_capacity', source: 'Epoch AI, AI Data Centers and AI Chip Sales', sourceUrl: 'https://epoch.ai/data/ai-data-centers', license: 'CC BY 4.0', staleAfterHours: 72 },
];

function pick(zipBytes, file) {
  const zip = unzipSync(zipBytes);
  const key = Object.keys(zip).find((k) => k.split('/').pop() === file);
  if (!key) throw new Error(`${file} is missing from the Epoch download`);
  return strFromU8(zip[key]);
}

export async function getRaw(args) {
  if (args.fixtures) {
    return {
      dataCenters: readFixture('epoch_datacenters/data_centers.csv'),
      sales: readFixture('epoch_chip_sales/cumulative_timelines_by_designer.csv'),
    };
  }
  const dc = await httpGet(DC_ZIP, { as: 'buffer' });
  const sales = await httpGet(SALES_ZIP, { as: 'buffer' });
  return { dataCenters: pick(dc, 'data_centers.csv'), sales: pick(sales, 'cumulative_timelines_by_designer.csv') };
}

const csv = (t) => parseCsv(t, { columns: true, relax_column_count: true, skip_empty_lines: true, bom: true });
// Epoch's owner field can carry internal tags like "#confident".
const clean = (s) => String(s || '').replace(/#\w+/g, '').replace(/\s+/g, ' ').trim();

export function parse(raw) {
  const dcs = csv(raw.dataCenters)
    .map((r) => ({
      name: clean(r.Name),
      owner: clean(r.Owner),
      country: clean(r.Country),
      h100e: toNumber(r['Current H100 equivalents']),
      powerMW: toNumber(r['Current power (MW)']),
    }))
    .filter((r) => r.name && r.h100e > 0)
    .sort((a, b) => b.h100e - a.h100e);
  if (!dcs.length) throw new Error('No data centers with H100-equivalents');

  // Total AI chip compute sold, by chip designer, per quarter (cumulative since 2022).
  const rows = csv(raw.sales);
  if (!rows.length || !('Compute estimate in H100e (median)' in rows[0])) throw new Error('Chip sales CSV has an unexpected format');
  const byQuarter = new Map();
  for (const r of rows) {
    const end = String(r['End date']).slice(0, 10);
    if (!byQuarter.has(end)) byQuarter.set(end, { date: end, incomplete: false, byDesigner: {} });
    const q = byQuarter.get(end);
    if (String(r.Incomplete).toLowerCase() === 'true') q.incomplete = true;
    q.byDesigner[r['Chip manufacturer']] = toNumber(r['Compute estimate in H100e (median)']) || 0;
  }
  const quarters = [...byQuarter.values()]
    .filter((q) => !q.incomplete)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((q) => ({ ...q, total: Object.values(q.byDesigner).reduce((s, v) => s + v, 0) }));
  if (quarters.length < 5) throw new Error('Too few complete quarters of chip sales data');
  const last = quarters[quarters.length - 1];
  const yearAgo = quarters[quarters.length - 5];
  const designers = [...new Set(quarters.flatMap((q) => Object.keys(q.byDesigner)))];
  const skipped = [...byQuarter.values()].filter((q) => q.incomplete).map((q) => q.date);

  return {
    epoch_capacity: {
      dataAsOf: last.date,
      data: {
        dataCenters: dcs.slice(0, TOP_N),
        dataCentersTracked: dcs.length,
        quarters: quarters.map(({ date, byDesigner, total }) => ({ date, byDesigner, total })),
        designers,
        latestTotal: { date: last.date, h100e: last.total },
        growthLastYear: { from: yearAgo.date, to: last.date, factor: last.total / yearAgo.total },
        skippedIncompleteQuarters: skipped,
      },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
