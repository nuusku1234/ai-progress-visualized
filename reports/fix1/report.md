# AI progress dashboard, fix run 1: report

Date: 2026-12-04. Branch `main`, started at commit `fa2f466`, no remote set. Nothing has been pushed.
Task prompt: `docs/prompts/FIX1_PROMPT.md`.

## For the owner

### 1. The four items

| Item | Result | Why |
|---|---|---|
| C1 Newest METR data | **Done** | The site now uses METR's November 20 data (task suites "TH1.1 + TH2"). The older series are shown separately and kept out of the trend. |
| C2 Old measurements don't tick | **Done** | Any trend number whose last measurement is over 90 days old now shows the real measured value and its date, with the estimate in one small line. Today that applies to task length and training compute. |
| C3 Metaculus with a real token | **Skipped** | No `METACULUS_TOKEN` was set in this session, so I could not run it. Forecasts are unchanged. |
| C4 Easier milestone approval | **Done** (dry-run tested) | The weekly pull request is now a checklist you edit. A new workflow adds the ticked items when you merge. The real run on GitHub can only be proven after you push. |

### 2. What METR's newest data says

METR's newest measured frontier model is **GPT-6 Astra** (released September 3, 2026). It finishes half of tasks that take a skilled person about **40 hours** (METR's 95% range: 13 to 2,645 hours). On this newer, harder task set, that length has **doubled about every 110 days (3.6 months)** since May 2024. METR's earlier task set gave 105 days.

### 3. Screenshots (390 px phone width)

- `reports/fix1/tickers-390-old.png`: **today**. Task length (40 h) and training compute (9.4 × 10²⁶ FLOP) were measured on models released September 3, 92 days ago. Each shows **"last measured, Sep 3, 2026"** and a small line, "If the trend held: about 72 hours today (not measured)." The Capabilities Index was measured 25 days ago, so it still ticks.
- `reports/fix1/tickers-390-fresh.png`: the same real data with the browser clock set to **November 20, 2026**, the day METR published. Every measurement is under 90 days old, so all three tick as in version 1. Only the clock was changed, not the data.
- Also in `reports/fix1/`: full pages (`phone-390.png`, `desktop-1440.png` and their `-top` versions), `stale-state.png` (failure drill), `needs-token.png`, `since-last-visit.png`.
- No forecast screenshots: C3 did not run.

### 4. Approving milestones from the GitHub phone app (new)

1. On Mondays, open your repository → **Pull requests** → "Milestone candidates for the week of …".
2. Tap a candidate's link to check it.
3. Tap **⋯ → Edit** on the description. For each one to keep, change `[ ]` to `[x]`. If you like, type one plain sentence after `Sentence:`. Save.
4. Tap **Merge pull request** (or **Close** if none are worth keeping).
5. About a minute later the bot comments on the pull request: what was added and what was skipped. The site shows new milestones within about an hour.

I could not open the phone app here. The steps use only editing a description and merging, which the app supports, but the button names may differ slightly. On a computer you can also tick the boxes directly.

**What is new for you:**
- A ticked item without a sentence gets its cleaned-up title as the sentence.
- Nothing ticked means nothing is added.
- A line the workflow cannot read safely is never published. This covers a broken line, a link that isn't a candidate, a sentence with a link or code, more than one sentence, or a sentence with no tick. It is listed in the bot's comment instead.

### 5. Every changed text you will see

