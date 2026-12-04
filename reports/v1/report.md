# AI progress dashboard, version 1: report

Date: 2026-12-04. Folder: this project. Nothing has been pushed anywhere.

## For the owner

**What you have:** a finished one-page website, "AI progress, now", ready to put on GitHub. It shows
live trend tickers, 6 trend charts, forecast odds, a news feed, a lab release tracker, an arXiv paper
counter and a milestone timeline. It updates itself every hour, costs €0 a month, and has no
trackers or cookies.

**What works now:** every chart and list is filled with real data fetched today (16 data files, all OK).
The page passed every check: no errors, works from 360 px phones to wide screens, 303 KB to download,
loads nothing from other sites.

**What needs you (3 things):**

1. **Put it online** (8 steps in section 4; about 15 minutes, all clicks on github.com except one command).
2. **Forecast odds need a free Metaculus token.** Without it, the two forecast cards say "Forecast numbers are
   not connected yet" and list the questions. Metaculus only shares its numbers with a token. Read their
   terms first (I could not: their site blocked automated reading).
3. **The milestone bot has no AI summaries.** GitHub shut down "GitHub Models" on July 30, 2026. The bot
   still opens a pull request every Monday with candidate links; you write the one-sentence text yourself
   for any you keep, or close the pull request.

**Things to know:**
- The top three numbers are **trend estimates** (labelled), not measurements. The "task length" one
  says 64 hours today, but METR's last real measurement is 17 hours from April 2026; METR has not
  published newer models since. The real value and date are always shown underneath.
- GitHub may switch off the hourly job after 60 days if it does not count the bot's own commits as
  "activity". I added a daily safety switch, but this can only be confirmed on day 60. If it happens:
  Actions tab → pick the workflow → "Enable workflow".
- When a source fails, its card shows a yellow **Stale** badge with the reason, the rest of the page keeps
  updating, and GitHub emails you that the run failed.

---

## 1. Items

