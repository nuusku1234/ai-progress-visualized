Task: AI progress dashboard, version 1.1 — "make the speed graspable"
The project is a free, static, one-page AI progress dashboard ("AI progress, now", being renamed in E10), hosted on GitHub Pages and updated by GitHub Actions. Read `AGENTS.md`, `CONTINUATION_BRIEF.md`, `DECISIONS.md`, `SOURCES.md`, `reports/v1/report.md` and `reports/fix1/report.md` first. The owner is not a programmer and reads only the report.
The site's purpose, from the owner: exponential growth is very hard for the human mind to grasp. The site should make an ordinary person feel how fast AI has been moving for the past years, and is moving now, using real data. It persuades only if it is scrupulously honest: no hype words, every number sourced, every extrapolation labelled "if the trend holds", and visible caveats where trends bend (saturated benchmarks, old measurements, wide uncertainty). A skeptic should find nothing to dismiss.
Work autonomously. If an item breaks a rule below, stop that item, record why, and continue. Never work around a rule.
Setup

* Read `AGENTS.md` first. Record the branch, head commit and whether a remote exists. Work on `main`.
* Save this prompt as `docs/prompts/V1_1_PROMPT.md`.
* Report: `reports/v1.1/report.md`, "For the owner" first; screenshots in `reports/v1.1/`.

Standing rules (as before; never weaken them)

* Commits local, as `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`. Do not push.
* Forbidden: `--force`, reset, clean, rebase, stash, gc; anything outside this folder; creating, logging into or changing any account; purchases or paid plans; printing, logging, copying or committing secrets (`METACULUS_TOKEN` is read from the environment only).
* [DECIDED] No AI API in this run. Google's Gemini free tier is out: its terms allow only paid services for apps made available to users in the EEA (the owner is in Finland) and forbid use in sites likely to be visited by people under 18. Any earlier plan for an optional `GEMINI_API_KEY` is dropped; remove leftovers if any exist.
* Methodology versions are never mixed in one comparison. A multiplier, ladder year or projection uses one measurement series (e.g. METR TH1.1 + TH2, or METR Time Horizon 1.1); say which. If a long span needs an older series, use that series for the whole comparison and name it.
* Data honesty, sources, copyright, privacy and writing rules exactly as in `AGENTS.md`. Every derived number (multipliers, years, ratios) is computed from the data files by code, never typed.
* No real-money prediction markets, ever (decision 39).
* No new dependencies unless unavoidable; pin and justify any.
* Still €0 a month, still static, page weight under ~1.5 MB.

Items, in priority order
E1. Linear and log views. On the exponential charts (task length, training compute, data-center capacity), add a clear two-way switch: "Normal scale" and "Steady-rate scale" (log). [DECIDED] Normal (linear) is the default, because on it the curve looks the way exponential growth actually feels: flat for years, then nearly vertical. One plain sentence under the switch explains the difference. Axis labels always say which scale is shown. The choice is remembered in the browser (try/catch). Test: screenshots of both scales for each chart at 390 and 1440 px.
E2. Rates in plain arithmetic. Each trend card gets one computed line that translates its rate, e.g. "Doubling every 110 days means about 10× a year, about 1,000× in three years." Use the card's own fitted rate. Where the source gives an uncertainty range for the rate, say it in plain words. Test: unit test of the arithmetic; values in the report.
E3. Human-scale ladders.

