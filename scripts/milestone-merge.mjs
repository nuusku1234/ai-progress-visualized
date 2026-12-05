// Runs when a milestone-bot pull request is merged: reads the ticked candidates from the pull-request
// description and adds them to content/milestones.yaml in a new commit, then comments on the pull request.
//
//   In GitHub Actions:  node scripts/milestone-merge.mjs          (reads the event file GitHub provides)
//   Dry run (offline):  node scripts/milestone-merge.mjs --dry-run --body <description.md> --candidates <file.yaml> [--pr 12] [--today 2026-12-07]
//                       Prints the comment and the change to content/milestones.yaml. Changes nothing.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import YAML from 'yaml';
import { ROOT } from './lib/util.mjs';
import { CANDIDATES_DIR, parseApproval, milestonesAddition, resultComment } from './lib/milestone-approval.mjs';
import { validateEntries } from './derive.mjs';

const MILESTONES = path.join(ROOT, 'content', 'milestones.yaml');
const BOT = ['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com'];

function argv() {
  const a = { dryRun: false };
  const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    if (v[i] === '--dry-run') a.dryRun = true;
    else if (v[i] === '--body') a.body = v[++i];
    else if (v[i] === '--candidates') a.candidates = v[++i];
    else if (v[i] === '--pr') a.pr = Number(v[++i]);
    else if (v[i] === '--today') a.today = v[++i];
  }
  return a;
}

/** Everything except git and GitHub: returns the new milestones file text, the comment and the result. */
export function plan({ body, candidatesYaml, milestonesText, prNumber, today }) {
  const raw = YAML.parse(candidatesYaml)?.candidates;
  if (!Array.isArray(raw) || !raw.length) throw new Error('the candidates file has no candidates');
  const cands = raw.map((c) => ({ ...c, date: String(c.date) }));
  const existing = YAML.parse(milestonesText).milestones;
  const result = parseApproval(body, cands, existing);
  const addition = milestonesAddition(result.approved, { today, prNumber });
  const newText = addition ? milestonesText + (milestonesText.endsWith('\n') ? '' : '\n') + addition : milestonesText;
  // Never write a file the site cannot read: parse and check the whole list again.
  validateEntries(YAML.parse(newText).milestones, ['date', 'title', 'text', 'url'], 'milestone');
  return { result, addition, newText, comment: resultComment(result) };
}

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();

function main() {
  const args = argv();
  const today = args.today || new Date().toISOString().slice(0, 10);
  if (args.dryRun) {
    if (!args.body || !args.candidates) throw new Error('dry run needs --body <file> and --candidates <file>');
    const p = plan({ body: fs.readFileSync(args.body, 'utf8'), candidatesYaml: fs.readFileSync(args.candidates, 'utf8'), milestonesText: fs.readFileSync(MILESTONES, 'utf8'), prNumber: args.pr || 0, today });
    console.log(`## Comment on the pull request\n\n${p.comment}\n\n## Change to content/milestones.yaml\n`);
    console.log(p.addition ? `Appended:\n\n\`\`\`yaml\n${p.addition}\`\`\`` : 'No change.');
    console.log('\n(Dry run: nothing was changed.)');
    return;
  }

  // In GitHub Actions. The workflow only runs this for merged pull requests from milestone-bot/ branches.
  const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const pr = event.pull_request;
  if (!pr?.merged) throw new Error('this pull request was not merged');
  const m = String(pr.head?.ref || '').match(/^milestone-bot\/((?:catchup-)?\d{4}-\d{2}-\d{2})$/);
  if (!m) throw new Error(`not a milestone-bot branch: ${pr.head?.ref}`);
  const candFile = path.join(ROOT, CANDIDATES_DIR, `${m[1]}.yaml`);
  const comment = (text) => {
    const f = path.join(ROOT, 'tmp', 'milestone-comment.md');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
    execFileSync('gh', ['pr', 'comment', String(pr.number), '--body-file', f], { cwd: ROOT, stdio: 'inherit' });
  };
  if (!fs.existsSync(candFile)) {
    comment(`Nothing was added: the candidates file \`${CANDIDATES_DIR}/${m[1]}.yaml\` was not found on main after the merge.\n\n_Posted by the "Add approved milestones" workflow._`);
    throw new Error(`missing ${candFile}`);
  }
  let p;
  try {
    p = plan({ body: pr.body || '', candidatesYaml: fs.readFileSync(candFile, 'utf8'), milestonesText: fs.readFileSync(MILESTONES, 'utf8'), prNumber: pr.number, today });
  } catch (e) {
    comment(`Nothing was added: ${e.message}.\n\n_Posted by the "Add approved milestones" workflow._`);
    throw e;
  }
  if (p.addition) fs.writeFileSync(MILESTONES, p.newText);
  fs.rmSync(candFile);
  git('add', '-A', '--', 'content/');
  const n = p.result.approved.length;
  git(...BOT, 'commit', '-q', '-m', n ? `Add ${n} milestone${n === 1 ? '' : 's'} approved in #${pr.number}` : `Milestone pull request #${pr.number}: nothing ticked`);
  let pushed = false;
  for (let attempt = 1; attempt <= 3 && !pushed; attempt++) {
    try {
      git('push', '-q', 'origin', 'HEAD:main');
      pushed = true;
    } catch {
      console.log(`Push rejected (attempt ${attempt}); merging the newer main and retrying.`);
      git(...BOT, 'pull', '-q', '--no-rebase', '--no-edit', 'origin', 'main');
    }
  }
  if (!pushed) {
    comment(`The approved milestones could not be saved (push failed three times). Nothing was published. Open the Actions tab, open the failed "Add approved milestones" run and choose "Re-run jobs".\n\n_Posted by the "Add approved milestones" workflow._`);
    throw new Error('could not push');
  }
  comment(p.comment);
  console.log(p.comment);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(ROOT, 'scripts', 'milestone-merge.mjs')) {
  try {
    main();
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