| Item | Result | Notes |
|---|---|---|
| A1 Source survey | Done | All sources in `SOURCES.md` (URL, use, license/terms, update rate, fetch method, status). Raw samples of each in `tests/fixtures/`. |
| A2 Pipeline skeleton | Done | Shared header on every data file, schema check (Ajv), one command per fetcher, `--fixtures` mode, 4 workflows. |
| D1 METR time horizon | Done | 26 models. Our fit: doubling every 128.7 days, same as METR's published 128.7. Three values match METR's file exactly (GPT-5 203.0 min, Claude Opus 4.5 293.0 min, Gemini 3 Pro 224.3 min). 3 old models measured with METR's older method shown hollow and kept out of the fit. |
| D2 Epoch Capabilities Index | Done | Top: Claude Fable 5.2, 172.87 (169.46–176.52). Epoch's own page shows 173 (169–177). Best score rising about 17 points a year. |
| D3 Training compute | Done | 547 models with compute. GPT-6 Astra 9.4×10²⁶, GPT-4.5 3.8×10²⁶, GPT-4 2.1×10²⁵ FLOP match Epoch's database. Frontier growth 4.7× a year. |
| D4 Benchmark race | Done | Humanity's Last Exam (best 54.8%, GPT-6 Astra), Remote Labor Index (41.3%, Claude Fable 5.2), CritPt (36%, Gemini 4 Carbon), FrontierMath Tiers 1–3 (95.1%, marked **saturated**: Epoch puts its ceiling at 95%). |
| D5 Data centers and capacity | Done | Largest: Colossus 2 (SpaceXAI), 1,475k H100-equivalents, 1,246 MW. Matches Epoch's page. Installed AI compute 31.7M H100e (June 30, 2026), 2.6× in a year. |
| D6 Arena leaderboard | Done | Official CC BY 4.0 dataset exists. Top 5 and ratings match arena.ai (1527, 1520, 1512, 1512, 1507). One label differs: the dataset says "Gemini 4 Neon (High)", the website "(xHigh)"; we show the dataset's. |
| F1 Forecast odds | **Partly** | Built and tested (9 questions, editable in `config/forecasts.yaml`, 7-day change). Shows "needs token" until a Metaculus token is added. Without a token I could not see live numbers or check which questions are closed; tested on a clearly marked made-up answer in the test file only. Question 46082 ("SSI release a model in 2026") closes on 2026-12-31 and will then be skipped automatically; replace it then. Manifold was **dropped**: it pays real-money (USDC) prizes, so it is not play-money only. |
| F2 Trend tickers | Done | Three estimates (task length, compute, capabilities index) plus one real count (arXiv papers today). Each equals the real measurement at its date (tested). |
| F3 AGI date over time | **Partly** | Same as F1: needs the token. Shows a clear "needs token" message with links to the questions. |
| F4 Famous predictions | Done | 12 entries, every source opened and checked. Dropped 2 (Shane Legg, Masayoshi Son): the claims were not on the pages found. |
| F5 Singularity meter | Done | Average of parts on 0–100 (formula shown on tap). Today 66.2 = (task length 59.4 + capability 72.9) ÷ 2, recomputed by hand. The Metaculus part joins when the token is added. Labelled "just for fun". |
| N1 Breakthrough feed | Done | Hacker News AI stories (≥100 points, 48 h) + official lab blog posts. Of today's first 10 items, 1 is off-topic (a cloud billing complaint) and 2 are opinion pieces: about 10–30% noise. |
| N2 Lab release tracker | Done | 8 labs: newest model from Epoch's lists (with which list dated it) and newest official blog post where a feed exists. Checked by hand: GPT-6.2 Astra, Claude Fable 5.2, Gemini 4 Neon are on Epoch's leaderboard. Anthropic, Meta, xAI, DeepSeek, Qwen publish no RSS feed, so only their model column fills. |
| N3 arXiv counter | Done | Today 512 papers (cs.AI + cs.LG + cs.CL, each once), 2,861 in 7 days. Method checked on cs.CL alone: our count 115 = arXiv's listing page (71 new + 44 cross-lists). Fixed on the way: arXiv's API now fails on `max_results=0`, so we ask for 1. |
| N4 Milestone timeline + weekly bot | **Partly** | Timeline: 24 checked milestones (1950–2025). Bot: works and was dry-run, but without AI summaries because GitHub Models was retired (July 30, 2026). It opens a pull request with candidates as commented-out entries. A candidate un-commented without its sentence is refused and never published. Opening the real pull request can only be proven on GitHub. |
| U1 Look | Done | Dark theme, system fonts, order as specified. WCAG AA: lowest text contrast 5.84:1 (needed 4.5). No sideways scrolling at 360, 390, 768, 1440, 2560 px. 303 KB transferred (limit ~1.5 MB). |
| U2 Freshness / stale / needs token | Done | Every card: source link, "Data as of", "Updated … ago", and Stale / Needs token / No data badges. Failure drill passed (below). |
| U3 New since last visit | Done | Shows e.g. "Since your last visit 2 days ago: 3 new stories, 2 updated numbers, 1 new milestone." Stored only in your browser, inside try/catch. |

**Not in version 1 (later list):** real-money markets, cost of intelligence, AI money, open vs closed gap,
US vs China, stock signals, Hugging Face trending, AI summaries on every feed item, weekly archive,
RSS out, chart detail pages, custom domain, Cloudflare Worker, monetization.

### Checks that were run

| Check | Result |
|---|---|
| Unit tests (`npm test`, 29 tests, every parser on saved samples) | 29 pass |
| Every fetcher run live once (2026-12-04) | 14 OK, 2 needs-token (Metaculus, by design). arXiv first failed (HTTP 500), fixed, OK. |
| Fresh clone → `npm ci` → `npm test` → `npm run build` | Works; built site identical to the local build |
| Workflows | Checked by hand, plus a test that parses them (pinned actions, schedules, script paths, permissions, only the Metaculus secret). No project-local `actionlint` exists on npm except a 2022 unofficial build, so I did not use it. Each job's script dry-run locally: hourly, daily, bot, build, and the commit-and-push script against a throwaway local copy (including the "someone pushed first" retry). |
| Browser (Playwright with the installed Edge) | No console errors at 390 and 1440 px; only the site's own host contacted; no cookies; one storage key. |
| Links in milestones, predictions, lab pages (53) | 53 OK (status 200). DeepSeek's news index had moved (404); now points to its docs home. Full list: `reports/v1/link-check.md`. |
| Failure drill (arXiv made to fail) | arXiv kept its last data with a Stale badge and the reason; all other sources updated; run ended "failed" (GitHub would email you). |

