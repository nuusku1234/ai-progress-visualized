Task: AI Progress, Visualized, version 1.4 — "clear categories, live again"
The project is a free, static, one-page AI progress dashboard, live at https://aiprogressvisualized.com/ (GitHub Pages, updated by GitHub Actions). Read `AGENTS.md`, `CONTINUATION_BRIEF.md`, `DECISIONS.md` and `reports/v1.3/report.md` first. The owner is not a programmer and reads only the report.
Purpose (unchanged): make an ordinary person feel how fast AI is moving, with true numbers shown dramatically. Visual presentation is the top priority; the charts are the site's strength. Few words, details under "How we know".
Why this version: feedback from the owner and a tech-savvy friend: (1) the live, ticking numbers removed in v1.3 were missed, they made the page feel alive; (2) news should be filterable by time; (3) even a tech-savvy visitor found the amount of data confusing and wants it grouped into clear categories a layman understands. [DECIDED] The page stays one long scroll (no tabs), but the borders between categories must be big and unmistakable.
Work autonomously. If an item breaks a rule below, stop that item, record why, and continue. Never work around a rule.
Setup

* Read `AGENTS.md` first. Record the branch and head commit.
* Run `git fetch origin` and `git pull --ff-only origin main`. If it cannot fast-forward, stop the whole run and report why (change nothing).
* Save this prompt as `docs/prompts/V1_4_PROMPT.md`.
* Report: `reports/v1.4/report.md`, "For the owner" first; screenshots in `reports/v1.4/`.

Standing rules (as before; never weaken them)

* Commits local, as `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`. Do not push.
* Forbidden: `--force`, reset, clean, rebase, stash, gc; anything outside this folder; creating, logging into or changing any account; purchases or paid plans; printing, logging, copying or committing secrets.
* Data honesty, sources, copyright, privacy and writing rules as in `AGENTS.md` (titles ≤ 8 words, one visible sentence ≤ 20 words per card, no jargon in visible text, details in "How we know"). Every number computed from data.
* No real-money prediction markets, no Metaculus data, no AI API for scoring.
* No new runtime dependencies unless unavoidable. Still €0 a month, static, page weight under ~1.5 MB.
* Don't hand-edit `data/`; regenerate with the scripts. Keep the SEO work from v1.3 (title, description, FAQ, structured data, numbers in static HTML, base URL) intact and updated.
* In every instruction to the owner write `npm.cmd`, never `npm`.

Items, in priority order
G1. Five clear categories, one long scroll. Regroup the whole page into five categories, in this order. Each starts with a big, unmistakable category divider: a full-width band with generous space above and below, a large number and title (e.g. "02 · Latest advances"), a simple outline icon, one plain sentence saying what this category shows, and its own accent color used consistently inside it (keep the dark cyan look as the base; accents must stay readable, contrast ≥ 4.5:1). A visitor scrolling fast must always know which category they are in.

1. The big picture: Then and now (the three before → after cards), the live strip (G2), the doubling countdown with the doubling squares.
2. Latest advances: Latest AI news with time filters (G3), the impact timeline, turning points (milestones), newest model from each lab, new AI research papers.
3. What AI can do: how long AI can work alone (chart + staircase), the hardest tests, the overall ability score, which AI people prefer (Arena).
4. Computing power and chips: training computing, AI chips sold by maker, the largest AI data centers.
5. What happens next: the "if this pace continues" years, what the experts expect, famous predictions. Remove the collapsed "More data" box: everything in it moves to its category. Charts lead each card and stay large; text stays short. Add a sticky category bar at the top (five short labels, e.g. "Big picture · Advances · Abilities · Computing · Next") that jumps to each category and highlights the one in view; on phones a compact horizontally scrolling bar. Keep the header's news link working. Keep the SEO section titles meaningful (they may change; update the static HTML, FAQ and structured data so they still match). Test: screenshots of every category divider and of the sticky bar at 390 and 1440 px; page order in the report.

G2. Live strip, back. In "The big picture", a row of 4 numbers that visibly tick in real time, with plain labels (6–10 words each) and "How we know" for each:

* AI chips installed since you opened this page (at last year's pace, from Epoch's chip sales).
* New AI research papers so far today (at last week's pace; never a weekend zero).
* AI's work length doubles again in … (the countdown; it may stay the centerpiece below the strip instead, if that reads better; say which).
* The singularity meter (just for fun). Use what v1.2 built; respect `prefers-reduced-motion` (update once a second). It must fit at 375 px without clipping. Test: screenshots a few seconds apart at 390 and 1440 px showing movement.

G3. News by time period. Above "Latest AI news", filter buttons: Last hour · Today · 7 days · 30 days · 3 months · Year (default: Today). Use the existing news and impact history (the site already keeps about a year). Short periods (hour, today, 7 days) sort newest first with real advances marked; long periods (30 days and up) sort by impact, then date, so they show the biggest events, not noise. Same exclusion rules as v1.3 (no business, drama, opinion, marketing in the default view; "Show all news" still shows everything). An empty period says so plainly ("Nothing new in the last hour yet."). Keep the "Show more" behavior. The chosen filter is remembered in the browser (try/catch). Check how far back the stored history really reaches and say so; if a period can't be filled honestly, label it. Test: the top 5 items for each period today, in the report; screenshots of two periods.
G4. Visual polish of the regrouped page. Make sure each category opens with its strongest chart, charts are large on desktop and readable on phones, and no row is half empty. Keep the circuit background, the glow and the overall dark style. Test: full-page screenshots at 390 and 1440 px; visible word count before and after (should not grow by more than ~10%); page height.
Not in this run (record as later): an "AI and jobs / economics" section (employment, white-collar jobs, GDP; the owner is interested in this later, with careful "context, not cause" framing and its own paper-colored theme), email digest, analytics, the earlier later list.
Verification

* All unit tests pass (baseline: 70) plus new ones.
* Fresh clone → `npm ci` → `npm test` → `npm run build` works.
* Workflow test passes; no workflow gains permissions.
* Browser check: no console errors at 390 and 1440 px, only the site's own host contacted, no sideways scrolling, contrast ≥ 4.5:1, page weight.
* Static HTML still contains the key numbers; structured data matches the visible FAQ.
* Failure drill and publish drill still pass.
* Read the page top to bottom as a first-time visitor on a phone; list anything still confusing.

Report, "For the owner" first

1. Each item in one line: done / partly / stopped, and why.
2. Screenshots: each category divider, the sticky bar, the live strip moving, the news filters.
3. Today's top 5 news per time period, and how far back the news history reaches.
4. Word count and page height before and after.
5. Every changed user-facing text, before and after.
6. What the owner does next, numbered: `npm.cmd run publish`, the Actions check, Ctrl + F5.
7. Git state: commits, nothing pushed. Add a dated entry to `CONTINUATION_BRIEF.md`.
