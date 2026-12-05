# Version 1.1 report: "make the speed graspable" (2026-12-05)

Prompt: `docs/prompts/V1_1_PROMPT.md`. Branch `main`, no remote, nothing pushed.
Note: this report was written at the end of a session that hit its usage limit, so it is shorter than earlier reports. Every number below comes from the data files or from the checks run in this session.

## For the owner

### 1. Items

| Item | Result | Why |
|---|---|---|
| E1 Normal / steady-rate scale | **Done** | Switch on the task-length, compute and chip charts. The axis names the scale, and the choice survives a reload (browser check). |
| E2 Rate lines | **Done** | One computed line per trend card. METR's 95% range is used where METR gives one; for compute the range comes from our own fit. |
| E3 Ladders | **Done** | Task ladder from METR's newest series, plus training compute as time. |
| E4 If the trend holds | **Done** | Two projections, each with a range, its basis and the last measurement. |
| E5 Hero | **Done** | 262×, 459×, 44×. Spans shorter than 5 years are stated. |
| E6 Impact timeline | **Done** | Formula, provisional→final, backfill, page, tests. One deviation: arXiv is not a coverage source, because this site holds only arXiv counts, not titles. |
| E7 Bot by impact | **Done** | Dry runs are in `bot-dry-run.md`. Fixed a bug found here: items scored final straight from the backfill are never proposed. |
| E8 Intro | **Done** | Exact text. |
| E10 Name | **Done** | "AI Progress, Visualized" everywhere it is shown. |
| E9 Metaculus | **Done, with a finding** | The token works, but the free tier hides community forecasts. You must ask Metaculus for access (step 6 in section 7). |

### 2. Hero, ladder, projections (inputs)

- **262× longer tasks.** METR Time Horizon 1.1: 4 min (GPT-4, Mar 14 2023) to 17 h (Claude Mythos Preview Early, Apr 7 2026), a span of 3.1 years. The newest series (TH1.1+TH2) is shown under it: 340× in 2.3 years (GPT-4o 7.1 min to GPT-6 Astra 40 h).
- **459× compute.** The largest training run on record on Sep 3 2021 was FLAN 137B at 2.0e24 FLOP. Today's is GPT-6 Astra at 9.4e26 FLOP (Epoch).
- **44× Nvidia chips sold per year.** 290k H100-equivalents in 2022 (the first full year in the data) against 13M in the year to Jun 30 2026. Nvidia only, because Epoch adds other makers in later years.
- **Rates:**
  - METR: 110 days doubling, about 10× a year; METR's 95% range is 63–150 days.
  - Compute: 163 days doubling, about 4.7× a year; our fit's 95% range is 151–176 days (45 points, 2018–2026).
  - Chips: 2.6× in the last year.
  - Capabilities Index: 17 points a year.
- **Ladder (TH1.1+TH2):**
  - A few minutes: GPT-4o, May 2024 (the first model measured in this series).
  - 1 h: GPT-5, Aug 2025.
  - 8 h: Claude Opus 4.7, Apr 2026.
  - 40 h: GPT-6 Astra, Sep 2026.
  - Work month: if the trend holds, around 2027 (Feb–Sep 2027; central Jun 16 2027).
  - Work year: around 2028 (Sep 2027–Mar 2029), longer than METR's longest task.
- **Compute as time:** with the largest run of 2012 as one second, GPT-6 Astra takes 50 years (ratio 1.57e9). With 2016 (GNMT) as one second it takes 1.6 days; with 2020 (GPT-3) it takes 50 minutes.
- **Projections:**
  - Work-month tasks: around 2027, as above.
  - 100× GPT-6 Astra's compute: around 2029 (Mar–Sep 2029, central Jun 9 2029).
- **Checked by hand:** all of the above were recomputed by hand from the saved samples in `tests/speed.test.mjs`.

### 3. Impact timeline today

On the page: 3,662 items since Dec 5 2025. Score counts: 1: 3,235 · 2: 385 · 3: 26 · 4: 7 · 5: 8 · 6: 1.

Top 10:

1. **GPT-6 Astra (OpenAI), 6.** Records on METR, ECI, FrontierMath, HLE and RLI (+2), notable (+0.75), 3 source types (+1), 2,279 HN points (+0.8).
2. **GPT-5.5, 5.** Records (+2), notable, 3 types, 1,580 HN points.
3. **GPT-5.2, 5.** Same signals.
4. **GPT-5.4, 5.** Same signals.
5. **Claude Fable 5, 5.** Same signals, but only 2 source types.
6. **Claude Opus 5, 5.** Same as Fable 5.
7. **Claude Fable 5.1, 5.** Same as Fable 5.
8. **Claude Fable 5.2, 5.** Provisional.
9. **Claude Opus 4.8, 5.**
10. **Claude Opus 4.7, 4.**

**Is the formula sensible?** Mostly, I think.

- Frontier releases land at 4–6, and news-only items at 2–3, as intended.
- **Known biases:**
  - Labs without a feed (Anthropic and others) miss the lab-post signal, so they score about 0.5 lower.
  - A real research result with no tracked record scores only 2 ("An OpenAI model has disproved a central conjecture…"). The page says this can happen.
  - A launch post that names a whole family ("GPT-5.6") is not matched when Epoch lists several variants.
  - Late listings are scored final at once.