**Only provable on GitHub:** scheduled runs start on time; the bot's data commits and pushes are allowed;
Pages deploys; the bot opens a pull request; GitHub emails on failure; the 60-day safety switch;
the Metaculus token path with real forecast numbers.

## 2. Screenshots

All in `reports/v1/`:

- `phone-390-top.png`, `phone-390.png` (full page): phone, 390 px
- `desktop-1440-top.png`, `desktop-1440.png` (full page): desktop, 1440 px
- `stale-state.png`: arXiv card during the failure drill
- `needs-token.png`: forecast card without the Metaculus token
- `since-last-visit.png`: returning visitor banner and changed-number glow

## 3. Sources

| Source | Used for | License / terms | Our fetch | Status |
|---|---|---|---|---|
| METR (metr.org YAML) | Task-length chart, ticker, meter | CC BY 4.0 | Daily | OK |
| Epoch AI benchmark hub | Capabilities Index, benchmark race, lab models | CC BY 4.0 | Daily | OK |
| Epoch AI notable models | Training compute, lab models | CC BY 4.0 | Daily | OK |
| Epoch AI data centers + chip sales | Data centers and capacity | CC BY 4.0 | Daily | OK |
| Arena leaderboard dataset (via Hugging Face) | Arena top 10 | CC BY 4.0 | Daily | OK |
| Metaculus API | Forecast odds, AGI date over time | Terms: read before adding token (blocked automated reading) | Hourly, with token only | Needs token |
| Hacker News (Algolia API) | Feed | Public API | Hourly | OK |
| Lab RSS: OpenAI, Google DeepMind, Google AI blog, Google Research, Mistral, Hugging Face | Feed, latest posts | Public feeds; titles and links only | Hourly | OK |
| arXiv RSS + API | Paper counts | CC0 metadata; 1 request per 3 s; thanks in footer | Hourly | OK |
| Hand-checked lists | Milestones (24), predictions (12) | Links only, own words | Link check | 53/53 links OK |

Details, plus sources checked and not used (Manifold, real-money markets, GitHub Models, feeds that do not
exist): `SOURCES.md`. Every choice and its reason: `DECISIONS.md`.

## 4. Put it online (8 steps)

1. On github.com, create a **new public repository** (for example `ai-progress-now`). Leave it empty: no README, no license.
2. In this folder, run these two commands (replace `YOUR-NAME`):
   `git remote add origin https://github.com/YOUR-NAME/ai-progress-now.git`
   `git push -u origin main`
3. Repository **Settings → Pages → Build and deployment → Source: "GitHub Actions"**.
4. **Settings → Actions → General → Workflow permissions**: choose **"Read and write permissions"** and tick **"Allow GitHub Actions to create and approve pull requests"**. Save.
5. Optional, forecasts: read https://www.metaculus.com/terms-of-use/, create a free Metaculus account, copy your API token from its account settings, then **Settings → Secrets and variables → Actions → New repository secret**, name `METACULUS_TOKEN`, paste the token.
6. **Actions** tab: "Deploy site" starts by itself after the push; wait for the green check. Then open "Update data (hourly)" → **Run workflow**, and wait for green.
7. Your site address is shown under **Settings → Pages**: `https://YOUR-NAME.github.io/ai-progress-now/`.
8. Next day, check the **Actions** tab: hourly runs every hour at :17 and one daily run at 05:23 UTC should be listed.

## 5. Try it yourself (6 steps)