| Where | Before | After |
|---|---|---|
| "Right now" intro | "The first three numbers creep up second by second. They are **trend estimates**: each starts at the last real measurement and grows at the rate of its trend line below. The real measurement and its date are shown under each one." | "The first three numbers come from the trend charts below. If the last real measurement is at most 90 days old, the big number is a **trend estimate** that creeps up second by second from it. If the measurement is older, the big number stops at the **last measured** value, with the trend estimate in one small line under it." |
| Ticker, measurement over 90 days old (new state) | (did not exist) | Big number = measured value · tag "LAST MEASURED, {date}" · "{model}, released {date}, METR TH1.1 + TH2 tasks. Doubling every 110 days." (compute: "{model}, {date}. Growing about 4.7× a year.") · small line "If the trend held: about {X} today (not measured)." |
| Task-length ticker, 90 days or less | "Last measured: 17 h (Claude Mythos Preview Early, released Apr 7, 2026). Doubling every 129 days." | "Last measured: 40 h (GPT-6 Astra, released Sep 3, 2026, METR TH1.1 + TH2 tasks). Doubling every 110 days." |
| Compute and index tickers, 90 days or less | unchanged | unchanged |
| Task-length chart text | "METR gives AI agents software tasks …doubled about every 129 days (4.2 months)…" | "METR gives AI agents software and research tasks …doubled about every 110 days (3.6 months)…" |
| Task-length chart note | "Method: METR Time Horizon 1.1. Trend fitted to frontier models since 2023, leaving out points above 16 hours as METR does. METR's own estimate since 2023: 129 days. Three early models measured with METR's older method (1.0) are shown as hollow circles and left out of the trend." | "Trend line and ticker: METR's newest series, measured on its TH1.1 + TH2 task suites (published Nov 20, 2026). The solid line is METR's own trend through its frontier models, May 13, 2024 to Sep 3, 2026; the dashed part is a trend estimate, not a measurement. Hollow circles: METR's earlier Time Horizon 1.1 results, measured on easier tasks only, so the same model gets a higher number there. They are a separate series and are not in the trend. Grey diamonds: 3 early models measured with METR's original method (Time Horizon 1.0), also not in the trend. The longest task in the newest suite takes a person about 200 hours, so lengths far above that cannot be measured yet." |
| Task-length chart legend | Other models · Frontier models · Older method · Trend · Trend estimate | Frontier (TH1.1 + TH2) · Other (TH1.1 + TH2) · Earlier: Time Horizon 1.1 · Earlier: Time Horizon 1.0 · Trend · Trend estimate. Each dot's tooltip adds "Tasks: {suite}". |
| Task-length card footer | "Source: METR (CC BY 4.0)" (link: time-horizons page) · "Data as of Apr 7, 2026" | "Source: METR" (link: the Nov 20 post) · "Data as of Nov 20, 2026" |
| Page footer | "…linked on its card: METR (CC BY 4.0), Epoch AI (CC BY 4.0)…" | "…linked on its card: METR, Epoch AI (CC BY 4.0)…" |
| Singularity meter, opened | "…so 100 does not mean "singularity reached"." · table column "Input" | adds "Every part uses the last real measurement, never a trend estimate." · column "Measured" · each part names its measurement, e.g. "GPT-6 Astra, Sep 3, 2026, over 90 days ago" |
| Singularity meter value | 66.2 | 69.7 (the task-length part moved from 17 h to 40 h: score 59.4 → 66.6) |
| Weekly milestone pull request | Asked you to edit commented-out lines in a data file | Checklist description; full example in `reports/fix1/milestone-pr-preview.md` |
| New: bot comment after merge | (none) | "Added {n} milestones to the timeline (it updates within about an hour):" list · or "Nothing was added: no candidate was ticked." · "Skipped, not published ({n}):" with a reason per line. Examples in `reports/fix1/milestone-dry-run.md`. |

### 6. What you need to do next

1. **Push.** If the site is not online yet, follow version 1's report, section 4 (8 steps; its step 4 setting "Read and write permissions" + "Allow GitHub Actions to create and approve pull requests" also covers the new workflow). If it is already online: run `git push` in this folder.
2. **Don't turn on branch protection that blocks pushes to `main`.** The new workflow and the data jobs commit to `main` directly. If they can't, the bot comments that nothing was published and GitHub emails you.
3. **Next Monday, approve with the new steps** (section 4) and check the bot's comment. This is the first real test of the merge workflow.
4. **Metaculus (optional):** to get C3 done, add the token (version 1, step 5) and ask for a short run with the token set. Question 46082 (SSI model in 2026) closes on December 31, 2026 and will need a replacement.
5. **Read this note:** METR's November 20 post does not state a license. Its older time-horizons data is CC BY 4.0. We show only METR's published numbers, credit METR and link the post. If you'd rather use only explicitly licensed data, say so: switching back is one line (decision 34).

### 7. Git state

