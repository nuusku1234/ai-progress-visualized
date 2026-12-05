// npm run publish: send the owner's local work to GitHub safely (version 1.2, F10).
// Works in Windows PowerShell, macOS and Linux; it only calls git and node.
//
// Steps:
//   1. Check: on branch main, no unsaved (uncommitted) changes to tracked files, no merge already in progress.
//   2. git fetch origin, then merge origin/main into main (the GitHub bot commits new data there every hour).
//   3. If files conflict and ALL of them are under data/: take GitHub's version of those files, rerun the
//      derive step (which rebuilds the files made from other data files), commit the merge.
//      If any other file conflicts: undo the merge (git merge --abort), print plain instructions, stop.
//   4. npm test and the site build must pass. If not: stop, nothing is sent.
//   5. git push origin main.
//
// Options (for testing): --no-push  do everything except the push, and say what would be pushed.
//                        --remote <name>  default origin.   --branch <name>  default main.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf(name); return i > -1 ? argv[i + 1] : def; };
const NO_PUSH = argv.includes('--no-push') || process.env.PUBLISH_NO_PUSH === '1';
const REMOTE = opt('--remote', 'origin');
const BRANCH = opt('--branch', 'main');

const say = (s = '') => console.log(s);
const step = (s) => say(`\n== ${s}`);

function run(cmd, args, { quiet = false, allowFail = false } = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', stdio: quiet ? 'pipe' : ['ignore', 'inherit', 'inherit'] });
  if (r.error) throw r.error;
  if (r.status !== 0 && !allowFail) {
    if (quiet) process.stderr.write(r.stderr || '');
    throw new Stop(`This command failed: ${cmd} ${args.join(' ')}`);
  }
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}
const git = (...args) => run('git', args, { quiet: true });
const gitTry = (...args) => run('git', args, { quiet: true, allowFail: true });
const node = (...args) => run(process.execPath, args);

class Stop extends Error {}
const HELP = 'Nothing was sent to GitHub. Copy everything above this line and ask Claude (or another helper) for help.';

function stop(lines) {
  say('');
  for (const l of [].concat(lines)) say(l);
  say('');
  say(HELP);
  process.exit(1);
}

try {
  step('1/5 Checking this folder');
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD').out;
  if (branch !== BRANCH) stop(`You are on branch "${branch}", not "${BRANCH}". Switch with: git switch ${BRANCH}`);
  if (gitTry('rev-parse', '-q', '--verify', 'MERGE_HEAD').ok) stop('A merge is already half done in this folder. Finish it or undo it first (git merge --abort).');
  const dirty = git('status', '--porcelain', '--untracked-files=no').out;
  if (dirty) stop(['These files have changes that are not committed yet:', dirty, 'Commit them first (or ask Claude to), then run npm run publish again.']);
  say(`On ${BRANCH}, everything committed.`);

  step(`2/5 Getting GitHub's latest version (${REMOTE}/${BRANCH})`);
  git('fetch', REMOTE);
  const upstream = `${REMOTE}/${BRANCH}`;
  const behind = Number(git('rev-list', '--count', `HEAD..${upstream}`).out);
  say(behind ? `GitHub has ${behind} commit(s) you do not have yet (usually the bot's data updates). Combining them now.` : 'You already have everything from GitHub.');
  if (behind) {
    const merge = gitTry('merge', '--no-edit', upstream);
    if (merge.ok) {
      say('Combined without conflicts.');
    } else {
      const conflicts = git('diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean);
      if (!conflicts.length) {
        gitTry('merge', '--abort');
        stop(['Git could not combine the two versions:', merge.err || merge.out]);
      }
      const other = conflicts.filter((f) => !f.startsWith('data/'));
      if (other.length) {
        gitTry('merge', '--abort');
        stop([
          'Your changes and GitHub\'s changes both edit the same lines in these files:',
          ...other.map((f) => `  ${f}`),
          'Those are not data files, so a person has to decide which lines to keep.',
          'The merge was undone; your folder is exactly as it was before you ran this.',
        ]);
      }
      say(`Only data files conflict (${conflicts.length}). Taking GitHub's version of them, as the bot's data is newer:`);
      for (const f of conflicts) {
        say(`  ${f}`);
        // Stage 3 is "theirs" (GitHub's side). If GitHub deleted the file, delete it here too.
        const theirs = gitTry('ls-files', '-u', '--', f).out.split('\n').some((l) => /\s3\t/.test(l));
        if (theirs) { git('checkout', '--theirs', '--', f); git('add', '--', f); } else git('rm', '-q', '--', f);
      }
      say('Rebuilding the files made from other data files (derive step):');
      node('scripts/derive.mjs');
      git('add', '--', 'data');
      if (git('diff', '--name-only', '--diff-filter=U').out) stop('Some files still conflict after taking GitHub\'s data. The merge is left half done; ask for help.');
      git('commit', '--no-edit', '-q');
      say('Committed the combined version.');
    }
  }

  step('3/5 Running the tests');
  node('--test', 'tests/*.test.mjs');

  step('4/5 Building the site');
  node('scripts/build.mjs');

  const ahead = Number(git('rev-list', '--count', `${upstream}..HEAD`).out);
  step(`5/5 Sending to GitHub (${REMOTE} ${BRANCH})`);
  if (!ahead) {
    say('Nothing to send: GitHub already has all of your commits.');
    process.exit(0);
  }
  say(`${ahead} commit(s) to send:`);
  say(git('log', '--oneline', `${upstream}..HEAD`).out);
  if (NO_PUSH) {
    say(`\n--no-push: stopping here. A real run would now do: git push ${REMOTE} ${BRANCH}`);
    process.exit(0);
  }
  const push = gitTry('push', REMOTE, BRANCH);
  if (!push.ok) {
    stop([
      'GitHub refused the push:', push.err || push.out,
      'Usually this means the bot added data in the last few seconds. Run npm run publish again.',
    ]);
  }
  say(push.err || push.out);
  say('\nDone. GitHub now has your changes; the site rebuilds in a few minutes (see the Actions tab).');
} catch (e) {
  if (e instanceof Stop) stop(e.message);
  stop([`Unexpected error: ${e.message}`]);
}