1. Open the site. The first three numbers creep up; under each is the real measurement and its date.
2. Tap the **Singularity meter**: the formula and its parts open.
3. Scroll: every card ends with a source link, "Data as of" and "Updated … ago".
4. Open it on your phone. Nothing should need sideways scrolling.
5. Come back a few hours later: a green line under the title says what changed since your last visit.
6. **Approve the first milestone pull request** (Mondays after 06:41 UTC, or Actions → "Weekly milestone candidates" → Run workflow): open **Pull requests** → the bot's pull request. The description lists the candidates with links. To keep one: **Files changed** → "…" → **Edit file**, remove the `# ` at the start of that entry's five lines, replace `WRITE ONE PLAIN SENTENCE` with one sentence in your own words, **Commit changes** (to the same branch), then **Merge pull request**. If nothing is worth keeping, **Close pull request**. A merged milestone appears on the site within about an hour.

## 6. Every user-facing text on the page

Numbers, model names and feed titles come from the data files. Everything else:

**Header:** "live dashboard" · "AI progress, now" · "Where AI stands today, measured, forecast and in the news. Updated every hour." · "Skip to the charts" (keyboard users) · "Since your last visit {time} ago: {n} new stories, {n} updated numbers, {n} new milestones." / "…: nothing new yet."

**Right now:** "The first three numbers creep up second by second. They are **trend estimates**: each starts at the last real measurement and grows at the rate of its trend line below. The real measurement and its date are shown under each one."
- "Task length AI agents can finish half the time" · "trend estimate" · "Last measured: {17 h} ({model}, released {date}). Doubling every {129} days."
- "Computing power used to train the largest AI model" · "trend estimate" · "Last measured: {9.4 × 10²⁶} FLOP ({model}, {date}). Growing about {4.7}× a year."
- "Top score on Epoch's Capabilities Index" · "trend estimate" · "Last measured: {172.9} ({model}, {date}). Rising about {17} points a year."
- "New AI papers announced on arXiv" · "real count" · "On {date}. {2,861} submitted in the past 7 days."
- "Singularity meter (just for fun)" · "playful composite, not a forecast" · "Tap to see the formula". Opened: "**This is a toy, not a forecast.** It squeezes a few real measurements onto one 0–100 scale for fun. The scale ends are arbitrary choices, so 100 does not mean "singularity reached"." Table "Part / Input / Score", "Meter (average of the parts)", "Not included right now: Metaculus chance of weakly general AI before 2030 (needs the Metaculus token)." Formula: "task length score = 100 × ln(minutes) ÷ ln(120,000) (1 minute = 0, 2,000 work hours = 100) · capability score = 100 × (top index − 100) ÷ (200 − 100) · odds score = 100 × Metaculus chance of weakly general AI before 2030 · meter = average of the scores that are available".

**Trends:**
- "How long a task can AI agents finish?" "METR gives AI agents software tasks and times how long each takes a skilled person. The chart shows the task length an agent finishes half the time. That length has doubled about every {129 days (4.2 months)}, which is why the line is straight on this scale." Legend: Other models, Frontier models, Older method, Trend, Trend estimate.
- "One score for overall capability" "Epoch AI combines many benchmark results into one Capabilities Index, so models tested on different benchmarks can be compared. Each dot is a model; the bright line marks the best score so far, which has risen about {17} points a year." Legend: Models, Best so far.
- "Computing power used to train AI" "Training compute is the total number of calculations used to train a model. For the biggest models it has grown about {4.7} times a year since 2018. Bright dots are models that were among the largest when they came out." Legend: Other notable models, Largest at release, Trend ({4.7}× a year).
- "The benchmark race" "Each line is the best score any model had reached by that date on a hard test. When the best score nears what the test allows, the test is saturated: it no longer tells strong models apart." Badge "Saturated" (hover: "Best score is within 2 points of the highest score Epoch thinks is possible (95%)"). Benchmark descriptions come from `config/benchmarks.yaml`.
- "AI data centers and computing capacity" "The chart shows all AI chip computing power sold since 2022, by chip maker, counted in H100-equivalents (chips scaled to one Nvidia H100). It grew {2.6} times in the last year. Below are the largest known AI data centers." Table "Largest AI data centers": Data center, Owner, H100-eq., Power.
- "Which AI do people prefer?" "On Arena, people compare two anonymous AI answers and vote for the better one. The rating ranks models by how often they win; the top 10 are shown."

