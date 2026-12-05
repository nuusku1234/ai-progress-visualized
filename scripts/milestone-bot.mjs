// Weekly milestone bot: proposes new timeline entries in a pull request. It never merges.
// The owner approves by ticking candidates in the pull-request description (see lib/milestone-approval.mjs).
//   node scripts/milestone-bot.mjs [--dry-run] [--fixtures] [--stub-model] [--out <data dir>]
// --dry-run     print the pull request it would open (and save it to tmp/), change nothing
// --fixtures    read candidates from the fixture data (run `npm run data:fixtures` first)
// --stub-model  use a canned model reply instead of calling a model (for tests)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, parseArgs, readYaml, readJsonIfExists, normalizeUrl } from './lib/util.mjs';
import { CANDIDATES_DIR, candidatesFileYaml, taskList, lineTitle } from './lib/milestone-approval.mjs';
import { IMPACT } from '../site/js/impact.js';
// (version 1.1) Candidates now come from data/impact.json; feed.json and lab_releases.json are no longer read here.

const DAY = 86400000;

/**
 * Version 1.1 (E7): candidates come from the automatic impact scores (data/impact.json).
 * A candidate qualifies when its score is at least 5 while provisional (dated in the last week), or at
 * least 4 once final (made final in the last week, i.e. 90 days after the item's date). So an item can be
 * proposed at most twice: when new, and again when final. At most cfg.maxCandidates, highest first.
 */
export function qualifies(item, cfg) {
  return item.final ? item.score >= cfg.minFinalScore : item.score >= cfg.minProvisionalScore;
}

/**
 * A final item counts only when it was made final at the usual time, about 90 days after its date. Items
 * that were already old when first scored (the one-time backfill, or a model Epoch lists months late) are
 * final at once and are not proposed, so the first run after the backfill does not propose a whole year.
 */
export function finalOnTime(item) {
  if (!item.finalizedAt) return false;
  return (Date.parse(item.finalizedAt) - Date.parse(item.date)) / DAY <= IMPACT.provisionalDays + FINAL_SLACK_DAYS;
}
const FINAL_SLACK_DAYS = 14;