Three local commits on `main`, made as "Claude". **Nothing pushed**, no remote set:
1. `833246d` METR newest series (TH1.1 + TH2); old measurements stop ticking
2. `30dd8d8` Milestone approval by ticking candidates in the pull-request description
3. This report, docs, browser check (the final commit)

---

## Details

### C1: METR

**Where I looked (2026-12-04):**

| Place | What it has |
|---|---|
| metr.org/time-horizons/ | "Last updated September 8, 2026"; says it is "no longer actively updated". Data file `benchmark_results_1_1.yaml`, byte-identical to version 1's fixture. Newest model: Claude Mythos Preview (dated 2026-04-07). |
| metr.org/blog/2026-11-20-q4-2026-capability-update/ | **Newest.** New task suite TH2 (36 tasks, 12 families), pooled with TH1.1. Each figure has a "Download data (JSON)" file. Figure 10 = 50% time horizon by release date for 15 models, frontier flags, and METR's frontier trend. |
| github.com/METR/eval-analysis-public | Last change 2026-03-06 (Time Horizon 1.1). No TH2 data. |
| Epoch's METR mirror (`metr_time_horizons_external.csv` in Epoch's benchmark zip) | Same Time Horizon 1.1 data (newest 2026-04-07). No TH2. |

**Three methodology versions, kept apart:** TH1.1 + TH2 (15 models; used for the trend line, ticker and meter), Time Horizon 1.1 (23 models), Time Horizon 1.0 (3 early models). They are not comparable: TH2 is harder, so the same model scores lower. For example, Claude Opus 4.6 gets 384 min on TH1.1 + TH2 and 719 min on TH1.1.

**Test: the newest 3 frontier values match METR's published figures** (Figure 10 data; minutes):

| Model | Released | METR's file | Our data | METR's text |
|---|---|---|---|---|
| GPT-6 Astra | 2026-09-03 | 2416.33 (95% CI 791.5–158,701) | 2416.33 | "40 h (13–2645)" in the post's robustness table |
| Claude Fable 5.1 | 2026-09-01 | 1812.89 | 1812.89 | (figure only) |
| Claude Opus 5 | 2026-07-24 | 1194.81 | 1194.81 | (figure only) |

Also matches the text: Claude Opus 5.5 at 2337.38 min = 39 h (METR: "39 h (12–1253)"; not a frontier point because it is below GPT-6 Astra). The doubling time is 3.61275 months (CI 2.08–4.94) in METR's file. The post's text says "3.61 months … or 110 days". Our own least-squares fit on the same 12 frontier points gives 109.96 days, the same as METR's line. The page draws METR's line.

### C2: Old measurements

- Rule: more than 90 days old means "held"; 90 days or less means ticking (version 1). The age counts from the date the value belongs to, which is also where the estimate starts: the model's release date. For METR this is September 3, not the November 20 publication date, so today it is 92 days old.
- Tested on fixture data at two clock times: November 20 (all fresh) and December 4 (two held, one ticking), plus the 90/91-day boundary.
- **The meter, before and after:** version 1 already used measured values only: METR's last measured model (17 h, Claude Mythos Preview Early) and Epoch's top index (172.87). It never used the ticking estimates. That is unchanged, and the meter's table now shows each measurement's model and date. A test also checks that the meter code reads only measured fields.

### C3: Metaculus

Skipped: `METACULUS_TOKEN` was not set in this session (checked without printing it). I could not see which of the 9 questions are open, closed or resolved, so I can't propose replacements, except that question 46082 closes on 2026-12-31 (as version 1 noted).

### C4: Milestone approval

- **How it works:**
  - The bot still picks candidates by the same rules (last 7 days, lab releases, official posts with signal words, popular Hacker News stories, top 15).
  - Its pull request now adds only `content/milestone-candidates/{date}.yaml`. A pull request has to change a file, and this file holds each candidate's date and source.
  - The description holds the checklist.
  - On merge, `.github/workflows/milestone-approval.yml` runs `scripts/milestone-merge.mjs`. It reads the description, matches each ticked line to the candidates file, appends the matches to `content/milestones.yaml`, deletes the candidates file, commits to `main` and comments.