**Forecasts:**
- "Forecast odds" "Forecasters on Metaculus estimate answers to questions about AI, and the site combines their guesses into one community forecast. Nobody bets money there. The change column shows the move over the last 7 days." Without token: "**Forecast numbers are not connected yet.** Metaculus only shares its community forecasts with a free API token, and none has been added to this site. The questions it will show:" then the 9 question labels: When will weakly general AI arrive? · When will general AI (a stronger test) arrive? · Human-machine intelligence parity before 2040? · Will an AI pass the Kurzweil-Kapor Turing test bet before 2030? · When will an AI first pass a long, informed, adversarial Turing test? · Months from weak AGI to the first superintelligence · Open-weights model with "Mythos-level" cyber skills before July 2027? · Will Safe Superintelligence (SSI) release a model in 2026? · When will AI push world output growth above 30% a year? With token, per row: "median date" / "chance of yes" / "median", "{n} days sooner/later", "no change", "–".
- "When will AGI arrive? How the forecast moved" "The Metaculus community's median date for the first "weakly general" AI system, and for a stronger "general AI" test, as it changed over the years. A falling line means forecasters expect it sooner." Without token: "This chart needs the same free Metaculus API token as the forecast odds. Until it is added, see the questions on Metaculus: {links}".
- "Famous predictions" "When well-known people said human-level AI or superintelligence would arrive. Each line runs from the year they said it to the year they predicted. Predicted years that have already passed are dimmed." Entries (each links its source):
  - Herbert Simon, 1965: Machines would be able to do any work a person can do within twenty years. → 1985
  - Marvin Minsky, 1970: A machine with the general intelligence of an average person in three to eight years. → 1973–1978
  - Vernor Vinge, 1993: Within thirty years we would have the technology to create superhuman intelligence. → 2023
  - Ray Kurzweil, 2002: A machine will pass a demanding Turing test by 2029 (his public bet with Mitch Kapor). → 2029
  - Ray Kurzweil, 2005: The "singularity", when machine intelligence far exceeds ours, around 2045. → 2045
  - Geoffrey Hinton, 2023: General-purpose AI might be fewer than 20 years away. → 2043
  - Elon Musk, 2024: AI will be smarter than the smartest human by next year. → 2025
  - Sam Altman, 2024: Superintelligence is possible "in a few thousand days", though it may take longer. → 2030–2033
  - Dario Amodei, 2024: "Powerful AI", smarter than a Nobel winner in most fields, could come as early as 2026. → 2026
  - Yann LeCun, 2024: Human-level AI needs new "world model" designs and might be about ten years away. → 2034
  - Demis Hassabis, 2025: AI that can match people at any task will arrive in five to ten years. → 2030–2035
  - AI 2027 authors (Kokotajlo, Alexander, Larsen, Lifland, Dean), 2025: A detailed scenario in which superhuman AI arrives in 2027. → 2027

**News and releases:**
- "Breakthrough feed" "Popular AI stories on Hacker News and new posts from official lab blogs, checked every hour. Titles link to the original." Badge "new". Empty: "No stories right now."
- "Latest model from each lab" "The newest model from each major lab in Epoch AI's records, and how long ago it came out. Each row says which list dated it." Per row: "Dated by {Epoch AI Capabilities Index / Epoch AI notable models}", "{n} days ago", "No model on record".
- "New AI papers" "Papers in arXiv's AI, machine learning and language categories, each counted once. arXiv announces new papers on weekday evenings, US time, so weekends add none." "announced {date}" · "submitted in the past 7 days" · "A day-by-day chart appears here once a few announcement days have been recorded."

