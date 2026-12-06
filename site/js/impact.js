// Estimated impact (automatic), version 1.1, item E6.
// The fixed, published formula. Shared by the data pipeline (scoring) and the page (which prints the
// formula from these same constants, so the page can never disagree with the code).
//
// score = 1 + records + notable + coverage + attention, rounded to the nearest whole number, 1 to 7.
// Expert-curated signals (records on METR, Epoch's Capabilities Index or a tracked benchmark, and Epoch's
// notable-models list) can add up to 2.75; attention signals (independent coverage, Hacker News points)
// up to 2.0. The highest possible total is 5.75, which rounds to 6: no mix of these signals gives 7,
// which the rubric reserves for changes to daily life for most people (the signals cannot see that).

export const IMPACT = {
  base: 1,
  records: {
    metr: 1.25, // a new frontier point on METR's task-length chart (any METR series, each kept separate)
    eci: 1.0, // a new top score on Epoch's Capabilities Index
    benchmark: 0.5, // a new best on one benchmark tracked on this page (each)
    benchmarkMax: 1.0,
    cap: 2.0, // records and research results together (version 1.2), so the highest total stays 5.75
  },
  // Version 1.2 (F2): a research result (see REAL_ADVANCE below) without a tracked record.
  research: {
    result: 1.25, // the title states a result: a proof, a disproof, a solved problem, a discovery, a new design
    primary: 0.75, // ... and it comes straight from a lab (its blog, site or code page) or is a paper
  },
  notable: 0.75, // listed in Epoch AI's notable-models database
  coverage: { perExtraSource: 0.5, cap: 1.0 }, // independent source types beyond the first (3 types, so at most 1.0)
  attention: { minPoints: 100, fullPoints: 5000, cap: 1.0 }, // Hacker News points, log scale, capped
  min: 1,
  max: 7,
  provisionalDays: 90, // younger items are provisional (hollow dot) and re-scored on every update
  rescoreDays: 30, // the score at 30 days is recorded too
};

/** The highest total the formula can reach (computed, so the page and the tests never type it). */
export const MAX_TOTAL = IMPACT.base + IMPACT.records.cap + IMPACT.notable + IMPACT.coverage.cap + IMPACT.attention.cap;

// Independent source types for "coverage".
// Epoch AI and METR count as one type: their records are already scored above.
// arXiv is not used: its feeds give only today's titles, so there is no history to match.
export const SOURCE_TYPES = {
  lab: 'official lab blog',
  hn: 'Hacker News',
  records: 'Epoch AI or METR records',
};

/** Points from Hacker News: 0 at 100 points, the full cap at 5,000 points, on a log scale. */
export function attentionPoints(points) {
  const a = IMPACT.attention;
  if (!points || points < a.minPoints) return 0;
  return Math.min(a.cap, (a.cap * Math.log10(points / a.minPoints)) / Math.log10(a.fullPoints / a.minPoints));
}

/**
 * signals: { metrRecord: bool, eciRecord: bool, benchmarkRecords: [labels], notable: bool,
 *            sources: [types from SOURCE_TYPES], hnPoints: number }
 * Returns { score, raw, parts: [{ label, points }] } with every part that added something.
 */