export function gatherCandidates({ impact, existing, cfg, now }) {
  const cutoff = new Date(now.getTime() - cfg.lookbackDays * DAY).toISOString().slice(0, 10);
  const known = new Set(existing.map((m) => normalizeUrl(m.url) + ' ' + String(m.title).toLowerCase()));
  const knownUrls = new Set(existing.map((m) => normalizeUrl(m.url)));
  const out = [];
  for (const it of impact?.data?.items || []) {
    if (!qualifies(it, cfg)) continue;
    const fresh = it.final ? (it.finalizedAt || '') >= cutoff && finalOnTime(it) : it.date >= cutoff;
    if (!fresh) continue;
    // Items without their own page link to Epoch's model list, so those are matched by title too.
    if (/epoch\.ai\//.test(it.url) ? known.has(normalizeUrl(it.url) + ' ' + it.title.toLowerCase()) : knownUrls.has(normalizeUrl(it.url))) continue;
    out.push({
      kind: 'impact',
      title: it.title,
      url: it.url,
      date: it.date,
      source: it.org ? `${it.org}, impact score` : 'impact score',
      lab: it.org || '',
      model: it.model || '',
      score: it.score,
      final: it.final,
      why: `Impact score ${it.score} of 7 (${it.final ? 'final' : 'provisional'}): ${it.parts.map((p) => `${p.label} (+${p.points})`).join('; ') || 'no signals beyond the base'}.`,
      rank: it.score * 100 + (it.raw || 0),
    });
  }
  return out.sort((a, b) => b.rank - a.rank).slice(0, cfg.maxCandidates).map((c, i) => ({ ...c, n: i + 1 }));
}

/**
 * Version 1.2 (F7): one-time catch-up. The timeline stopped in July 2025, so the owner can start a single
 * pull request with the strongest items since then: impact score at least cfg.catchup.minScore, plus up to
 * cfg.catchup.researchSlots research results scoring at least cfg.catchup.researchMinScore, at most
 * cfg.catchup.max in all, highest first. Items already on the timeline are skipped. The impact data covers
 * the last 12 months only, so nothing older than that can be proposed.
 */
export function gatherCatchup({ impact, existing, cfg }) {
  const c = cfg.catchup;
  const knownUrls = new Set(existing.map((m) => normalizeUrl(m.url)));
  const known = new Set(existing.map((m) => normalizeUrl(m.url) + ' ' + String(m.title).toLowerCase()));
  const fresh = (it) => it.date >= c.since && !(/epoch\.ai\//.test(it.url) ? known.has(normalizeUrl(it.url) + ' ' + it.title.toLowerCase()) : knownUrls.has(normalizeUrl(it.url)));
  const rank = (a, b) => b.score - a.score || b.raw - a.raw || (a.date < b.date ? 1 : -1);
  const items = (impact?.data?.items || []).filter(fresh);
  const research = items.filter((it) => it.category === 'research' && it.score >= c.researchMinScore).sort(rank).slice(0, c.researchSlots);
  const top = items.filter((it) => it.score >= c.minScore && !research.includes(it)).sort(rank).slice(0, c.max - research.length);
  return [...top, ...research].sort(rank).map((it, i) => ({
    kind: 'impact',
    title: it.title,
    url: it.url,
    date: it.date,
    source: it.org ? `${it.org}, impact score` : 'impact score',
    lab: it.org || '',
    model: it.model || '',
    score: it.score,
    final: it.final,
    why: `Impact score ${it.score} of 7 (${it.final ? 'final' : 'may still change'}; ${it.category === 'research' ? 'research result' : 'new model'}): ${it.parts.map((p) => `${p.label} (+${p.points})`).join('; ') || 'no signals beyond the base'}.`,
    n: i + 1,
  }));
}

export function buildPrompt(cands, maxPicks) {
  const list = cands.map((c) => `${c.n}. [${c.date}] ${c.title} (source: ${c.source})`).join('\n');
  return [
    { role: 'system', content: 'You help curate a timeline of genuine AI milestones. Be strict: most weekly news is not a milestone. Use only the titles given; do not invent facts.' },
    { role: 'user', content: `Pick at most ${maxPicks} items below that are genuine AI milestones (a real first, record, or major release). For each, write one plain sentence a non-expert understands, using only what the title says, and a short reason. Answer only with JSON: {"picks":[{"n":<number>,"title":"<3-6 words>","sentence":"<one sentence>","why":"<short reason>"}]}. If none qualify, answer {"picks":[]}.\n\n${list}` },
  ];
}

export function parseModelReply(text, cands, maxPicks) {
  const json = JSON.parse(String(text).replace(/^```(json)?|```$/gm, '').trim());
  if (!json || !Array.isArray(json.picks)) throw new Error('model reply has no picks list');
  const byN = new Map(cands.map((c) => [c.n, c]));
  const picks = [];
  for (const p of json.picks.slice(0, maxPicks)) {
    const c = byN.get(Number(p.n));
    if (!c || typeof p.sentence !== 'string' || !p.sentence.trim()) continue;
    picks.push({ ...c, pickTitle: String(p.title || c.title).slice(0, 60).trim(), sentence: p.sentence.replace(/\s+/g, ' ').trim().slice(0, 220), modelWhy: String(p.why || '').slice(0, 200) });
  }
  return picks;
}

async function callModel(cfg, messages, token) {
  const r = await fetch(cfg.model.endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ model: cfg.model.name, messages, temperature: 0, max_tokens: 900 }),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw new Error(`model call failed with HTTP ${r.status}`);
  const j = await r.json();
  const text = j?.choices?.[0]?.message?.content;
  if (!text) throw new Error('model reply was empty');
  return text;
}

const STUB_REPLY = (cands) => JSON.stringify({ picks: cands.slice(0, 2).map((c) => ({ n: c.n, title: 'Stub pick', sentence: `Stubbed summary for test purposes of: ${c.title}.`, why: 'Stubbed model reply used in a dry run.' })) });

/**
 * The pull-request description: a task list the owner edits (fix run 1, C4).
 * With model picks, their sentences are pre-filled on the "Sentence:" lines (still unticked: the owner decides).
 */
export function prBody({ cands, picks, usedModel, modelError, today, siteTitle = '', catchup = null }) {
  const sentences = Object.fromEntries((usedModel ? picks : []).map((p) => [p.n, p.sentence]));
  const lines = [
    catchup
      ? `One-time catch-up of milestone candidates${siteTitle ? ` for ${siteTitle}` : ''}, ${today}: the strongest new models and research results since ${catchup.since} (impact score at least ${catchup.minScore}, plus up to ${catchup.researchSlots} research results scoring at least ${catchup.researchMinScore}), highest first. The impact data reaches back 12 months, so earlier items are not listed.`
      : `Weekly milestone candidates${siteTitle ? ` for ${siteTitle}` : ''}, ${today}. Each was picked by its automatic impact score (at least 5 of 7 while provisional, at least 4 once final), highest first.`,
    '',
    '**To approve (phone or computer):** edit this description. For each candidate worth keeping, open its link to check it, change `[ ]` to `[x]`, and if you like write one plain sentence after `Sentence:`. Save, then merge. A ticked candidate without a sentence gets one made from its title (for example "Mistral releases Crash Dynamics."). If nothing is ticked, nothing is added. If none is worth keeping, close this pull request instead.',
    '',
    usedModel
      ? `_An AI model suggested sentences for ${picks.length} candidates, from the title only. Check them before ticking._`
      : `_No AI suggestions this week: ${modelError}._`,
    '',
    '### Candidates',
    '',
    taskList(cands, sentences),
    '',
    '### Why each is a candidate',
    '',
    ...cands.map((c) => `${c.n}. **Score ${c.score ?? '–'}** ${lineTitle(c.title)}: ${c.date}. ${c.why}`),
    '',
    '_Opened by the weekly milestone bot. It never merges; the owner decides. When you merge, only the ticked lines under "Candidates" are read._',
  ];
  return lines.join('\n');
}

function git(...a) {
  return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
}

async function main() {
  const args = parseArgs();
  const cfg = readYaml('config/milestone-bot.yaml');
  const impact = readJsonIfExists(path.join(args.out, 'impact.json'));
  if (!impact?.data) throw new Error(`No impact scores in ${args.out}`);
  const existing = readYaml('content/milestones.yaml').milestones;
  const siteTitle = readYaml('config/site.yaml').title;
  // With fixtures, "this week" is the week before the newest scored item.
  const now = args.fixtures ? new Date(`${impact.data.items.reduce((m, i) => (i.date > m ? i.date : m), '')}T23:59:59Z`) : new Date();
  const today = new Date().toISOString().slice(0, 10);
  // Catch-up mode: `--catchup`, or CATCHUP=true from the workflow's "Run workflow" checkbox.
  const catchup = args.catchup || process.env.CATCHUP === 'true' ? cfg.catchup : null;
  const cands = catchup ? gatherCatchup({ impact, existing, cfg }) : gatherCandidates({ impact, existing, cfg, now });
  console.log(catchup
    ? `Catch-up: found ${cands.length} candidates since ${catchup.since}.`
    : `Found ${cands.length} candidates (impact score at least ${cfg.minProvisionalScore} provisional or ${cfg.minFinalScore} final).`);
  if (!cands.length) return console.log(catchup ? 'No candidate qualifies: no pull request opened.' : 'No candidate qualifies this week: no pull request opened.');

  let picks = [];
  let usedModel = false;
  let modelError = '';
  try {
    if (args.stubModel) {
      picks = parseModelReply(STUB_REPLY(cands), cands, cfg.maxPicks);
    } else {
      if (!cfg.model.enabled) throw new Error('the AI step is switched off because GitHub retired GitHub Models on July 30, 2026');
      if (!process.env.GITHUB_TOKEN) throw new Error('no GITHUB_TOKEN available for the model call');
      picks = parseModelReply(await callModel(cfg, buildPrompt(cands, cfg.maxPicks), process.env.GITHUB_TOKEN), cands, cfg.maxPicks);
    }
    usedModel = true;
  } catch (e) {
    modelError = e.message;
    console.log(`AI step not used: ${modelError}`);
  }
  if (usedModel && !picks.length) {
    usedModel = false;
    modelError = 'the model picked no milestones';
  }

  const stamp = catchup ? `catchup-${today}` : today;
  const title = catchup ? `Catch-up milestone candidates since ${catchup.since}` : `Milestone candidates for the week of ${today}`;
  const body = prBody({ cands, picks, usedModel, modelError, today, siteTitle, catchup });
  const candFile = `${CANDIDATES_DIR}/${stamp}.yaml`;
  const candYaml = candidatesFileYaml(cands, today);

  if (args.dryRun) {
    const preview = `# Pull request preview (dry run)\n\n**Title:** ${title}\n\n**Branch:** milestone-bot/${stamp}\n\n## Description\n\n${body}\n\n## New file ${candFile}\n\n\`\`\`yaml\n${candYaml}\`\`\`\n`;
    fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
    const file = path.join(ROOT, 'tmp', `milestone-pr-preview${catchup ? '-catchup' : ''}${args.stubModel ? '-stub' : ''}.md`);
    fs.writeFileSync(file, preview);
    console.log(preview);
    console.log(`Saved to ${path.relative(ROOT, file)}. Nothing was changed.`);
    return;
  }

  // Real run (in GitHub Actions): branch, commit, push, open the pull request with the gh tool.
  const branch = `milestone-bot/${stamp}`;
  git('checkout', '-b', branch);
  // The pull request adds only the candidates file. Milestones are added after the merge, from the
  // ticked lines in the description (scripts/milestone-merge.mjs, workflow milestone-approval.yml).
  fs.mkdirSync(path.join(ROOT, CANDIDATES_DIR), { recursive: true });
  fs.writeFileSync(path.join(ROOT, candFile), candYaml);
  git('add', candFile);
  git('-c', 'user.name=milestone-bot', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-m', title);
  git('push', 'origin', branch);
  const bodyFile = path.join(ROOT, 'tmp', 'pr-body.md');
  fs.mkdirSync(path.dirname(bodyFile), { recursive: true });
  fs.writeFileSync(bodyFile, body);
  execFileSync('gh', ['pr', 'create', '--title', title, '--body-file', bodyFile, '--head', branch, '--base', 'main'], { cwd: ROOT, stdio: 'inherit' });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, 'scripts', 'milestone-bot.mjs')) {
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