**Milestones:** "Turning points in AI, from Turing's 1950 paper to today. Select one to read more. New entries are proposed by a weekly bot and added only after a person approves them." Entries (each links its source):
- 1950-10 Turing asks "Can machines think?": Alan Turing's paper proposes the imitation game, later known as the Turing test.
- 1956 The field gets its name: A summer workshop at Dartmouth College launches "artificial intelligence" as a research field.
- 1958 The perceptron: Frank Rosenblatt describes the perceptron, an early machine that learns, loosely modeled on brain cells.
- 1966 ELIZA chats: Joseph Weizenbaum's ELIZA holds simple text conversations by matching patterns, and many users treat it as if it understood them.
- 1986 Neural networks learn in layers: Rumelhart, Hinton and Williams popularize backpropagation, a way for many-layered neural networks to learn from their errors.
- 1997-05-11 Deep Blue beats Kasparov: IBM's Deep Blue wins a six-game rematch against world chess champion Garry Kasparov.
- 2011-02 Watson wins Jeopardy!: IBM's Watson beats two of the quiz show's best champions, Ken Jennings and Brad Rutter.
- 2012-09-30 AlexNet starts the deep learning boom: A deep neural network trained on graphics chips wins the ImageNet image contest by a wide margin.
- 2016-03-15 AlphaGo beats Lee Sedol: DeepMind's AlphaGo beats one of the world's best Go players four games to one.
- 2017-06-12 The Transformer: Google researchers publish "Attention Is All You Need", the design that today's large language models are built on.
- 2018-06-11 GPT-1: OpenAI shows that a Transformer first trained on lots of plain text, then fine-tuned, does well on many language tasks.
- 2018-12-06 AlphaZero: One DeepMind system teaches itself chess, shogi and Go from the rules alone and beats the best programs at each.
- 2019-02-14 GPT-2: OpenAI's GPT-2 writes coherent paragraphs, and OpenAI at first holds back the full model over misuse worries.
- 2020-05-28 GPT-3: A 175-billion-parameter language model learns new tasks from just a few examples in its prompt.
- 2020-11-30 AlphaFold 2: DeepMind's AlphaFold predicts protein shapes with accuracy close to lab experiments in the CASP14 contest.
- 2022-11-30 ChatGPT launches: OpenAI releases ChatGPT, and talking to an AI becomes an everyday thing for millions of people.
- 2023-03-14 GPT-4: GPT-4 passes a simulated bar exam with a score around the top 10% of human test takers.
- 2024-07-25 Math Olympiad silver: DeepMind's AlphaProof and AlphaGeometry 2 solve four of six International Mathematical Olympiad problems, a silver-medal score.
- 2024-09-12 Models that think first: OpenAI's o1 works through a long chain of thought before answering, and gets much better at math and coding.
- 2024-10-08 Nobel Prize in Physics: John Hopfield and Geoffrey Hinton win the physics Nobel for foundational work on artificial neural networks.
- 2024-10-09 Nobel Prize in Chemistry: Demis Hassabis and John Jumper share the chemistry Nobel for AlphaFold's protein structure prediction, with David Baker.
- 2025-01-20 DeepSeek-R1: DeepSeek releases an open reasoning model under the MIT license that it says performs on par with OpenAI's o1.
- 2025-03-19 Measuring task length: METR measures how long a task AI agents can finish and finds that length has been doubling about every seven months.
- 2025-07-21 Math Olympiad gold: An advanced version of Google's Gemini Deep Think reaches officially graded gold-medal standard at the International Mathematical Olympiad.

**On every card:** "Source: {name} (CC BY 4.0)" · "Data as of {date}" · "Updated {time} ago" · badges "Needs token" (hover: "This source needs an API token that has not been added yet"), "No data", "Stale" · note "Last update failed: {reason}. Showing the last good data." or "Last update was {time} ago, later than expected." · "Could not load this data ({reason})." · hover on a changed number: "Changed since your last visit".

