// Arena (formerly LMArena) text leaderboard, from its official published dataset on Hugging Face
// (lmarena-ai/leaderboard-dataset, CC BY 4.0), read through Hugging Face's dataset viewer API.
import { httpGet, readFixture } from '../lib/util.mjs';
import { runIfMain } from '../lib/source-runner.mjs';

const DATASET = 'lmarena-ai/leaderboard-dataset';
const CONFIG = 'text_style_control'; // the arena's default view since May 2025
const TOP_N = 10;

export const name = 'arena';
export const datasets = [
  { dataset: 'arena', source: 'Arena text leaderboard (lmarena-ai dataset)', sourceUrl: 'https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset', license: 'CC BY 4.0', staleAfterHours: 72 },
];

export function apiUrl() {
  const p = new URLSearchParams({
    dataset: DATASET,
    config: CONFIG,
    split: 'latest',
    where: `"category"='overall'`,
    orderby: '"rank"',
    offset: '0',
    length: String(TOP_N),
  });
  return `https://datasets-server.huggingface.co/filter?${p}`;
}

export async function getRaw(args) {
  return args.fixtures ? readFixture('arena/filter.json', 'json') : httpGet(apiUrl(), { as: 'json' });
}

export function parse(json) {
  const rows = (json?.rows || []).map((r) => r.row);
  if (!rows.length || rows.some((r) => !r.model_name || typeof r.rating !== 'number')) throw new Error('Arena dataset answer has an unexpected format');
  const top = rows
    .sort((a, b) => a.rank - b.rank)
    .slice(0, TOP_N)
    .map((r) => ({
      rank: r.rank,
      model: r.model_name,
      org: r.organization,
      rating: Math.round(r.rating),
      ciLow: Math.round(r.rating_lower),
      ciHigh: Math.round(r.rating_upper),
      votes: r.vote_count,
      license: r.license,
    }));
  const date = rows[0].leaderboard_publish_date;
  return {
    arena: {
      dataAsOf: date,
      data: { board: 'Text, overall, with style control (default view)', publishedOn: date, top },
    },
  };
}

const src = { name, datasets, getRaw, parse };
export default src;
runIfMain(src, import.meta.url);