**Backfill coverage (one-time, 2026-12-05):**

- Hacker News: 53 weekly searches, 15,793 stories with at least 100 points, 2,662 about AI; every week complete.
- Lab feeds:
  - OpenAI: full year.
  - Hugging Face and Mistral: full year.
  - Google DeepMind: back to Jan 29 only.
  - Google Research: back to Jan 13 only.
  - Google AI blog: back to Nov 5 only.
- Anthropic, Meta, xAI, DeepSeek and Qwen appear only through records and HN.

### 4. Screenshots (`reports/v1.1/`)

- Each at 390 and 1440 px:
  - `hero-{390,1440}.png`, `ladder-*`, `compute-scale-*`, `projections-*`
  - `impact-*`, `impact-detail-*`
  - `{metr,compute,capacity}-{normal,steady}-*`
- Also: `needs-access.png`, `stale-state.png`, the tickers, and full pages.

### 5. Changed texts (before → after)

- **Name:** "AI progress, now" → "AI Progress, Visualized".
- **Right now intro:** the old 3-sentence text → the exact E8 text.
- **METR card:** dropped "which is why the line is straight on this scale." Added a rate line, the scale switch and its one-sentence note.
- **Compute, capacity and ECI cards:** a rate line each.
- **New sections:**
  - "Compared with 5 years ago"
  - "In human terms"
  - "If the trend holds" (opens "These are not forecasts.")
  - "Estimated impact (automatic)" (the exact two sentences, plus the formula and rubric under "How the score works")
- **Footer:** now also says that "if the trend holds" dates are extrapolations and that impact scores come from a published formula.
- **Metaculus:**
  - New "Needs access" badge.
  - Forecast card: "Forecast numbers are not available yet. This site's Metaculus token works, but Metaculus shares community forecasts through its API only with accounts it has granted access…"
  - The AGI chart gets a similar box.
- **Weekly pull request:** see `bot-dry-run.md`. It now shows "Score N", and the sentence made from the title reads "OpenAI releases GPT-6 Astra."

**Skeptical read:**

- I fixed one problem: impact items showed lab launch headlines ("A new generation of intelligence") as our own titles. They now read "Model (Lab)", with the post linked as "Lab post: …".
- Every number on the page names its source or basis.

### 6. Cost

Still **€0**. New use: one-time backfill, 53 HN requests (limit 10,000 an hour) plus 7 feed requests. The page transfers 353 KB (limit ~1.5 MB). `data/impact.json` is 242 KB. The history (786 KB) is not loaded by the page.

### 7. What you do next

1. On github.com, create a new **public** repository named **`ai-progress-visualized`**. Leave it empty.
2. Add the remote and push:
   - `git remote add origin https://github.com/YOUR-NAME/ai-progress-visualized.git`
   - `git push -u origin main`
3. Settings → Pages → Source: **GitHub Actions**.
4. Settings → Actions → General → Workflow permissions: choose **Read and write**, and tick **Allow GitHub Actions to create and approve pull requests**. Do not add branch protection that blocks pushes to `main`.
5. Settings → Secrets and variables → Actions → New secret: name **`METACULUS_TOKEN`**, paste your token. With today's tier the cards show "Needs access", with no failure emails.
6. **Ask Metaculus for forecast access.** Use the "Data Needs Form" on https://www.metaculus.com/api/ or email api-requests@metaculus.com. Describe it as a non-commercial hobby dashboard that shows 9 community forecasts with attribution. Read https://www.metaculus.com/terms-of-use/ first (no AI training, non-commercial).
7. Actions tab: wait for "Deploy site" to go green, then run "Update data (hourly)" once. Your site will be at `https://YOUR-NAME.github.io/ai-progress-visualized/`.
8. Next Monday, the bot's pull request will probably propose GPT-6 Astra and Claude Fable 5.1. Tick what you want, then merge.
9. **Question 46082** (SSI model in 2026) closes Dec 31 2026. All 9 questions are open today. Suggested replacement: **11177**, "Will AI be able to read a novel and reliably answer questions about it before 2030?" (open, 421 forecasters). Alternative: **38403**, an AI-authored paper at NeurIPS/ICML/ICLR before 2028. I have not changed the list.

### 8. Verification and git state

- `npm test`: 53 pass (baseline 39).
- Fresh clone → `npm ci` → `npm test` → `npm run build`: all pass.
- Workflows: no workflow changed. The pipeline test checks permissions, and the token appears in no file or commit (checked).
- Browser check: 0 console errors at 390 and 1440 px, only localhost contacted, no sideways scroll, no cookies, minimum contrast 5.84.
- Failure drills:
  - arXiv broken: the job fails, and the card shows Stale.
  - METR broken: impact turns `stale` with the note "Scored with fewer signals: METR…"; 28 items are marked and none is made final.
- Local commits as "Claude", **not pushed**:
  - `80dc2ef` Metaculus needs-access
  - `97b22e9` impact + bot
  - `2993719` page changes
  - `ca87583` impact naming and data
  - final: docs and report
- Later list: AI API scoring, "then vs now" output examples, and everything on the earlier later list. Real-money markets stay out permanently.
