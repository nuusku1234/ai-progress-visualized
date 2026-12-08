# Continuation brief

## 2026-12-08, Cloudflare Web Analytics

- Started from `main` after a fast-forward pull; local commit as "Claude", **nothing pushed** (owner: `npm.cmd run publish`).
- Snippet before `</body>` in `site/index.html`; footer privacy line, "How we know", FAQ (`site/js/story.js`) and AGENTS.md rule updated; Content Security Policy and browser check allow the two Cloudflare hosts (the check stubs the beacon so it never counts visits); SOURCES.md row; decision 95.
- Watch: Cloudflare counts only appear once the site is deployed on the real domain; the dashboard is in the owner's Cloudflare account.

## 2026-12-06, version 1.4 ("clear categories, live again")

- Prompt: `docs/prompts/V1_4_PROMPT.md`. Report: `reports/v1.4/report.md`. Started from `main` at `88a8678` (fast-forward pull); local commits as "Claude", **nothing pushed**. The owner sends them with `npm.cmd run publish`.
- **Page order now:** header → sticky category bar (Big picture · Advances · Abilities · Computing · Next) → 01 The big picture (then and now; live strip: chips, papers, countdown, meter; doubling squares) → 02 Latest advances (news with time periods, impact timeline, turning points, newest model per lab, research papers) → 03 What AI can do (work length chart, hardest tests, ability score, Arena) → 04 Computing power and chips (training computing, chips by maker, data centers as bars) → 05 What happens next (years, famous predictions, experts) → footer. No "More data" box any more. Decisions 83–94.
- **News periods:** `site/js/news.js` (`PERIODS`, `newsForPeriod`, `newSince`) reads `data/news.json`, built every run by `buildNewsArchive` in `scripts/derive.mjs` from the impact history. Every headline is kept only about 90 days; older ones only if they scored 2 or more (the page says so for "Year"). "Today" = last 24 hours.
- **Accents:** `.cat-1` … `.cat-5` set `--accent` / `--accent-rgb` in `site/styles.css`; the bar's line follows `html[data-cat]` (set by `setupCatbar` in `site/js/app.js`).
- `npm test`: 81 pass (70 before). Browser check: `node scripts/browser-check.mjs --drill-dist tmp/v14-dist-drill --report-dir reports/v1.4` (drill data as before, build with `--data tmp/drill-data --out tmp/v14-dist-drill`). Words: `npm run words` (982 visible; 811 in version 1.3 with "More data" closed, 1,029 with it open).
- Watch: on quiet days (weekends) "Today" can be empty; the page says so and offers 7 days. A business or drama headline slipping into a list means adding words to the rules in `site/js/impact.js`. The untracked `dfds` file is still not part of the project.

## 2026-12-06, version 1.3 ("one story in four acts")

- Prompt (with its three amendments): `docs/prompts/V1_3_PROMPT.md`. Report: `reports/v1.3/report.md`. Started from `main` after a fast-forward pull to `5c994a9`; local commits as "Claude", **nothing pushed**. The owner sends them with `npm.cmd run publish`.
- **Page order now:** header (with a "Latest AI news" link) → Act 1 "Then and now" (three before→after cards) → Latest AI news (6, "Show more" to 12, "Show all news") → Act 2 "It keeps doubling" (countdown, papers counter, singularity meter, doubling squares, task-length chart) → Act 3 "What happens next" (three amber years; experts beside famous predictions) → Act 4 "The evidence" (tests, compute, chips; impact; turning points; collapsed "More data") → footer with the FAQ ("About this page").
- **Shared logic:** `site/js/story.js` (then-and-now, years, FAQ, structured data, turning-point strip) is used by both the page and the build (`scripts/lib/static-page.mjs`), so the built HTML already holds the key numbers. `site/js/news.js` orders news; `site/js/freshness.js` decides "updated" and "stale" from `data/checks_hourly.json` / `data/checks_daily.json` (written every run by `scripts/lib/checks.mjs`).
- **Metaculus is gone** (decision 71) except one plain link in `content/experts.yaml`. The `METACULUS_TOKEN` secret in GitHub is unused; the owner may delete it.
- **Base URL:** `https://aiprogressvisualized.com/` in `config/site.yaml` (custom domain, HTTPS). Canonical, Open Graph, robots.txt and sitemap.xml come from it. Search Console: paste the tag's content into `googleSiteVerification`.
- **Link preview image:** `site/og.png`, made with `npm run og` (local, Edge). The build warns when its line ("2024: 7 minutes of work. 2026: a full work week.") no longer matches the data: remake and commit it then (e.g. after a new METR measurement).
- `npm test`: 70 pass (67 before). Browser check: `node scripts/browser-check.mjs --drill-dist tmp/v13-dist-drill --report-dir reports/v1.3` (drill data as before, build with `--data tmp/drill-data --out tmp/v13-dist-drill`). Words: `npm run words` (811 visible, news headlines not counted). Fix screenshots: `node scripts/compare-shots.mjs --dist dist --prefix after`.
- Watch: the arXiv day-by-day chart is empty until a few announcement days are recorded (history began 2026-12-04). News rules are word lists in `site/js/impact.js`; expect to add words when a business or drama headline slips into the default 12. The untracked `dfds` file is still not part of the project.

