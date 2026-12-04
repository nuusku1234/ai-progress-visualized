Task: AI progress dashboard, fix run 1
The project is a free, static, one-page AI progress dashboard ("AI progress, now"), hosted on GitHub Pages and updated by GitHub Actions. Version 1 is built; see `reports/v1/report.md`, `CONTINUATION_BRIEF.md`, `DECISIONS.md` and `SOURCES.md` and read them first. The owner is not a programmer and reads only the report. This run fixes three things the owner's review found. Nothing else.
Work autonomously. If an item breaks a rule below, stop that item, record why, and continue. Never work around a rule.
Setup

* Read `AGENTS.md` first. Record the current branch, head commit and whether a remote exists.
* Work on `main`. Save this prompt as `docs/prompts/FIX1_PROMPT.md`.
* Report: `reports/fix1/report.md`, "For the owner" first; screenshots in `reports/fix1/`.

Standing rules (same as version 1; never weaken them)

* Commits local, as `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`. Do not push, even if a remote exists; the owner pushes.
* Forbidden: `--force`, reset, clean, rebase, stash, gc; touching anything outside this folder; creating, logging into or changing any account; any purchase or paid plan; printing, logging, copying or committing secrets. `METACULUS_TOKEN` may be read from the environment only, never written anywhere, never echoed.
* Data honesty, sources, copyright, privacy and writing rules exactly as in `AGENTS.md`.
* [DECIDED] No real-money prediction markets (Polymarket, Kalshi or similar), not even as a "playful" or "hypothetical" version: showing their odds, name or link can count as indirect marketing of unlicensed gambling in Finland, whatever the label.
* No new dependencies unless unavoidable; if one is added, pin it and say why.

Items, in priority order
C1. Newest METR data. The v1 report says METR's newest measured model is from April 2026, but METR published a capability update on November 20, 2026 (metr.org/blog/2026-11-20-q4-2026-capability-update/), which mentions a newer task suite ("TH2"). Find METR's newest official time-horizon data (metr.org/time-horizons, the update post, github.com/METR/eval-analysis-public, Epoch's METR mirror). Use the newest series. If METR now has several methodology versions, show them as clearly separate series (as v1 already does for the older method), say which one the trend line and ticker use, and update the chart text, the ticker's "Last measured" line and the doubling time, which come from the data. Record what you found in `SOURCES.md` and `DECISIONS.md`. Test: the newest 3 frontier values match METR's published figures (record them); unit tests on a new fixture.
C2. Old measurements don't become headline estimates. [DECIDED] When a ticker's last real measurement is more than 90 days old, the ticker stops ticking. The real measured value becomes the big number, labelled "last measured" with its date. The trend estimate moves to one small line under it: "If the trend held: about {X} today (not measured)." Under 90 days, keep v1's behavior. Apply this to all three trend tickers and to the singularity meter's inputs (the meter uses measured values only, never estimates; check and say which it used before). Test: fixtures with a fresh and an old measurement; screenshots of both states at 390 px.
C3. Metaculus check with a real token (only if `METACULUS_TOKEN` is set in this session). Run the forecast fetchers live once. Fix whatever breaks against the real responses. Record which of the 9 questions are open, closed or resolved, and propose replacements for closed ones in the report (don't change the question list yourself). Never print the token or a raw response containing it. If the token is not set, skip this item and say so. Test: the forecast odds and the AGI-date chart show real numbers in a screenshot; values match the Metaculus question pages for 3 questions.
C4. Easier milestone approval. v1 asks the owner to edit commented-out lines in a data file in GitHub's web editor. Replace this with: the weekly bot opens a pull request whose description is a task list, one candidate per line, `- [ ] {title} — {link}` followed by an indented line `Sentence: `for an optional sentence. The owner edits only the description: ticks the ones to keep, optionally writes a sentence, then merges. A workflow that runs on merge reads the description and adds the ticked candidates to the milestones file in a new commit. A ticked candidate with no sentence uses its cleaned-up title as the sentence. If nothing is ticked, nothing is added. Malformed input is skipped and reported in a comment on the pull request, never published. Keep the bot's existing rules for picking candidates. Update the owner instructions accordingly (works from the GitHub phone app). Test: dry-run with sample pull-request descriptions: none ticked, two ticked (one with a sentence, one without), and one malformed; show the resulting milestones changes.
Not in this run (record as later): everything on the v1 later list; real-money prediction markets stay out permanently (see decision).
Verification

* All unit tests pass (baseline: 29) plus the new ones.
* Fresh clone → `npm ci` → `npm test` → `npm run build` works.
* Workflows still pass the existing workflow test; the new merge workflow has only the permissions it needs.
* Browser check as in v1: no console errors at 390 and 1440 px, only the site's own host contacted.
* The v1 failure drill still passes.

Report, "For the owner" first

1. Each item in one line: done / partly / skipped, and why.
2. What METR's newest data says now (newest model, its measured task length, the doubling time), in two plain sentences.
3. Screenshots: tickers (fresh and old states), forecasts if C3 ran.
4. The new milestone approval steps, at most 5, for the phone app.
5. Every changed user-facing text, before and after.
6. What the owner must do next (push, and anything else), numbered.
7. Git state: commits, nothing pushed.
8. Add a dated entry to `CONTINUATION_BRIEF.md`.