* Task length: a ladder of human work units — a few minutes, an hour, a workday (8 h), a work week (40 h), a work month (~167 h), a work year (~2,000 h). Each rung shows the year the frontier first reached it (from METR's measured frontier points, naming the method series) or, for rungs not reached yet, "if the trend holds: around {year} ({range})", using the uncertainty range of the doubling time.
* Training compute: one comparison that makes the growth tangible, e.g. "If training the largest model of {year} had taken one second, training today's largest would take about {N}." Compute from data, pick a base year with clear data, and say what is compared. Test: unit tests; every year and multiplier listed in the report with its inputs.

E4. "If the trend holds" section. 2–4 plain projections, each with a range, the data it rests on and the date of the last measurement, for example when AI agents would finish month-long tasks. Title it so nobody mistakes it for a forecast ("If the trend holds"), and add one sentence on why trends can bend (limits of compute, energy, data, or a new method). Show nothing that the data cannot support. Test: projections reproduced by hand once.
E5. Opening hero: "Compared with 5 years ago". Three very large numbers at the top, before everything else: how many times longer the tasks AI agents finish are, how much more compute trains the largest model, and one more from the data (choose and justify, e.g. installed AI compute). Each compares the last measurement with the nearest measurement about five years earlier, names both dates and models, and links its chart. If five years back isn't covered by one consistent series, use the longest span one series covers and say so (for METR the older Time Horizon 1.1 series reaches further back than TH1.1 + TH2). Test: values recomputed by hand once.
E6. Automatic impact timeline (1–7). A timeline of AI news and releases, x = date, y (or dot size) = estimated impact from 1 (irrelevant) to 7 (life-altering). The owner does not rate anything. [DECIDED]

* Base score from signals, by a fixed, published formula: did the item move a tracked number (new frontier point on METR, Epoch Capabilities Index or a benchmark best on this site; strongest signal); how many independent sources covered it (lab blog, Hacker News, arXiv, Epoch records); Hacker News points, capped so viral drama can't dominate; whether Epoch lists the model as notable. Design the weights so typical feed items land at 1–3, big model releases at 4–5, and 6–7 needs several strong signals at once. Document the formula in `DECISIONS.md` and on the page.
* Expert-curated signals weigh most. Being added to Epoch AI's notable-models list (curated by Epoch's researchers by published criteria) and setting a new record on METR, the Capabilities Index or a tracked benchmark are the closest thing to a professional rating; weight them above attention signals. Publish a rubric with fixed historical anchors (e.g. AlphaGo 5, ChatGPT launch 6; 7 reserved for changes to daily life for most people) so readers can see what the numbers mean; the anchors are not plotted as if the formula had scored them.
* Provisional, then re-scored: new items get a provisional score (hollow dot). They are re-scored at 30 days and finally at 90 days (solid dot), because METR and Epoch often measure or list a model weeks or months after release. Keep the item history needed for this in the repository, small and pruned (define a retention rule).
* Backfill: if feasible within the sources' terms and rate limits, backfill about the last 12 months (e.g. Hacker News search by date, Epoch model records, lab feeds that keep history) and score those items as final. Say how complete the backfill is.
* Page: title "Estimated impact (automatic)". One plain sentence: "A formula scores each item from evidence such as records broken, independent coverage and attention. It measures evidence and attention, not true long-term importance." Add one more sentence: "It works best for model releases and records; breakthroughs outside the tracked measures may score too low." Clicking a dot shows its title, link, date, score and which signals produced it. The rubric and formula are one click away. Test: unit tests of the formula on fixtures (a minor post, a big release that set a METR or ECI record, a viral non-progress story); the provisional → final switch; the scores of today's real items listed in the report with an honest judgment of whether they look sensible.

E7. Better milestone candidates. The weekly bot proposes only candidates whose impact score is at least 4 (final, or provisional at least 5), at most 5 per week, highest first, each with its score shown. If none qualify, it opens no pull request that week. Replace the plain title fallback for unticked sentences with a cleaner fallback: strip "Introducing", "Announcing" and similar openers, and name the lab (e.g. "Mistral releases Crash Dynamics."). Test: dry-run on the fixture candidates; show the before/after pull-request text.
E8. Shorter "Right now" intro. Replace the current intro with: "These numbers come from the charts below. While the last measurement is under 90 days old, the number keeps growing at its trend rate: a trend estimate. After that, it stops at the last measured value." Keep the rest of the ticker texts.
E10. New name: "AI Progress, Visualized". [DECIDED] Replace the working title "AI progress, now" everywhere it is shown (page title, header, footer, docs, workflow and pull-request texts). Suggested repository name in the go-live steps: `ai-progress-visualized`.
E9. Metaculus with a real token (only if `METACULUS_TOKEN` is set in this session). Same as fix run 1's C3: run the forecast fetchers live once, fix what breaks against the real responses, and check whether this free account's access tier actually includes the community forecasts (Metaculus limits them by tier); if not, say so plainly and name the free access request route Metaculus offers, record which of the 9 questions are open, closed or resolved, and propose replacements for closed ones in the report (don't change the list yourself). Never print the token or any raw response containing it. If the token is not set, skip and say so. Test: forecast odds and the AGI-date chart show real numbers in a screenshot; 3 values match the Metaculus question pages.
Not in this run (record as later): any AI API for scoring (see decision); "then vs now" examples of model output side by side (needs hand-picked examples); everything on the earlier later list; real-money markets stay out permanently.
Verification

* All unit tests pass (baseline: 39) plus the new ones.
* Fresh clone → `npm ci` → `npm test` → `npm run build` works.
* Workflow test passes; any new or changed workflow has only the permissions it needs; secrets never reach logs.
* Browser check as before: no console errors at 390 and 1440 px, only the site's own host contacted, no sideways scrolling, contrast ≥ 4.5:1, page weight.
* Failure drill still passes; also: impact scoring with one signal source failing still produces scores, marked as based on fewer signals.
* Read the whole page once as a skeptical newcomer: list in the report any sentence that could be called hype or any number shown without its source, and fix them.

Report, "For the owner" first

1. Each item in one line: done / partly / stopped, and why.
2. The hero numbers, the ladder years and the projections, each with its inputs, in plain sentences.
3. Today's impact timeline: the 10 highest-scored items with their scores and signals, and your honest view of whether the formula behaves sensibly; backfill coverage.
4. Screenshots: hero, a chart in both scales, the ladder, the impact timeline, at 390 and 1440 px.
5. Every new or changed user-facing text, before and after.
6. Cost: still €0; any new free-tier limit and expected use.
7. What the owner must do next, numbered: the full go-live steps (version 1's section 4, updated for everything since), including the Metaculus secret.
8. Git state: commits, nothing pushed. Add a dated entry to `CONTINUATION_BRIEF.md`.