## 2026-12-05, version 1.2 ("visual first, few words")

- Prompt: `docs/prompts/V1_2_PROMPT.md`. Report: `reports/v1.2/report.md`. Started from `main` at `4fcff48` (fast-forward pull from `origin`); 7+ local commits as "Claude", **nothing pushed**. The owner sends them with `npm run publish`.
- **Page order now:** hero → "Right now, as you read" (live counters + meter) → big curves (doubling picture, METR chart with staircase, compute, chips) → ability (capabilities score, hardest tests, Arena) → impact → what's next → news, experts, labs, arXiv → milestones → footer. Every card: short title, one sentence, "How we know" (`<details class="how">`). Keep to the writing rules (AGENTS.md); check with `npm run words` (1,006 visible words now, 3,926 before).
- **Impact:** only real advances are drawn (`classifyItem` in `site/js/impact.js`; rules in decision 58). Finals were re-scored once by `upgradeFinal` (idempotent). Known weak spots (report section 5): topic words let some lab posts in that are not results (a data release, a tool post); a few real results from personal blogs stay at 2; "Qwen 4" news is not matched to Qwen4-Max.
- **Live counters:** rates in `site/js/speed.js`, tests in `tests/live.test.mjs`. If METR publishes a new measurement, the countdown and doubling picture re-anchor on it automatically.
- **Catch-up milestones (F7):** not run on GitHub yet. Owner: Actions → "Weekly milestone candidates" → Run workflow → tick catchup. Preview: `node scripts/milestone-bot.mjs --dry-run --catchup`.
- **Publish helper:** `npm run publish`; drill `node scripts/publish-drill.mjs` (5 cases, never pushes). Never run the push yourself.
- `npm test`: 67 pass (53 before). Browser check: `node scripts/browser-check.mjs --drill-dist tmp/v12-dist-drill --report-dir reports/v1.2` (drill data: copy `data/` to `tmp/drill-data`, run `node scripts/run-jobs.mjs hourly --fixtures --break arxiv --out tmp/drill-data`, build with `--data tmp/drill-data --out tmp/v12-dist-drill`). Link check: `npm run check:links -- --out reports/v1.2/link-check.md` (Metaculus answers scripts with 403; known).
- New gotchas: `npm run check:links` writes `reports/v1/link-check.md` unless `--out` is given. The untracked file `dfds` in the folder looks like saved `git status` output, not part of the project; left alone and not committed.

## 2026-12-05, version 1.1 ("make the speed graspable")

- Prompt: `docs/prompts/V1_1_PROMPT.md`. Report: `reports/v1.1/report.md`. Still local on `main`, no remote, nothing pushed.
- **Name:** "AI Progress, Visualized" (`config/site.yaml`); package, User-Agent and storage keys `ai-progress-visualized`.
- **New page parts:** hero "Compared with 5 years ago", "In human terms" (task ladder, compute as time), scale switch on three charts, a rate line on each trend card, "If the trend holds", "Estimated impact (automatic)". Pure logic in `site/js/speed.js` and `site/js/impact.js` (shared with tests).
- **Impact timeline:** scored in `derive.mjs` by `scripts/lib/impact.mjs`; history in `data/impact_history.json` (not loaded by the page), page data in `data/impact.json`. The 12-month backfill ran once on 2026-12-05 (`node scripts/impact-backfill.mjs`); do not rerun it on a history with finals unless starting clean (delete both impact files first).
- **Metaculus:** the token works but its tier (Restricted) hides community forecasts; status `needs-access`, no hourly failure email. The owner must ask Metaculus for access (report section 7). When access arrives, the existing with-token parsing takes over; check the first run and the AGI-date history.
- `npm test`: 53 pass (39 before). Browser check: `node scripts/browser-check.mjs --drill-dist tmp/v11-dist-drill --report-dir reports/v1.1`.
- New gotchas: Python's `open()` on Windows writes CRLF; edit files with newline="" or normalize with `sed -i 's/
$//'` (`.gitattributes` makes commits LF anyway). Impact titles and scores are frozen once final, so formula changes apply only to provisional and future items unless the history is rebuilt from a clean backfill. Question 46082 closes 2026-12-31; replacement proposed in the report.