export function scoreSignals(signals) {
  const r = IMPACT.records;
  const parts = [];
  let records = 0;
  if (signals.metrRecord) records += r.metr;
  if (signals.eciRecord) records += r.eci;
  const bench = Math.min(r.benchmarkMax, (signals.benchmarkRecords || []).length * r.benchmark);
  records += bench;
  const recordsCapped = Math.min(r.cap, records);
  if (recordsCapped > 0) {
    const what = [signals.metrRecord && 'METR task length', signals.eciRecord && "Epoch's Capabilities Index", ...(signals.benchmarkRecords || [])].filter(Boolean);
    parts.push({ label: `New record: ${what.join(', ')}`, points: recordsCapped });
  }
  const research = researchPoints(signals.research, recordsCapped);
  if (research) parts.push(research);
  if (signals.notable) parts.push({ label: "Listed in Epoch AI's notable models", points: IMPACT.notable });
  const types = [...new Set(signals.sources || [])];
  const coverage = Math.min(IMPACT.coverage.cap, Math.max(0, types.length - 1) * IMPACT.coverage.perExtraSource);
  if (coverage > 0) parts.push({ label: `Covered by ${types.length} independent source types (${types.map((t) => SOURCE_TYPES[t] || t).join(', ')})`, points: coverage });
  const att = attentionPoints(signals.hnPoints);
  if (att > 0) parts.push({ label: `${signals.hnPoints} points on Hacker News`, points: Math.round(att * 100) / 100 });
  const raw = IMPACT.base + parts.reduce((s, p) => s + p.points, 0);
  const score = Math.max(IMPACT.min, Math.min(IMPACT.max, Math.round(raw)));
  return { score, raw: Math.round(raw * 100) / 100, parts };
}

/** What the numbers mean. Fixed historical anchors: a guide for readers, never scored or plotted. */
export const RUBRIC = [
  { score: 1, text: 'Routine: a blog post, a small update, a story that drew little notice.' },
  { score: 2, text: 'Noticed: a notable model with little else, or a story many people read.' },
  { score: 3, text: 'Solid: a notable release that several independent sources covered.' },
  { score: 4, text: 'Big: a major release, often with a new record on a tracked measure.' },
  { score: 5, text: 'Major step, like AlphaGo beating Lee Sedol (2016).' },
  { score: 6, text: 'Turning point, like the launch of ChatGPT (2022).' },
  { score: 7, text: 'Reserved for changes to daily life for most people.' },
];

