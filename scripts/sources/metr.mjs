// METR time horizons: how long a task (in human working time) AI agents finish with 50% success.
//
// METR now publishes two kinds of time-horizon data, measured on different task suites.
// They are NOT comparable (a harder suite gives every model a lower number), so we keep them apart:
//
//  1. Newest series, used for the trend line, the ticker and the meter:
//     "TH1.1 + TH2" from METR's Q4 2026 capability update (published 2026-11-20). METR publishes each
//     figure's data as JSON ("Download data (JSON)"). We read the headline figure: per-model 50% time
//     horizons with METR's own frontier flags, and METR's own frontier trend line and doubling time.
//  2. Earlier series, drawn separately and never mixed into the trend:
//     "Time Horizon 1.1" (and the 3 models METR still lists under Time Horizon 1.0), from the results
//     file linked on https://metr.org/time-horizons/ (CC BY 4.0). That page says it is no longer updated.
//
// When METR publishes a newer update, point LATEST at its headline figure's JSON (see DECISIONS.md).
import YAML from 'yaml';
import { httpGet, readFixture } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';
import { fitExponential, runningRecords, toDays } from '../../site/js/trends.js';

const PAGE = 'https://metr.org/time-horizons/';
const FALLBACK_FILE = 'https://metr.org/assets/benchmark_results_1_1.yaml';

export const LATEST = {
  id: 'th2',
  label: 'TH1.1 + TH2',
  title: 'METR Q4 2026 capability update',
  published: '2026-11-20',
  postUrl: 'https://metr.org/blog/2026-11-20-q4-2026-capability-update/',
  dataUrl: 'https://metr.org/assets/images/q4-2026-capability-update/cad6b5d98261f80c.json',
  // What we expect inside the JSON; anything else fails loudly (the card then shows Stale).
  chart: 'headline/panel2',
  series: 'TH1.1 and TH2',
};

export const name = 'metr';
export const datasets = [
  {
    dataset: 'metr_horizon',
    source: 'METR',
    sourceUrl: LATEST.postUrl,
    // The Q4 2026 post states no license; METR's time-horizons page data is CC BY 4.0. We attribute and link.
    license: 'Attributed to METR (no license stated on the Q4 2026 post; time-horizons page data CC BY 4.0)',
    staleAfterHours: 72,
  },
];

/** Find the newest results file the METR page links to, e.g. /assets/benchmark_results_1_1.yaml */
export function pickResultsFile(html) {
  const found = [...html.matchAll(/\/assets\/benchmark_results_(\d+)_(\d+)\.yaml/g)].map((m) => ({
    path: m[0],
    major: Number(m[1]),
    minor: Number(m[2]),
  }));
  if (!found.length) return null;
  found.sort((a, b) => b.major - a.major || b.minor - a.minor);
  return { url: new URL(found[0].path, PAGE).toString(), version: `${found[0].major}.${found[0].minor}`, allVersions: [...new Set(found.map((f) => `${f.major}.${f.minor}`))] };
}

export async function getRaw(args) {
  if (args.fixtures) {
    return {
      yaml: readFixture('metr/benchmark_results_1_1.yaml'),
      file: { url: FALLBACK_FILE, version: '1.1', allVersions: ['1.1'] },
      latestJson: readFixture('metr/q4_2026_th11_th2_headline.json'),
    };
  }
  let file = null;
  try {
    file = pickResultsFile(await httpGet(PAGE));
  } catch {
    // fall through to the known file
  }
  file = file || { url: FALLBACK_FILE, version: '1.1', allVersions: ['1.1'] };
  const yaml = await httpGet(file.url);
  const latestJson = await httpGet(LATEST.dataUrl);
  return { yaml, file, latestJson };
}

const NAME_FIXES = [
  [/^gpt/i, 'GPT'], [/^claude/i, 'Claude'], [/^gemini/i, 'Gemini'], [/^davinci/i, 'davinci'],
  [/^o(\d)/i, 'o$1'], [/^grok/i, 'Grok'], [/^deepseek/i, 'DeepSeek'], [/^qwen/i, 'Qwen'], [/^kimi/i, 'Kimi'],
];

