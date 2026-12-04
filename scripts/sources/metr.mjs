// METR time horizons: how long a task (in human working time) AI agents finish with 50% success.
// Source: METR's own published results file (CC BY 4.0), linked from https://metr.org/time-horizons/
import YAML from 'yaml';
import { httpGet, readFixture } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';
import { fitExponential, runningRecords } from '../../site/js/trends.js';

const PAGE = 'https://metr.org/time-horizons/';
const FALLBACK_FILE = 'https://metr.org/assets/benchmark_results_1_1.yaml';
// METR leaves out points whose central estimate is above 16 hours when it fits the trend.
const FIT_MAX_MINUTES = 16 * 60;
const FIT_FROM = '2023-01-01';

export const name = 'metr';
export const datasets = [
  {
    dataset: 'metr_horizon',
    source: 'METR',
    sourceUrl: PAGE,
    license: 'CC BY 4.0',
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
    return { yaml: readFixture('metr/benchmark_results_1_1.yaml'), file: { url: FALLBACK_FILE, version: '1.1', allVersions: ['1.1'] } };
  }
  let file = null;
  try {
    file = pickResultsFile(await httpGet(PAGE));
  } catch {
    // fall through to the known file
  }
  file = file || { url: FALLBACK_FILE, version: '1.1', allVersions: ['1.1'] };
  return { yaml: await httpGet(file.url), file };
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
/** Two entries with the same name (e.g. two Claude 3.5 Sonnet versions) get their month added. */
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

export function parse(raw) {
  const doc = YAML.parse(raw.yaml);
  const version = doc.benchmark_name || `METR-Horizon-v${raw.file.version}`;
  const models = Object.entries(doc.results || {}).map(([id, r]) => {
    const m = r.metrics || {};
    return {
      id,
      name: prettyModelName(id),
      date: dateStr(r.release_date),
      p50Minutes: m.p50_horizon_length?.estimate ?? null,
      p50Low: m.p50_horizon_length?.ci_low ?? null,
      p50High: m.p50_horizon_length?.ci_high ?? null,
      p80Minutes: m.p80_horizon_length?.estimate ?? null,
      isSota: Boolean(m.is_sota),
      version: r.benchmark_name || version,
    };
  }).filter((m) => m.p50Minutes > 0 && m.date);
  models.sort((a, b) => (a.date < b.date ? -1 : 1));
  disambiguate(models);

  // METR's file can carry a few old models measured with an earlier method version.
  // We never mix them silently: they are flagged, drawn differently, and left out of the fit.
  for (const m of models) m.olderMethod = m.version !== version;
  const olderVersions = [...new Set(models.filter((m) => m.olderMethod).map((m) => m.version))];

  // Trend: frontier models (METR's "state of the art" flag) since 2023, same 16-hour cut as METR.
  const fitPoints = models
    .filter((m) => m.isSota && !m.olderMethod && m.date >= FIT_FROM && m.p50Minutes <= FIT_MAX_MINUTES)
    .map((m) => ({ date: m.date, value: m.p50Minutes }));
  const fit = fitExponential(fitPoints);
  const frontier = runningRecords(models.filter((m) => !m.olderMethod).map((m) => ({ date: m.date, value: m.p50Minutes, id: m.id })));
  const last = frontier[frontier.length - 1];
  const lastModel = models.find((m) => m.id === last.id);

  const dt = doc.doubling_time_in_days || {};
  return {
    metr_horizon: {
      dataAsOf: models[models.length - 1].date,
      note: '',
      data: {
        methodology: version,
        olderMethodVersions: olderVersions,
        availableVersions: raw.file.allVersions,
        resultsFile: raw.file.url,
        models,
        fit: fit && { ...fit, fitFrom: FIT_FROM, excludesAboveMinutes: FIT_MAX_MINUTES, basis: 'METR state-of-the-art models' },
        metrPublishedDoublingDays: dt.from_2023_on
          ? { since2023: dt.from_2023_on.point_estimate ?? null, ciLow: dt.from_2023_on.ci_low ?? null, ciHigh: dt.from_2023_on.ci_high ?? null }
          : null,
        lastMeasured: { date: lastModel.date, value: lastModel.p50Minutes, model: lastModel.name },
      },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