// ---------------------------------------------------------------- version 1.2 (F2): only real advances
// The impact timeline, its "highest scores" list and the top of the news feed show only real advances:
//   1. new AI models (items built from Epoch AI's or METR's records; every model item is one),
//   2. new records on tracked measures (these are attached to model items, so rule 1 covers them),
//   3. research results: the title states a result (RESULT words), or names a science or math topic
//      (TOPIC words) and comes from a primary source (a lab's own blog, site or code page, or a paper),
//      or it is a paper with strong attention on Hacker News.
// Everything else is excluded. Exclusion words are checked first, so a research word inside a business,
// policy or drama headline ("OpenAI might have stolen another major proof") does not let it through.
// Words are matched as whole words, case ignored. The page prints these lists, so they are published.
export const REAL_ADVANCE = {
  exclude: [
    { id: 'product', label: 'product or how-to', words: ['app', 'apps', 'feature', 'features', 'plugin', 'extension', 'integration', 'integrations', 'now available', 'available in', 'available on', 'rolls out', 'rolling out', 'pricing', 'subscription', 'subscriptions', 'for business', 'for enterprise', 'for teams', 'enterprise', 'customer', 'customers', 'case study', 'tips', 'trends', 'how to', 'guide', 'tutorial', 'primer', 'course', 'prompts', 'shopping', 'holiday', 'webinar', 'event', 'conference', 'recap', 'we announced', 'api', 'sdk', 'workflow', 'workflows', 'with codex', 'with chatgpt', 'in chatgpt', 'into chatgpt', 'in gemini', 'personal finance'] },
    // Version 1.3: a lab's customer stories are marketing whatever the title says, so their links count too.
    { id: 'marketing', label: 'marketing', words: ['ads', 'advert', 'advertising', 'brand', 'campaign', 'sponsored'], paths: ['/customer-stories/', '/case-studies/'] },
    { id: 'policy', label: 'policy, law or government', words: ['policy', 'policies', 'regulation', 'regulators', 'law', 'laws', 'lawsuit', 'sues', 'sued', 'court', 'judge', 'government', 'governments', 'public servants', 'senate', 'congress', 'eu', 'ban', 'bans', 'banned', 'election', 'elections', 'military', 'pentagon', 'police', 'surveillance', 'advisory', 'council', 'governance', 'commitments', 'access for', 'expanding access', 'expanding ai access', 'copyright'] },
    { id: 'business', label: 'business', words: ['acquires', 'acquired', 'acquisition', 'merger', 'partnership', 'partners', 'partner', 'deal', 'deals', 'hires', 'hiring', 'layoffs', 'jobs', 'ceo', 'contract', 'office', 'offices', 'startup', 'startups', 'company', 'build with', 'collections', 'bill'] },
    { id: 'finance', label: 'finance', words: ['funding', 'raises', 'raise', 'raised', 'valuation', 'ipo', 'revenue', 'earnings', 'quarterly', 'stock', 'stocks', 'shares', 'investors', 'investment', 'invests', 'sell-off', 'selloff', 'bubble', 'capital', 'billion', 'million', 'goldman', 'profit', 'profits', '$'] },
    { id: 'opinion', label: 'opinion or personal story', words: ['i', 'my', 'me', 'why', 'should', 'opinion', 'essay', 'thoughts', 'the case for', 'the case against', 'a look at', 'questions about', 'what we learned', 'lessons', 'debt', 'considered harmful', 'hype', 'slop', 'fear', 'fears', 'warns', 'doom', 'rant', 'mined', 'egoless', 'not living up', 'ideals'] },
    { id: 'drama', label: 'drama or controversy', words: ['controversy', 'fought', 'stolen', 'stole', 'steal', 'withdraws', 'withdrawn', 'accused', 'scandal', 'drama', 'fired', 'resigns', 'quits', 'quit', 'leaves', 'board fight', 'falls for', 'jailbreak', 'jailbreaks', 'leak', 'leaked', 'outage', 'struggling', 'secretly', 'delays', 'missing', 'refuses', 'refused'] },
  ],
  // A question as a headline ("Did AI rediscover …?") is a question, not a result.
  question: { id: 'opinion', label: 'a question, not a result' },
  // "(2021)" in a Hacker News title marks an old item posted again.
  old: { id: 'old', label: 'an older item posted again' },
  result: ['proves', 'proved', 'proven', 'proof of', 'formal proof', 'disproves', 'disproved', 'disproof', 'counterexample', 'conjecture', 'theorem', 'theorems', 'solves', 'solved', 'discovers', 'discovered', 'discovery of', 'designed by ai', 'designs', 'designed', 'new record', 'world record', 'outperforms humans', 'gold medal'],
  topic: ['math', 'mathematics', 'mathematical', 'proof', 'protein', 'proteins', 'enzyme', 'enzymes', 'genome', 'genomes', 'gene', 'genes', 'dna', 'rna', 'crispr', 'molecule', 'molecules', 'molecular', 'drug', 'drugs', 'antibiotic', 'antibiotics', 'materials', 'chemistry', 'physics', 'biology', 'biological', 'neuroscience', 'fusion', 'weather', 'astronomy', 'erdős', 'erdos', 'navier-stokes', 'fourier', 'matrix multiplication', 'algorithm', 'algorithms'],
  // Primary sources: a lab's own pages (its official blog posts count too) and paper sites.
  labHosts: ['openai.com', 'anthropic.com', 'deepmind.google', 'deepmind.com', 'blog.google', 'research.google', 'ai.meta.com', 'x.ai', 'mistral.ai', 'huggingface.co', 'deepseek.com', 'qwenlm.github.io', 'qwen.ai', 'github.com/openai', 'github.com/google-deepmind', 'github.com/anthropics', 'github.com/deepseek-ai', 'github.com/qwenlm', 'github.com/facebookresearch'],
  paperHosts: ['arxiv.org', 'openreview.net', 'nature.com', 'science.org', 'biorxiv.org', 'medrxiv.org', 'pnas.org', 'cell.com', 'aclanthology.org', 'proceedings.mlr.press'],
  paperAttention: 300, // a paper with at least this many Hacker News points counts as a research result
};