**Footer:** "**Where the data comes from.** Every number on this page comes from a published source and is linked on its card: METR (CC BY 4.0), Epoch AI (CC BY 4.0), Arena (CC BY 4.0), Metaculus, Hacker News, arXiv and official lab blogs. Data is fetched on a schedule and saved with the site; your browser only loads files from this site." · "**Privacy.** No cookies, no tracking, no ads. To highlight what is new since your last visit, this page stores a few numbers in your own browser; nothing is sent anywhere." · "Trend estimates are extrapolations, not measurements. Forecasts are community opinions, not facts. Thank you to arXiv for use of its open access interoperability."

## 7. Cost

**€0 a month.** No paid service, plan or API.

| Free service | Limit | Our expected use |
|---|---|---|
| GitHub Actions (public repository) | Free, no minute limit on standard runners | About 24 hourly runs (~1–2 min each) + 1 daily + deploys when data changed: roughly 50–100 min a day |
| GitHub Pages | 1 GB site, about 100 GB a month traffic (soft limits) | Site 1 MB on disk, 303 KB per visit → roughly 300,000 visits a month before the soft limit |
| Hugging Face dataset viewer API | Public, rate-limited | 1 request a day |
| Hacker News search API | 10,000 requests an hour | 1 an hour |
| arXiv | 1 request every 3 seconds | 2 an hour, 3.5 s apart |
| Metaculus API (with token) | Free account | 9 requests an hour |
| METR, Epoch AI files | Public downloads | 5 files a day |

## 8. Known limitations

- **Source formats can change.** Each fetcher checks what it reads and fails loudly instead of showing wrong numbers; the card then shows Stale and you get an email. A fix means editing one file in `scripts/sources/`. Today arXiv's API itself changed (it now fails on `max_results=0`); that was fixed.
- **Free tiers can change.** GitHub already retired GitHub Models in 2026. GitHub Actions and Pages could also change their terms for public repositories.
- **60-day rule.** GitHub turns off scheduled workflows in public repositories after 60 days without "repository activity". Its docs do not say whether the bot's own commits count. Safety switch: the daily job re-enables the scheduled workflows. Unproven until day 60; fallback: Actions tab → workflow → "Enable workflow".
- **Trend estimates drift from reality** when a source stops publishing. METR's newest model is from April 2026, so the task-length estimate is 8 months of extrapolation. It is labelled, with the real value and date under it.
- **Forecasts need the Metaculus token**, and the with-token code was tested only on a made-up answer built from the real question format. The first run with a token is the real test; if it fails, the card shows Stale/No data and you get an email.
- **Feed noise:** Hacker News stories that mention AI are not all about AI progress (about 10–30% today).
- **Labs without feeds** (Anthropic, Meta, xAI, DeepSeek, Qwen) show only their latest model, not their latest post.
- **Model release dates** in the lab tracker are Epoch's dates, which can lag a release by days or weeks.
- **The milestone bot has no AI summaries** (GitHub Models retired). You write the sentence.
- **Milestones appear up to an hour after merging**, because the hourly job rebuilds the timeline file.
- arXiv counts have no day-by-day chart until a few announcement days have been recorded.

## 9. Git state

- Branch: `main`. No remote is set. **Nothing has been pushed.**
- Commits (oldest first), all local, made as "Claude":
  1. `750329c` Data layer: source fetchers, fixtures, schemas, derive step
  2. `36402df` Site: one-page dashboard with charts, tickers, forecasts, feed, timeline
  3. `a6c2b30` Workflows, milestone bot, unit tests, npm scripts
  4. `fae3d01` First live data; arXiv query uses max_results=1 (0 now returns HTTP 500)
  5. `94aae8a` Docs (AGENTS, DECISIONS, SOURCES), link checker; DeepSeek news link fixed
  6. `c6f28f7` Browser check (Playwright), failure drill switch, screenshots; stale note punctuation
  7. `d90621e` Refuse milestone entries that still carry the bot's placeholder text
  8. This report and the continuation brief (the final commit).
- Not committed (ignored): `node_modules/`, `dist/`, `tmp/`.
- Tools: Node v24.20.0, npm 11.19.0, Git 2.55.0.windows.5. Everything installed inside this folder; nothing global, no system changes.