## 2026-12-04, fix run 1

- Prompt: `docs/prompts/FIX1_PROMPT.md`. Report: `reports/fix1/report.md`. Still local on `main`, no remote, nothing pushed.
- **C1 done:** METR's newest data is the TH1.1 + TH2 series from its Q4 2026 capability update (2026-11-20), read from the post's Figure 10 JSON (`LATEST` in `scripts/sources/metr.mjs`). Newest frontier: GPT-6 Astra, 2416.33 min (40 h), released 2026-09-03; METR's trend 110 days (3.61 months). Time Horizon 1.1/1.0 shown as separate series, not in the trend. The post states no license (decision 34).
- **C2 done:** tickers with a measurement over 90 days old are "held" (`site/js/tickers.js`, `tickerMode` in `site/js/trends.js`). On 2026-12-04, METR and compute are held (92 days), Epoch's index ticks. The meter used and uses measured values only.
- **C3 skipped:** `METACULUS_TOKEN` was not set. Next steps item 2 below still stands.
- **C4 done (dry-run only):** the weekly bot's pull-request description is a task list; `milestone-approval.yml` + `scripts/milestone-merge.mjs` add the ticked ones on merge and comment. First real run is the first Monday after the push.
- `npm test`: 39 pass. Browser check (`node scripts/browser-check.mjs --drill-dist tmp/dist-drill --report-dir reports/fix1`), fresh clone and failure drill pass.
- New gotchas: when METR publishes its next capability update, point `LATEST` at the new headline figure JSON and add a fixture. Ticker screenshots use Playwright's clock (`page.clock.install`). The merge workflow needs pushes to `main` to be allowed (no blocking branch protection).

## 2026-12-04, end of version 1

Read `AGENTS.md` first (layout, commands, rules), then `DECISIONS.md`.

## State

- Version 1 is complete locally on branch `main` (no remote, nothing pushed). Report: `reports/v1/report.md`.
- All 16 data files fetched live on 2026-12-04 and committed in `data/`. Metaculus files are `needs-token` by design.
- `npm test`: 29 tests pass. Browser check, link check (53/53) and failure drill pass.
- Partly done: F1 forecast odds and F3 AGI date chart (need `METACULUS_TOKEN`; with-token parsing tested only on a synthetic answer), N4 milestone bot (no AI summaries: GitHub Models retired 2026-07-30).

## Next steps

1. Owner puts the site online (report section 4). Then check the first hourly, daily and weekly runs on GitHub: data commits push, deploy runs via `workflow_call`, the bot opens its pull request.
2. When a Metaculus token exists: watch the first hourly run. If parsing fails, save one real response (without the token) as a fixture in `tests/fixtures/metaculus/` and fix `scripts/sources/metaculus.mjs`. Confirm none of the 9 questions is closed. Replace question 46082 after it closes on 2026-12-31.
3. After 60 days on GitHub: confirm the scheduled workflows were not disabled (see DECISIONS #10).
4. If a free AI model API becomes available through GitHub Actions again, re-enable summaries in `config/milestone-bot.yaml` (code is kept; it falls back safely).
5. Later list (not started): cost of intelligence, AI money, open vs closed gap, US vs China, stock signals, Hugging Face trending, AI summaries on every feed item, weekly archive, RSS out, chart detail pages, custom domain, Cloudflare Worker, monetization. Real-money prediction markets are ruled out permanently (DECISIONS #39).

## Gotchas

- arXiv API fails on `max_results=0`; keep `max_results=1`. Keep ≥3 s between arXiv requests.
- Pushes made with `GITHUB_TOKEN` do not trigger other workflows: that is why data workflows call `deploy.yml` directly.
- Fixture runs write to `tmp/fixture-data/`, never `data/`, unless `--out` says so.
- `npm run check:browser` uses the installed Microsoft Edge (`PW_CHANNEL=chromium` for Playwright's Chromium).
- Failure drill: `node scripts/run-jobs.mjs hourly --fixtures --break arxiv --out tmp/drill-data`.
