// Milestone approval by pull-request description (fix run 1, item C4).
//
// The weekly bot opens a pull request whose description is a task list, one candidate per line:
//     - [ ] {title} — {link}
//       Sentence:
// The owner edits only the description: changes [ ] to [x] for each one to keep, optionally writes a
// sentence after "Sentence:", then merges. On merge, a workflow reads the description and adds the
// ticked candidates to content/milestones.yaml. Anything it cannot read safely is skipped and reported
// in a comment on the pull request; it is never published.
//
// The candidate's date and source come from the candidates file the bot commits on its branch
// (content/milestone-candidates/YYYY-MM-DD.yaml), never from the description.
import YAML from 'yaml';
import { normalizeUrl } from './util.mjs';

export const SEP = ' — '; // em dash between title and link
export const CANDIDATES_DIR = 'content/milestone-candidates';
export const MAX_SENTENCE = 280;

/** A title as the bot shows it: one line, no separator inside it. */
export function lineTitle(t) {
  return String(t).replace(/\s+/g, ' ').replace(/\s+—\s+/g, ' - ').trim();
}

/** Tidy a news title so it can stand as a milestone title or sentence. */
export function cleanTitle(t) {
  let s = lineTitle(t)
    .replace(/^(Show|Ask|Launch|Tell) HN:\s*/i, '')
    .replace(/\s+[|·]\s+[^|·]{2,40}$/, '') // "Title | Site name"
    .replace(/^["'“‘]+|["'”’]+$/g, '')
    .trim();
  s = s.replace(/[\s.:;,–-]+$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The sentence used when the owner ticks a candidate but writes none: its cleaned-up title. */
export function titleAsSentence(t) {
  const s = cleanTitle(t);
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

// Openers that announce rather than say what happened (version 1.1, E7).
const OPENER = /^(introducing|announcing|presenting|unveiling|launching|meet|say hello to|welcome|new:|now available:|today,? we(?:'re| are) (?:introducing|releasing|launching|announcing))\s+/i;

/** A lab's short name for a sentence: "Mistral AI" -> "Mistral", "Google AI blog" -> "Google", "OpenAI" stays. */
export function labShort(lab) {
  return String(lab || '').replace(/\s*\((official )?blog\)$/i, '').replace(/\s+(AI\s+)?blog$/i, '').replace(/^(.+\S)\s+AI$/, '$1').trim();
}

/**
 * The sentence used when the owner ticks a candidate but writes none (version 1.1, E7): an opener such as
 * "Introducing" is dropped and the lab is named, e.g. "Introducing Mistral Crash Dynamics." from
 * Mistral AI -> "Mistral releases Crash Dynamics." A model item without a post -> "{Lab} releases {model}."
 * Anything else falls back to the cleaned-up title.
 */
export function fallbackSentence(c) {
  const lab = labShort(c.lab || (/\(official blog\)$/.test(c.source || '') ? c.source : ''));
  if (c.model && lab && !OPENER.test(cleanTitle(c.title))) return `${lab} releases ${c.model}.`;
  let t = cleanTitle(c.title);
  if (!lab || !OPENER.test(t)) return titleAsSentence(t);
  t = t.replace(OPENER, '').replace(/:\s.*$/, '').replace(/[.!?]+$/, '').trim(); // drop "Our most capable …" subtitles
  const first = lab.split(' ')[0];
  if (t.toLowerCase().startsWith(`${first.toLowerCase()} `) && t.split(' ').length > 2) t = t.slice(first.length + 1);
  if (!t) return titleAsSentence(c.title);
  return `${lab} releases ${t}.`;
}

export function candidatesFileYaml(cands, today) {
  const doc = {
    note: 'Written by the weekly milestone bot. Read by the "Add approved milestones" workflow when this pull request is merged, then removed. Do not edit.',
    created: today,
    candidates: cands.map((c) => ({ n: c.n, title: lineTitle(c.title), url: c.url, date: String(c.date), source: c.source, ...(c.lab ? { lab: c.lab } : {}), ...(c.model ? { model: c.model } : {}), ...(c.score ? { score: c.score } : {}) })),
  };
  return YAML.stringify(doc, { lineWidth: 0 });
}

/** The task list in the pull-request description. Sentence lines can be pre-filled (e.g. by a model). */
export function taskList(cands, sentences = {}) {
  return cands.map((c) => `- [ ] ${lineTitle(c.title)}${SEP}${c.url}\n  Sentence: ${sentences[c.n] || ''}`.trimEnd()).join('\n');
}

const TASK_START = /^\s*[-*+]\s*\[/; // looks like a task-list item
const TASK = /^\s*[-*+] \[([ xX])\] (.+?) — (https:\/\/\S+)\s*$/;
const SENTENCE = /^\s+Sentence:(.*)$/;

/**
 * Read the edited description against the bot's candidates.
 * existing: entries already on the timeline ({ url, title }).
 * Returns { approved: [{ candidate, title, sentence, usedTitle }], skipped: [{ line, reason }], unticked, malformed }
 */
export function parseApproval(body, candidates, existing = []) {
  const lines = String(body || '').replace(/\r\n?/g, '\n').split('\n');
  const items = [];
  const skipped = [];
  let cur = null;
  let malformed = 0;
  for (const raw of lines) {
    if (TASK_START.test(raw)) {
      const m = raw.match(TASK);
      if (!m) {
        malformed++;
        cur = null;
        skipped.push({ line: short(raw), reason: 'this line is not in the form "- [x] title — https://link", so it was not read' });
        continue;
      }
      cur = { ticked: m[1] !== ' ', title: m[2].trim(), url: m[3], sentence: null, extra: [], line: short(raw) };
      items.push(cur);
      continue;
    }
    if (!cur) continue;
    const s = raw.match(SENTENCE);
    if (s && cur.sentence === null && !cur.extra.length) cur.sentence = s[1].trim();
    else if (/^\s*$/.test(raw) || /^#{1,6}\s/.test(raw) || /^\S/.test(raw)) cur = null; // blank line, heading or new paragraph ends the item
    else cur.extra.push(raw.trim());
  }

  // Same link and same title = already on the timeline. (Several releases can share one leaderboard link.)
  const known = new Set(existing.map((e) => `${normalizeUrl(e.url)} ${cleanTitle(e.title).toLowerCase()}`));
  const used = new Set();
  const approved = [];
  let unticked = 0;
  for (const it of items) {
    if (!it.ticked) {
      unticked++;
      if (it.sentence) skipped.push({ line: it.line, reason: 'a sentence was written but the box was not ticked, so it was not added' });
      continue;
    }
    const sameUrl = candidates.filter((c) => normalizeUrl(c.url) === normalizeUrl(it.url));
    const match = sameUrl.find((c) => lineTitle(c.title) === it.title) || (sameUrl.length === 1 ? sameUrl[0] : null);
    const fail = (reason) => { malformed++; skipped.push({ line: it.line, reason }); };
    if (!match) { fail(sameUrl.length ? 'the title was changed and several candidates share this link, so it is unclear which one is meant' : 'the link is not one of this week\'s candidates'); continue; }
    if (used.has(match.n)) { skipped.push({ line: it.line, reason: 'this candidate is ticked twice; it was added once' }); continue; }
    if (it.extra.length) { fail('there is extra text under this candidate that is not on its "Sentence:" line'); continue; }
    const sentence = it.sentence || '';
    if (sentence) {
      if (sentence.length > MAX_SENTENCE) { fail(`the sentence is longer than ${MAX_SENTENCE} characters`); continue; }
      if (/[<>`]|\]\(|\bhttps?:\/\//i.test(sentence)) { fail('the sentence contains a link, code or HTML; please write plain words only'); continue; }
      if (sentence.split(/[.!?](\s|$)/).filter((x) => x && x.trim()).length > 2) { fail('please write one sentence (this one has more)'); continue; }
    }
    if (known.has(`${normalizeUrl(match.url)} ${cleanTitle(it.title).toLowerCase()}`)) {
      skipped.push({ line: it.line, reason: 'this link is already on the timeline' });
      continue;
    }
    used.add(match.n);
    const title = cleanTitle(it.title);
    if (!title) { fail('the title is empty'); continue; }
    approved.push({
      candidate: match,
      title: title.length > 80 ? `${title.slice(0, 77).replace(/\s+\S*$/, '')}…` : title,
      sentence: sentence ? (/[.!?]$/.test(sentence) ? sentence : `${sentence}.`) : fallbackSentence({ ...match, title: it.title }),
      usedTitle: !sentence,
    });
  }
  return { approved, skipped, unticked, malformed, items: items.length };
}

const short = (s) => { const t = String(s).trim(); return t.length > 120 ? `${t.slice(0, 117)}…` : t; };
const yamlStr = (s) => JSON.stringify(String(s)); // JSON strings are valid YAML strings

/** YAML text appended to content/milestones.yaml for the approved candidates. */
export function milestonesAddition(approved, { today, prNumber }) {
  if (!approved.length) return '';
  return approved.map((a) => [
    `  - date: "${a.candidate.date}"`,
    `    title: ${yamlStr(a.title)}`,
    `    text: ${yamlStr(a.sentence)}`,
    `    url: ${a.candidate.url}`,
    `    checked: ${today}`,
    `    addedBy: ${yamlStr(`owner, approved in pull request #${prNumber}${a.usedTitle ? ' (sentence made from the title)' : ''}`)}`,
  ].join('\n')).join('\n') + '\n';
}

/** The comment the workflow posts on the merged pull request. */
export function resultComment(result) {
  const out = [];
  if (result.approved.length) {
    out.push(`Added ${result.approved.length} milestone${result.approved.length === 1 ? '' : 's'} to the timeline (it updates within about an hour):`, '');
    for (const a of result.approved) out.push(`- **${a.title}** (${a.candidate.date}): ${a.sentence}${a.usedTitle ? ' _(no sentence was written, so one was made from the title)_' : ''}`);
  } else {
    out.push(result.skipped.length ? 'Nothing was added.' : 'Nothing was added: no candidate was ticked.');
  }
  if (result.skipped.length) {
    out.push('', `**Skipped, not published (${result.skipped.length}):**`, '');
    for (const s of result.skipped) out.push(`- \`${s.line.replace(/`/g, "'")}\`: ${s.reason}.`);
    out.push('', 'Skipped candidates were not published. To add one later, edit `content/milestones.yaml` on GitHub: copy an existing entry and change it.');
  }
  out.push('', '_Posted by the "Add approved milestones" workflow._');
  return out.join('\n');
}
