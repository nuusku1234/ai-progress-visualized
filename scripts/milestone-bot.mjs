// Weekly milestone bot: proposes new timeline entries in a pull request. It never merges.
//   node scripts/milestone-bot.mjs [--dry-run] [--fixtures] [--stub-model] [--out <data dir>]
// --dry-run     print the pull request it would open (and save it to tmp/), change nothing
// --fixtures    read candidates from the fixture data (run `npm run data:fixtures` first)
// --stub-model  use a canned model reply instead of calling a model (for tests)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, parseArgs, readYaml, readJsonIfExists, normalizeUrl } from './lib/util.mjs';

const DAY = 86400000;
const MILESTONES = path.join(ROOT, 'content', 'milestones.yaml');

export function gatherCandidates({ feed, labReleases, existing, cfg, now }) {
  const cutoff = now.getTime() - cfg.lookbackDays * DAY;
  const known = new Set(existing.map((m) => normalizeUrl(m.url)));
  const signal = new RegExp(`\\b(${cfg.signalWords.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
  const out = [];
  for (const lab of labReleases?.data?.labs || []) {
    const m = lab.latestModel;
    if (!m || Date.parse(m.date) < cutoff) continue;
    out.push({ kind: 'release', title: `${lab.lab} releases ${m.model}`, url: m.datedByUrl, date: m.date, source: m.datedBy,
      why: `New model from ${lab.lab}, dated ${m.date} by ${m.datedBy}.`, score: 1000 });
  }
  for (const it of feed?.data?.items || []) {
    if (Date.parse(it.publishedAt) < cutoff || known.has(normalizeUrl(it.url))) continue;
    if (it.kind === 'lab') {
      const hit = it.title.match(signal);
      out.push({ kind: 'lab-post', title: it.title, url: it.url, date: it.publishedAt.slice(0, 10), source: `${it.source} (official blog)`,
        why: hit ? `Official ${it.source} post with the signal word "${hit[0]}".` : `Official ${it.source} post.`, score: hit ? 950 : 200 });
    } else {
      out.push({ kind: 'hn', title: it.title, url: it.url, date: it.publishedAt.slice(0, 10), source: `Hacker News (${it.points} points)`,
        why: `Popular on Hacker News: ${it.points} points, ${it.comments} comments.`, score: Math.min(900, it.points) });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, cfg.maxCandidates).map((c, i) => ({ ...c, n: i + 1 }));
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

const yamlStr = (s) => JSON.stringify(String(s)); // JSON strings are valid YAML strings

export function yamlAddition(picks, cands, today, usedModel) {
  if (usedModel && picks.length) {
    return picks.map((p) => [
      `  - date: "${p.date}"`,
      `    title: ${yamlStr(p.pickTitle)}`,
      `    text: ${yamlStr(p.sentence)}`,
      `    url: ${p.url}`,
      `    checked: ${today}`,
      '    addedBy: milestone-bot (check the sentence and source before merging)',
    ].join('\n')).join('\n') + '\n';
  }
  // No AI summaries: list candidates as commented-out entries for the owner to edit or delete.
  return [
    `  # --- Milestone bot, ${today}: candidates without summaries (AI step unavailable). ---`,
    '  # To add one: remove the "# " in front of its lines and write the text in plain words.',
    ...cands.map((c) => [`  # - date: "${c.date}"`, `  #   title: ${yamlStr(c.title)}`, '  #   text: "WRITE ONE PLAIN SENTENCE"', `  #   url: ${c.url}`, `  #   checked: ${today}`].join('\n')),
  ].join('\n') + '\n';
}

export function prBody({ cands, picks, usedModel, modelError, today }) {
  const lines = [`Weekly milestone candidates, ${today}.`, ''];
  if (usedModel) lines.push(`An AI model picked ${picks.length} of ${cands.length} candidates and wrote one sentence each, from the title only. Please check each sentence and its source before merging.`, '');
  else lines.push(`No AI summaries this week: ${modelError}. The candidates are added to \`content/milestones.yaml\` as commented-out entries. To keep one, edit the file in this pull request: remove the \`# \` in front of its lines and write one plain sentence. Delete the rest, or close this pull request if none qualify.`, '');
  lines.push('**Merging adds the entries to the site timeline. Closing does nothing.**', '');
  if (usedModel && picks.length) {
    lines.push('### Picked', '');
    for (const p of picks) lines.push(`- **${p.pickTitle}** (${p.date}): ${p.sentence}  `, `  Source: [${p.title}](${p.url})  `, `  Why: ${p.modelWhy || p.why}`);
    lines.push('');
  }
  lines.push('### All candidates', '');
  for (const c of cands) lines.push(`${c.n}. [${c.title}](${c.url}), ${c.date}, ${c.source}. Why it is a candidate: ${c.why}`);
  lines.push('', '_Opened by the weekly milestone bot. It never merges; the owner decides._');
  return lines.join('\n');
}

function git(...a) {
  return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
}

async function main() {
  const args = parseArgs();
  const cfg = readYaml('config/milestone-bot.yaml');
  const feed = readJsonIfExists(path.join(args.out, 'feed.json'));
  const labReleases = readJsonIfExists(path.join(args.out, 'lab_releases.json'));
  if (!feed && !labReleases) throw new Error(`No feed or lab release data in ${args.out}`);
  const existing = readYaml('content/milestones.yaml').milestones;
  // With fixtures, "this week" is the week before the newest fixture item.
  const now = args.fixtures ? new Date(feed.data.items[0].publishedAt) : new Date();
  const today = new Date().toISOString().slice(0, 10);
  const cands = gatherCandidates({ feed, labReleases, existing, cfg, now });
  console.log(`Found ${cands.length} candidates.`);
  if (!cands.length) return console.log('Nothing to propose this week.');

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

  const title = `Milestone candidates for the week of ${today}`;
  const body = prBody({ cands, picks, usedModel, modelError, today });
  const addition = yamlAddition(picks, cands, today, usedModel);

  if (args.dryRun) {
    const preview = `# Pull request preview (dry run)\n\n**Title:** ${title}\n\n**Branch:** milestone-bot/${today}\n\n## Description\n\n${body}\n\n## Change to content/milestones.yaml (appended)\n\n\`\`\`yaml\n${addition}\`\`\`\n`;
    fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
    const file = path.join(ROOT, 'tmp', `milestone-pr-preview${args.stubModel ? '-stub' : ''}.md`);
    fs.writeFileSync(file, preview);
    console.log(preview);
    console.log(`Saved to ${path.relative(ROOT, file)}. Nothing was changed.`);
    return;
  }

  // Real run (in GitHub Actions): branch, commit, push, open the pull request with the gh tool.
  const branch = `milestone-bot/${today}`;
  git('checkout', '-b', branch);
  fs.appendFileSync(MILESTONES, (fs.readFileSync(MILESTONES, 'utf8').endsWith('\n') ? '' : '\n') + addition);
  git('add', 'content/milestones.yaml');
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