const wordRe = (w) => new RegExp(`(^|[^\\p{L}\\p{N}$])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu');
const RE = new Map();
const has = (text, w) => {
  if (!RE.has(w)) RE.set(w, w === '$' ? /\$/ : wordRe(w));
  return RE.get(w).test(text);
};
const firstWord = (text, words) => words.find((w) => has(text, w)) || null;

/** Is a URL on one of the hosts (a host, or a host plus a path start such as github.com/openai)? */
function onHost(url, hosts) {
  let u;
  try { u = new URL(url); } catch { return false; }
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  const path = u.pathname.toLowerCase();
  return hosts.some((h) => {
    const [hh, ...p] = h.split('/');
    const hostOk = host === hh || host.endsWith(`.${hh}`);
    return hostOk && (!p.length || path.startsWith(`/${p.join('/')}`));
  });
}

/**
 * item: { kind: 'model' | 'news', title, url, labPost (bool: an official lab blog post), hnPoints, nowYear }
 * Returns { real, category, rule, primary }. category: 'model', 'research', or an exclusion id.
 */
export function classifyItem(item) {
  const R = REAL_ADVANCE;
  if (item.kind === 'model') return { real: true, category: 'model', rule: "A new AI model in Epoch AI's or METR's records", primary: false };
  const title = String(item.title || '').replace(/\[pdf\]/i, ' ');
  const year = String(item.title || '').match(/\((\d{4})\)\s*$/);
  if (year && Number(year[1]) < (item.nowYear || new Date().getUTCFullYear())) return { real: false, category: R.old.id, rule: `Excluded: ${R.old.label} (${year[1]})`, primary: false };
  for (const group of R.exclude) {
    const p = (group.paths || []).find((x) => String(item.url || '').includes(x));
    if (p) return { real: false, category: group.id, rule: `Excluded: ${group.label} (a link under "${p}")`, primary: false };
  }
  for (const group of R.exclude) {
    const w = firstWord(title, group.words);
    if (w) return { real: false, category: group.id, rule: `Excluded: ${group.label} ("${w}")`, primary: false };
  }
  if (/\?\s*$/.test(title)) return { real: false, category: R.question.id, rule: `Excluded: ${R.question.label}`, primary: false };
  const lab = !!item.labPost || onHost(item.url, R.labHosts);
  const paper = onHost(item.url, R.paperHosts) || /\.pdf($|[?#])/i.test(item.url || '') || /\[pdf\]/i.test(item.title || '');
  const primary = lab || paper;
  const result = firstWord(title, R.result);
  if (result) return { real: true, category: 'research', rule: `Research result: the title states one ("${result}")${primary ? `, from ${lab ? 'a lab' : 'a paper'}` : ''}`, primary };
  const topic = firstWord(title, R.topic);
  if (topic && primary) return { real: true, category: 'research', rule: `Research result: a science or math topic ("${topic}") from ${lab ? 'a lab' : 'a paper'}`, primary };
  if (paper && (item.hnPoints || 0) >= R.paperAttention) return { real: true, category: 'research', rule: `Research result: a paper with ${item.hnPoints} Hacker News points`, primary };
  return { real: false, category: 'other', rule: 'Excluded: not a new model, a record or a research result', primary };
}

/** The research part of the score, within what the records cap leaves. research: { primary } or null. */
export function researchPoints(research, recordsPoints = 0) {
  if (!research) return null;
  const want = IMPACT.research.result + (research.primary ? IMPACT.research.primary : 0);
  const points = Math.min(want, IMPACT.records.cap - recordsPoints);
  if (points <= 0) return null;
  return { label: research.primary ? 'Research result, from a lab or a paper' : 'Research result', points };
}