- **Permissions:** `contents: write` (the commit) and `pull-requests: write` (the comment), nothing else.
  - It runs only for merged pull requests from `milestone-bot/` branches of this repository, never from forks.
  - It reads the description from GitHub's event file and never pastes it into a shell command.
  - It shares the data jobs' concurrency group, so they never push at the same moment.
- **Dry runs** (full output in `reports/fix1/milestone-dry-run.md`, on the bot's real candidates from the fixture data):

| Sample description | Result on `content/milestones.yaml` |
|---|---|
| None ticked | No change. Comment: "Nothing was added: no candidate was ticked." |
| Two ticked: MedGemma 2 with the sentence "Google releases MedGemma 2, an open model for building health AI tools.", Mistral Crash Dynamics with no sentence | 2 entries appended (date 2026-12-03 from the candidates file, `checked: 2026-12-07`, `addedBy: owner, approved in pull request #12`). The second uses its cleaned title: text "Introducing Mistral Crash Dynamics." |
| Malformed: one ticked line with its link deleted, one ticked line with a link that is not a candidate | No change. Comment lists both under "Skipped, not published (2)" with the reason for each. |

- **Also tested:** sentences containing HTML or a link, sentences over 280 characters, more than one sentence, extra text under a candidate, an item ticked twice, a sentence without a tick, an item already on the timeline, two candidates sharing one link (lab releases all link to Epoch's leaderboard, so lines are matched by title), and Windows line endings.
- **Only provable on GitHub:**
  - The workflow starts on merge. GitHub runs it because you merge, even though the bot opened the pull request.
  - The push to `main` succeeds.
  - The comment appears.
  - The phone app's edit screen.

### Checks that were run

| Check | Result |
|---|---|
| Unit tests (`npm test`) | **39 pass** (baseline 29: one METR test replaced by two, plus 4 ticker tests, 5 approval tests, and extended bot and workflow tests) |
| Fresh clone → `npm ci` → `npm test` → `npm run build` | Works (clone in `tmp/fresh-clone`); built site identical to the local build |
| Workflow test | Passes, now including `milestone-approval.yml` (trigger, `if` condition, exactly two write permissions, no pull-request text in shell lines, pinned actions) |
| Browser check (Playwright, installed Edge) | No console errors at 390 and 1440 px; only the site's own host (`localhost:4180`) contacted; no cookies; no sideways scrolling; 306 KB transferred (was 303); lowest contrast 5.84:1. New: ticker states checked at both clock times. Report: `reports/fix1/browser-check.json`. |
| Failure drill (arXiv made to fail) | Passes: arXiv kept its last good data (512 papers) with status `stale` and the reason; every other source updated; the run ended with exit code 1 (GitHub would email you); the page shows the Stale badge (`stale-state.png`). |
| METR live fetch | OK (`data/metr_horizon.json` and `data/meter.json` updated; nothing else re-fetched) |
| Link check | Not re-run: no links in `content/` or `config/labs.yaml` changed. |

### Not in this run (later list)

Everything on version 1's later list: cost of intelligence, AI money, open vs closed gap, US vs China, stock signals, Hugging Face trending, AI summaries on every feed item, weekly archive, RSS out, chart detail pages, custom domain, Cloudflare Worker, monetization. Also C3, once a token exists. **Real-money prediction markets stay out permanently**, not even a "playful" version (decision 39).

### Changed files

`scripts/sources/metr.mjs`, `schema/data.schema.json`, `scripts/derive.mjs`, `site/index.html`, `site/styles.css`, `site/js/app.js`, `site/js/format.js`, `site/js/trends.js`, new `site/js/tickers.js`; `scripts/milestone-bot.mjs`, new `scripts/milestone-merge.mjs`, new `scripts/lib/milestone-approval.mjs`, new `.github/workflows/milestone-approval.yml`; `scripts/browser-check.mjs` (`--report-dir`, ticker-state screenshots); tests and fixtures (`tests/fixtures/metr/q4_2026_th11_th2_headline.json`, `tests/fixtures/milestone-approval/`); `data/metr_horizon.json`, `data/meter.json`; docs `AGENTS.md`, `DECISIONS.md` (32–40), `SOURCES.md`, `CONTINUATION_BRIEF.md`. No new dependencies.