export function prettyModelName(id) {
  const s = id
    .replace(/_inspect$/, '')
    .replace(/_20\d{6}$/, '') // _20241022
    .replace(/_20\d{2}_\d{2}_\d{2}$/, '') // _2025_08_07
    .replace(/(\d)_(\d)(?=_|$)/g, '$1.$2'); // 3_5 -> 3.5
  return s
    .split('_')
    .map((p) => {
      for (const [re, rep] of NAME_FIXES) if (re.test(p)) return p.replace(re, rep);
      return p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join(' ')
    .replace(/^GPT ?(\d)/, 'GPT-$1');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Two entries with the same name in one series (e.g. two Claude 3.5 Sonnet versions) get their month added. */
function disambiguate(models) {
  const count = {};
  for (const m of models) count[m.name] = (count[m.name] || 0) + 1;
  for (const m of models) {
    if (count[m.name] > 1) m.name += ` (${MONTHS[Number(m.date.slice(5, 7)) - 1]} ${m.date.slice(0, 4)})`;
  }
}

function dateStr(v) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** The earlier series: METR's Time Horizon 1.1 results file (with a few models still on 1.0). */
export function parseEarlier(raw) {
  const doc = YAML.parse(raw.yaml);
  const version = doc.benchmark_name || `METR-Horizon-v${raw.file.version}`;
  const models = Object.entries(doc.results || {}).map(([id, r]) => {
    const m = r.metrics || {};
    const v = r.benchmark_name || version;
    return {
      id: `${v === version ? 'th11' : 'th10'}:${id}`,
      name: prettyModelName(id),
      date: dateStr(r.release_date),
      p50Minutes: m.p50_horizon_length?.estimate ?? null,
      p50Low: m.p50_horizon_length?.ci_low ?? null,
      p50High: m.p50_horizon_length?.ci_high ?? null,
      isSota: Boolean(m.is_sota),
      series: v === version ? 'th11' : 'th10',
      version: v,
    };
  }).filter((m) => m.p50Minutes > 0 && m.date);
  disambiguate(models);
  const dt = doc.doubling_time_in_days?.from_2023_on;
  return { version, models, publishedDoublingDays: dt ? dt.point_estimate ?? null : null };
}

/** The newest series: the headline figure of METR's latest capability update. */
export function parseLatest(jsonText) {
  const doc = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
  if (doc.chart !== LATEST.chart) throw new Error(`METR figure is "${doc.chart}", expected "${LATEST.chart}"`);
  const panel = (doc.panels || []).find((p) => p.tables?.some((t) => t.name === 'models'));
  if (!panel) throw new Error('METR figure has no "models" table');
  if (panel.y?.unit !== 'minutes') throw new Error(`METR figure y unit is "${panel.y?.unit}", expected minutes`);
  const table = (n) => panel.tables.find((t) => t.name === n)?.rows || [];
  const rows = table('models').filter((r) => r.series === LATEST.series);
  if (rows.length < 5) throw new Error(`METR figure has only ${rows.length} models in series "${LATEST.series}"`);
  const models = rows.map((r) => {
    for (const k of ['model', 'released', 'horizon_minutes']) if (r[k] === undefined || r[k] === null) throw new Error(`METR figure row is missing "${k}"`);
    return {
      id: `${LATEST.id}:${slug(r.model)}`,
      name: r.model,
      date: String(r.released).slice(0, 10),
      p50Minutes: Number(r.horizon_minutes),
      p50Low: r.horizon_minutes_low_95 ?? null,
      p50High: r.horizon_minutes_high_95 ?? null,
      isSota: Boolean(r.frontier),
      series: LATEST.id,
      version: LATEST.label,
    };
  }).filter((m) => m.p50Minutes > 0 && /^\d{4}-\d{2}-\d{2}$/.test(m.date));
  const trend = table('frontier trends').find((t) => t.series === LATEST.series);
  if (!trend) throw new Error('METR figure has no frontier trend for the newest series');
  // METR's own trend line, as published: two end points on an exponential.
  const days = toDays(trend.to) - toDays(trend.from);
  const log2PerDay = Math.log2(trend.horizon_minutes_to / trend.horizon_minutes_from) / days;
  const fit = {
    log2PerDay,
    log2Intercept: Math.log2(trend.horizon_minutes_from) - log2PerDay * toDays(trend.from),
    doublingDays: 1 / log2PerDay,
    growthPerYear: 2 ** (log2PerDay * 365.25),
    doublingMonths: trend.doubling_months ?? null,
    doublingMonthsLow95: trend.doubling_months_low_95 ?? null,
    doublingMonthsHigh95: trend.doubling_months_high_95 ?? null,
    r2: trend.r_squared ?? null,
    from: trend.from,
    to: trend.to,
    fitFrom: trend.from,
    basis: "METR's published frontier trend (TH1.1 + TH2)",
  };
  const longest = table('task limits').find((t) => t.task_set === LATEST.series)?.longest_task_minutes ?? null;
  return { models, fit, longestTaskMinutes: longest };
}

export function parse(raw) {
  const latest = parseLatest(raw.latestJson);
  const earlier = parseEarlier(raw);
  const models = [...latest.models, ...earlier.models].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  // Check: our own least-squares fit on METR's frontier points of the newest series.
  const ownFit = fitExponential(latest.models.filter((m) => m.isSota).map((m) => ({ date: m.date, value: m.p50Minutes })));

  // Last real measurement = newest record-setting model in the newest series.
  const frontier = runningRecords(latest.models.map((m) => ({ date: m.date, value: m.p50Minutes, id: m.id })));
  const last = latest.models.find((m) => m.id === frontier[frontier.length - 1].id);

  return {
    metr_horizon: {
      dataAsOf: LATEST.published,
      note: '',
      data: {
        methodology: LATEST.label,
        primarySeries: LATEST.id,
        series: [
          { id: LATEST.id, label: LATEST.label, title: LATEST.title, published: LATEST.published, url: LATEST.postUrl, dataUrl: LATEST.dataUrl, inTrend: true, longestTaskMinutes: latest.longestTaskMinutes },
          { id: 'th11', label: 'Time Horizon 1.1', title: 'METR time-horizons page', url: PAGE, dataUrl: raw.file.url, inTrend: false, publishedDoublingDays: earlier.publishedDoublingDays },
          { id: 'th10', label: 'Time Horizon 1.0', title: 'METR time-horizons page (older method)', url: PAGE, dataUrl: raw.file.url, inTrend: false },
        ].filter((s) => models.some((m) => m.series === s.id)),
        availableVersions: raw.file.allVersions,
        models,
        fit: latest.fit,
        ownFitDoublingDays: ownFit ? ownFit.doublingDays : null,
        lastMeasured: { date: last.date, value: last.p50Minutes, model: last.name, series: LATEST.label },
      },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
