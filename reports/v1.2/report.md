# Version 1.2 report: "visual first, few words"

Date: 2026-12-05. Prompt: `docs/prompts/V1_2_PROMPT.md`. Started from `main` at `4fcff48` after a fast-forward pull from GitHub. Everything is committed on this computer and **nothing is pushed**.

## For the owner

The page now leads with big numbers that move. Words a normal reader would not know are gone from what you see first. Visible text is down from **3,926 to 1,006 words (−74%)**. Each card has a short title and one sentence. Every source, date and caveat is still there, one tap away under **"How we know"**.

What is new, top to bottom:

- **"Right now, as you read":** five live counters plus the singularity meter:
  - AI chips sold since you opened the page;
  - AI chips sold so far today;
  - AI papers so far today;
  - a countdown to AI's next "doubling";
  - time since the newest top model.

  Each one says the pace it runs at.
- **"Doubling, again and again":** squares that double every 110 days. They start at 7 minutes (GPT-4o, 2024) and reach 40 hours (GPT-6 Astra, Sep 2026). After that they continue dashed to a full work year around 2028, "if this pace continues".
- **The task-length chart has a staircase next to it:** a few minutes, an hour, a workday, a work week, a work month, a work year. The scale buttons now say "Real size" and "Each step ×10".
- **The impact timeline shows only real advances:** new models and research results. By default you see scores of 3 and up, and a tick box shows the rest.
  - Today's test case scores 3: "OpenAI: Smooth four-dimensional Poincaré conjecture disproved".
- **"Latest AI news"** puts real advances first, biggest first. Everything else is behind "Show all news".
- **"What the experts expect":** 5 checked links to serious forecasts, fast and slow.
- **A glowing cyan circuit-board background.** It is calm, cheap to run, and stops moving if your device asks for less motion.

Things only you can do (details in section 8):

1. Run **`npm run publish`** to send this work to GitHub.
2. In GitHub, start the **one-time catch-up of milestones**.
3. Check the **Actions** tab.

Honest limits:

- In the last 48 hours only 2 news items are real advances, so the news list starts short. I did not pad it.
- The catch-up can only look back to December 2025, because that is how far the impact data reaches.
- No "lab revenue" counter: this site does not fetch that data.
- The word rules that sort real advances from the rest are simple and public, and they make some mistakes. Section 5 lists them.

## 1. Items

| Item | Result | Notes |
|---|---|---|
| F1 Live counters | **Done** | 5 counters + the meter. The lab revenue counter was not done: no Epoch company data is fetched (decision 57). |
| F2 Only real advances | **Done** | Published rules (decision 58), a new research signal, the Poincaré test case scores 3. Misses are listed in section 5. |
| F3 Visual-first rewrite | **Done** | New page order and short texts. Every section screenshot at 390 and 1440 px. 1,006 visible words. |
| F4 Doubling picture | **Done** | Built from METR's measurements and its 110-day trend. Start and end states are in section 2. |
| F5 Expert forecasts | **Done** | 5 links (owner-editable `content/experts.yaml`). Link check: 4 return 200. Metaculus refuses automated checks (403), but the question is confirmed through its API. |
| F6 News by impact | **Done** | Renamed "Latest AI news". Sorted by impact, then date. Up to 10 real advances first (only 2 today). |
| F7 Catch-up milestones | **Done (ready to start)** | A "Run workflow" option, with a dry run below. It reaches back to Dec 2025 only. Poincaré (score 3) does not make the 10. |
| F8 Small fixes | **Done** | No "174.103994": the capabilities score shows 172.9. arXiv shows the last announcement day (512 on Dec 4), never a weekend 0. Score-2 dots are hidden by default. |
| F9 Circuit background | **Done** | Pure SVG + CSS. Only transform/opacity move. Still under reduced motion. Text on it is at least 5.5:1. |
| F10 `npm run publish` | **Done (push not run, as required)** | Tested on throwaway copies with a fake GitHub: 5 cases pass. |

Verification:

- 67 unit tests pass (53 before).
- A fresh clone passes `npm ci` → `npm test` → `npm run build`.
- Workflow test passes. No workflow got new permissions.
- Browser check passes at 390 and 1440 px:
  - 0 console errors;
  - only the site's own host is contacted;
  - no sideways scrolling;
  - no cookies;
  - lowest text contrast is 5.84;
  - **345 KB** transferred.
- Failure drill (arXiv broken): the job fails, the arXiv card shows Stale, and the papers counter shows Stale too (that badge is new).
- Skeptic read of every "How we know": done. It found two problems, both fixed:
  - The doubling picture said "Workday May 2026" while the ladder said "Apr 2026". The labels now use the month a model first reached each length.
  - The chip counter showed "19,487,111 sold… 19,500,458 a year", a leap-day rounding artifact. Now it shows just the per-second rate.

## 2. Screenshots

All are in `reports/v1.2/`.

- **Top of the page:**
  - [phone](phone-390-top.png)
  - [desktop](desktop-1440-top.png)
  - full page: [phone](phone-390.png), [desktop](desktop-1440.png)
- **Live counters, 3 seconds apart:**
  - desktop: [first](counters-1440-a.png), [3 s later](counters-1440-b.png)
  - phone: [first](counters-390-a.png), [3 s later](counters-390-b.png)
  - In 3 seconds four counters moved:
    - chips since opening 0 → 2;
    - chips today 29,919 → 29,921;
    - countdown …45s → …41s;
    - time since model …58s → …01s.
  - The papers counter adds one paper about every 4 minutes, so in 3 seconds only its bar moves.
- **Doubling picture:**
  - start: [desktop](doubling-1440-start.png), [phone](doubling-390-start.png)
  - end: [desktop](doubling-1440-end.png), [phone](doubling-390-end.png)
  - It plays once when scrolled into view: 14 squares, 520 ms each, with a "Play again" button.
- **Impact timeline:**
  - [default, score 3+](impact-1440.png) (72 dots)
  - [with smaller advances](impact-all-1440.png) (140 dots)
  - [one item opened](impact-detail-1440.png)
  - phone: [default](impact-390.png), [all](impact-all-390.png)
- **Background:** [desktop, top of page](background-1440.png).
- **Every section at 390 and 1440 px:** `section-{hero, live, curves, ability, impact, next, news, milestones, footer}-{390,1440}.png`. For example: [curves desktop](section-curves-1440.png), [news phone](section-news-390.png).
- **Chart scales:** `metr-real-*.png`, `metr-x10-*.png`, and the same for `compute` and `capacity`.
- **Other states:**
  - [stale arXiv in the drill](stale-state.png)
  - [Metaculus needs token (local)](needs-token.png)
  - [since your last visit](since-last-visit.png)

CPU check (desktop, 5 idle seconds at the top of the page):

- 6 running animations, using only `transform` and `opacity`;
- 16 layouts (was 720 before a fix: counters now write a number only when it changes);
- 0.34 s of main-thread work in 5 s.

Background contrast: the brightest background pixel seen over 16 frames was RGB (24, 63, 72). Against it, every text color outside the cards (title, tagline, section titles, footer) is 5.5:1 or better. The cards themselves are solid.

## 3. Visible word count

Counted at 1440 px with every "How we know" closed (`npm run words`).

| Part | Before (v1.1) | After (v1.2) |
|---|---|---|
| Header | 18 | 16 |
| Hero ("In just a few years") | 271 | 50 |
| Right now (tickers → live counters + meter) | 177 | 106 |
| In human terms + Trends → The big curves | 416 + 945 | 152 |
| (Capabilities, tests, Arena) → How capable is AI? | (in Trends) | 95 |
| Impact | 262 | 90 |
| If the trend holds + Forecasts → What happens next? | 180 + 543 | 67 |
| News | 814 | 271 |
| Milestones | 165 | 133 |
| Footer | 131 | 22 |
| **Total** | **3,926** | **1,006 (−74%)** |

Writing-rule check:

- no title over 8 words;
- no sentence over 20 words;
- every counter label between 6 and 10 words;
- none of the banned words in visible text.

## 4. Live counters: rates and sources

Each rate was recomputed by hand on 2026-12-05, and each is tested in `tests/live.test.mjs`.

| Counter | Rate | Source and hand check |
|---|---|---|
| AI chips sold since you opened this page | 0.62 a second | Epoch AI chip sales: 31,722,685 (Jun 30, 2026) − 12,235,574 (Jun 30, 2025) = 19,487,111 H100-equivalents in 365 days; ÷ 31,536,000 s = 0.618/s. "At last year's pace." |
| AI chips sold so far today | Same rate, from midnight UTC | 0.618 × seconds since midnight UTC (about 53,000 a full day). |
| New AI research papers so far today | About 355 a day (one every 4.1 minutes) | arXiv API: 2,484 papers submitted Nov 28 to Dec 5, 2026 ÷ 7 days = 354.9 a day. "At last week's pace." |
| Until AI's work length doubles again | Next: Dec 21, 2026, about 23:07 UTC, at about 81 hours | METR: last measurement 40.3 h (GPT-6 Astra, Sep 3, 2026) plus one doubling time of 109.96 days = Dec 21 23:06:43 UTC; 2 × 40.3 h = 80.5 h. "If this pace continues." Rolls to the next doubling when it passes. |
| Since the newest model from a top AI lab | Counts up | Gemini 4 Neon (Google DeepMind), Nov 18, 2026, from Epoch AI. Counted from midnight UTC that day, since only the date is known. |
| How close to the singularity? Just for fun | 69.7 / 100 (not a rate) | The existing toy meter, unchanged. It uses only measured values. |

## 5. Impact timeline (F2)

The rules are public: they are shown in full under the card's "How we know" (decision 58).

- New models matched to Epoch AI or METR records always count.
- News items are first checked against word lists for product, marketing, policy, business, finance, opinion and drama.
- Question headlines and old reposts are left out.
- A research result is one of these:
  - a title that states a result;
  - a science or math word on a lab's own page or in a paper;
  - a paper with at least 300 Hacker News points.

Research results get +1.25, plus 0.75 if they come from a lab or a paper. This counts inside the old cap of 2 for records.

On 2026-12-05:

- 140 items are drawn: 72 with score 3 or more, shown by default, and 68 with score 2.
- 1,257 news items were left out as not real advances.
- 2,265 minor items (score 1) are counted only.

### Today's top 20

| # | Score (raw) | Date | Item | Why it is a real advance |
|---|---|---|---|---|
| 1 | 6 (5.55) | 2026-09-03 | GPT-6 Astra (OpenAI) | New model in Epoch AI's or METR's records |
| 2 | 5 (5.46) | 2026-04-23 | GPT-5.5 (OpenAI) | New model |
| 3 | 5 (5.38) | 2025-12-11 | GPT-5.2 (OpenAI) | New model |
| 4 | 5 (5.34) | 2026-03-05 | GPT-5.4 (OpenAI) | New model |
| 5 | 5 (5.09) | 2026-06-09 | Claude Fable 5 (Anthropic) | New model |
| 6 | 5 (4.99) | 2026-07-24 | Claude Opus 5 (Anthropic) | New model |
| 7 | 5 (4.93) | 2026-09-01 | Claude Fable 5.1 (Anthropic) | New model |
| 8 | 5 (4.84) | 2026-11-09 | Claude Fable 5.2 (Anthropic) | New model |
| 9 | 5 (4.74) | 2026-05-28 | Claude Opus 4.8 (Anthropic) | New model |
| 10 | 4 (4.26) | 2026-04-16 | Claude Opus 4.7 (Anthropic) | New model |
| 11 | 4 (4.18) | 2026-05-20 | An OpenAI model has disproved a central conjecture in discrete geometry | Research: the title states a result ("disproved"), from a lab |
| 12 | 4 (4.17) | 2026-10-06 | Sharing AI progress in mathematics | Research: math topic ("mathematics"), from a lab |
| 13 | 4 (4.06) | 2026-02-05 | Claude Opus 4.6 (Anthropic) | New model |
| 14 | 4 (4.05) | 2026-04-07 | Claude Mythos Preview (Anthropic) | New model |
| 15 | 4 (3.95) | 2026-02-05 | GPT-5.3 Codex (OpenAI) | New model |
| 16 | 4 (3.95) | 2026-02-13 | GPT-5.2 derives a new result in theoretical physics | Research: science topic ("physics"), from a lab |
| 17 | 4 (3.83) | 2026-11-24 | GPT-6 models demonstrate intrinsic protein-design capabilities | Research: science topic ("protein"), from a lab |
| 18 | 4 (3.62) | 2026-10-21 | Using thousands of AI agents to uncover new leads in biological data | Research: science topic ("biological"), from a lab |
| 19 | 4 (3.54) | 2026-03-03 | Claude's Cycles [pdf] | Research: a paper with 841 Hacker News points |
| 20 | 4 (3.53) | 2026-06-27 | DSpark: Speculative decoding accelerates LLM inference [pdf] | Research: a paper with 797 Hacker News points |

Test case: "OpenAI: Smooth four-dimensional Poincaré conjecture disproved [pdf]" (Dec 5, 2026) scores **3** (raw 3.20). The rule that decided it: the title states a result ("disproved"), from a lab.

### 20 excluded items and the rule that decided each

These were chosen as the two highest-scoring items of each class, which are the most tempting ones to let in, plus two more from "other".

| # | Item | Rule that decided |
|---|---|---|
| 1 | AMD acquires Taalas to boost inference performance by etching models in silicon | Business ("acquires") |
| 2 | AWS CEO says replacing junior devs with AI is 'one of the dumbest ideas' | Business ("ceo") |
| 3 | Claude Code's source code has been leaked via a map file in their NPM registry | Drama ("leaked") |
| 4 | The Claude Code Source Leak: fake tools, frustration regexes, undercover mode | Drama ("leak") |
| 5 | 8M users' AI conversations sold for profit by "privacy" extensions | Finance ("profit") |
| 6 | Anthropic IPO | Finance ("ipo") |
| 7 | Reimagining advertising with AI (Google AI blog) | Marketing ("advertising") |
| 8 | Reimagining advertising with AI (Hacker News copy of the same post) | Marketing ("advertising") |
| 9 | Your intellectual fly is open when you use an LLM to author a post (2025) | An older item posted again ("(2025)") |
| 10 | A Mathematical Framework for Transformer Circuits (2021) | An older item posted again ("(2021)") |
| 11 | AI Companies Are Trying to Hide a Staggering Amount of Debt | Opinion ("debt") |
| 12 | AI is forcing us to pay off 40 years of technical debt | Opinion ("debt") |
| 13 | 2025: The Year in LLMs | Not a new model, a record or a research result |
| 14 | 87% of the Anthropic power will come from gas and 11% from coal in 2028 | Not a new model, a record or a research result |
| 15 | Anthropic reported diary entry to police, woman faces felony charge | Policy ("police") |
| 16 | Apple sues OpenAI, accuses ex-employees of stealing trade secrets | Policy ("sues") |
| 17 | A Beginner's Guide to Local AI with Inkling, Qwen, and Unsloth | Product or how-to ("guide") |
| 18 | A recent experience with ChatGPT 5.5 Pro | Product or how-to ("with chatgpt") |
| 19 | A few random notes from Claude coding quite a bit last few weeks | Not a new model, a record or a research result |
| 20 | A misalignment of AI in mathematics | Not a new model, a record or a research result |

Counts left out: 846 not an advance, 119 opinion, 108 product, 62 finance, 49 policy, 47 business, 12 drama, 9 marketing, 5 old reposts.

### Honest judgment of the misses

- **Let in, but not real advances (false positives), all at score 3:**
  - "Discovery of a new OpenAI agent message board" ("discovery of" is a result word);
  - "Tracking Anthropic-discovered vulnerabilities";
  - "Opening the datasets behind our AI weather models" (a data release);
  - "From spectrum to structure: … Mass Spec Skills for Google Antigravity" (closer to a product post);
  - "How a researcher uses Codex and ChatGPT to search for new antimicrobial molecules" (a story);
  - "A Privacy Analysis of Web and Mobile Conversational AI Agents" (a paper, but not a capability advance);
  - "DeepSeek Elastic Compute" (a systems paper);
  - "GPT 6.2 Astra Solves a Historical Mystery".

  About 8 of the 72 items at score 3 or more are doubtful. All score 3, the lowest shown, so none reaches the top list.
- **Real results that stay at 2, so they are hidden by default (false negatives):**
  - "OpenAI's matrix multiplication paper solved a harder problem in computer science" (2.43);
  - "OpenAI's Navier-Stokes release included a Lean 4 formal proof" (2.40);
  - "AI-assisted proof of optimal packing for 11 squares" (2.29).

  These come from news sites or personal blogs, not from the lab or a paper. They had modest attention.
- **Left out wrongly or arguably:**
  - "Did AI rediscover a cryptographic attack NSA had known since 2015?" (922 points) is out because it is a question headline. That is arguable.
  - "Introducing Mistral Crash Dynamics" is out because it is not yet in Epoch's records. If it is a model, it will be matched once Epoch lists it.
  - "Qwen 4" news is still not matched to Epoch's "Qwen4-Max", a known naming gap.
- **Wrong class, right outcome:** some items are excluded under a slightly wrong class. For example, "AI Companies Are Trying to Hide … Debt" is filed as opinion when it is finance. They are still out.

## 6. Expert forecasts (F5)

The list is in `content/experts.yaml`. You can edit it; at most 7 entries. Every link was opened and checked on 2026-12-05.

| Link | Year | Sentence on the page | Why kept |
|---|---|---|---|
| [AI 2027](https://ai-2027.com/) (AI Futures Project) | 2025 | A detailed scenario where AI takes over AI research by 2027; its authors now expect somewhat later. | The most-discussed fast scenario, by forecasters with a public track record. Its page now says their median dates are later, and the sentence says so too. |
| [LEAP](https://leap.forecastingresearch.org/) (Forecasting Research Institute) | 2026 | AI experts and top forecasters update predictions on AI progress and its effects every month. | A standing panel with a published method, asked the same questions every month (latest wave November 2026). |
| [Metaculus: when will general AI arrive?](https://www.metaculus.com/questions/5121/date-of-artificial-general-intelligence/) | 2020 | Thousands of forecasters keep a running estimate of when the first general AI system arrives. | The longest-running public crowd forecast on this question; play money. The link check gets 403 because Metaculus refuses scripts. The question is confirmed through Metaculus' API (it is in `config/forecasts.yaml`). |
| [Survey of 1,580 AI researchers](https://aiimpacts.org/wp-content/uploads/2026/09/ESPAI2024.pdf) (AI Impacts) | 2026 | AI researchers put even odds on machines doing every task better and cheaper than people by 2042. | The largest repeated survey of AI researchers. It is the slower view: its 50% year moved from 2061 (2016) to 2047 (2023) to 2042 (2024 edition, paper released Sep 2026). |
| [Shrinking AGI timelines](https://80000hours.org/2025/03/when-do-experts-expect-agi-to-arrive/) (80,000 Hours) | 2025 | Compares five groups of forecasters and finds general AI before 2030 within the range of expert opinion. | A plain-language side-by-side of the main groups, updated February 2026. |

Dropped:

- **Epoch AI's GATE model:** Epoch says the model's outputs are not its own forecasts.
- **Epoch's trend pages:** the same data the page already shows.
- **METR's time-horizon page:** it says it is no longer actively updated, and its data is already on the page.

Link check (`reports/v1.2/link-check.md`): 57 of 58 links in all lists return 200. The only failure is the Metaculus 403 above.

## 7. Changed texts, before and after

The page was rewritten, so this table goes section by section. "Before" texts that were long are summarized; the new text is given in full. Everything removed from view now sits in that card's "How we know".

| Place | Before | After |
|---|---|---|
| Tagline | Where AI stands today, measured, forecast and in the news. Updated every hour. | How fast AI is moving, shown with real data. Updated every hour. |
| Hero section title | Compared with 5 years ago | In just a few years |
| Hero card 1 | 262× / longer tasks that AI agents can finish half the time / two paragraphs on METR series, dates and spans (≈90 words) | 262× / longer tasks AI can finish on its own / in 3 years |
| Hero card 2 | 459× / more computing power used to train the largest AI model / FLOP values, models, dates (≈60 words) | 459× / more computing power to train the biggest AI / in 5 years |
| Hero card 3 | 44× / more AI computing power sold by Nvidia per year / H100-equivalents, why Nvidia only (≈70 words) | 44× / more AI chips sold per year by Nvidia / in 3½ years |
| Section | Right now (4 trend tickers + meter: "40 h last measured…", "9.4 × 10²⁶ FLOP…", "174.103994 trend estimate", "0 new AI papers on Dec 5") | Right now, as you read |
| Counters (new) | (none) | "AI chips sold since you opened this page" (at last year's pace) · "AI chips sold so far today" (at last year's pace) · "New AI research papers so far today" (at last week's pace) · "Until AI's work length doubles again" (if this pace continues) · "Since the newest model from a top AI lab" (model name) · "How close to the singularity? Just for fun" (a toy, not a forecast) |
| Section | In human terms + Trends | The big curves |
| Doubling picture (new) | (none) | Doubling, again and again. "Every 110 days, the tasks AI can finish on its own get twice as long." |
| Ladder card | How long a task can AI agents finish? A ladder of human work (a list of rungs + ≈80 words) | Drawn as a staircase inside the METR card: Few minutes · 1 hour · Workday · Work week · Work month · Work year, each with its month or "~year" |
| METR card | How long a task can AI agents finish? + ≈120 words (doubling time, ranges, scale note) | How long a task can AI finish alone? "From 7 minutes in May 2024 to 40 hours in September 2026." |
| Scale buttons | Normal scale / Steady-rate scale | Real size / Each step ×10 |
| Compute-as-time card | Training compute, made into time (≈90 words) | Merged into the compute card: "If training 2012's biggest AI took one second, training today's biggest would take 50 years." |
| Compute card | Computing power used to train AI + ≈110 words | Computing power used to train AI (same title) + that one sentence |
| Capacity card | AI data centers and computing capacity + ≈90 words with H100-equivalents | AI chips sold, by maker. "All AI chips sold since 2022 grew 2.6× in just one year." |
| Section | (in Trends) | How capable is AI? |
| Capabilities card | One score for overall capability + ≈90 words (benchmark, Capabilities Index) | One score for overall AI ability. "The best AI's score rises about 17 points a year." |
| Tests card | The benchmark race + ≈40 words | The hardest tests, falling fast. "Best scores over time on 4 of the hardest tests for AI." |
| Arena card | Which AI do people prefer? + ≈30 words, top 10 | Same title. "The top five in blind votes between two AI answers." (6–10 under How we know) |
| Impact section title | Estimated impact (automatic) | The biggest advances this year |
| Impact card | ≈100 words on the formula, counts, final/provisional | "Each dot is a new AI model or research result. Bigger dot, bigger step." Tick box: "Show smaller advances". |
| Section | If the trend holds + Forecasts | What happens next? |
| Projections card | ≈50 words ("These are not forecasts…") | If this pace continues. Big years: "~2027 AI finishes tasks that take a person a month", "~2029 Training runs 100× bigger than today's biggest". "Trends can bend. These are not forecasts." |
| Odds card | Forecast odds + ≈40 words | What forecasters expect. "Waiting for Metaculus to share its forecast numbers with this site." (while access is pending) |
| AGI card | When will AGI arrive? How the forecast moved + ≈40 words | When will AGI arrive? "How forecasters' expected date has moved over the years." Hidden while there is no data. |
| Predictions card | Famous predictions + ≈35 words | Same title. "When well-known voices said human-level AI would arrive." |
| News section title | News and releases | News and labs |
| Feed card | Breakthrough feed + ≈20 words | Latest AI news. "Real advances first, biggest first." Button: "Show all news (N more)". |
| Experts card (new) | (none) | What the experts expect. "Serious forecasts, faster and slower views." |
| Labs card | Latest model from each lab + ≈25 words | Newest model from each lab |
| arXiv card | New AI papers + ≈35 words; showed "0" on a Saturday | New AI research papers. Shows the last announcement day: "512 new on Dec 4, 2026", "2,484 in the past week". |
| Milestones card | ≈35 words | "Turning points in AI since 1950. Tap one to read more." |
| Footer | ≈130 words (sources, privacy, method) | "Real data from METR, Epoch AI, Arena, Metaculus, arXiv, Hacker News and AI lab blogs. No cookies, no tracking." The rest is under How we know. |
| Every card | Source line always visible | Source, date and "updated" moved inside "How we know". Stale / Needs token badges stay visible under the title. |

## 8. What you do next

1. **Send this work to GitHub.** Open PowerShell in the project folder and run:

   ```powershell
   npm run publish
   ```

   - It gets GitHub's latest data first and combines it with this work.
   - If only data files clash, it takes GitHub's (newer) data and rebuilds.
   - Then it runs the tests and the build, and pushes.
   - If it stops with "a person has to decide", nothing was sent. Copy the output and ask Claude.
   - The full drill output is in [`publish-drill.txt`](publish-drill.txt).
2. **Check the Actions tab** on GitHub a few minutes later:
   - "Deploy" should be green;
   - the live site should show the new design.
3. **Start the one-time milestone catch-up:**
   - Actions → **"Weekly milestone candidates"** → **Run workflow** → tick **"One-time catch-up"** → **Run workflow**.
   - A pull request "Catch-up milestone candidates since 2025-07-22" appears with 10 candidates.
   - For each one worth keeping, open its link. Change `[ ]` to `[x]`, and add a sentence if you like.
   - Then merge. Only ticked ones are added.

   Dry run (full text in [`catchup-dry-run.txt`](catchup-dry-run.txt)):
   1. GPT-6 Astra (score 6)
   2. GPT-5.5 (5)
   3. GPT-5.2 (5)
   4. GPT-5.4 (5)
   5. Claude Fable 5 (5)
   6. Claude Opus 5 (5)
   7. Claude Fable 5.1 (5)
   8. "An OpenAI model has disproved a central conjecture in discrete geometry" (research, 4)
   9. "Sharing AI progress in mathematics" (research, 4)
   10. "GPT-5.2 derives a new result in theoretical physics" (research, 4)

   Notes:
   - Claude Fable 5.2 and Claude Opus 4.8 also score 5. They did not fit within the limit of 10, because 3 places are kept for research results.
   - The Poincaré disproof scores 3, below the higher research results, so it is not proposed.
   - Items from July to November 2025 cannot be proposed: the impact data starts in December 2025.
4. **Still open from version 1.1:** ask Metaculus for forecast access. The forecast cards stay in "waiting" until then.

## 9. Git state

Branch `main`, started at `4fcff48` (the same as GitHub's `origin/main` after `git fetch` today). Local commits by "Claude", **none pushed**:

- `d6bad5c` Real advances only: classification rules, research signal, news by impact, arXiv weekend fix, expert links
- `6e60cc7` Visual-first page: live counters, doubling picture, staircase ladder, How we know taps, circuit background
- `da10af0` Catch-up milestones: one-time pull request the owner starts with Run workflow; live counter tests
- `251a8e0` npm run publish: fetch, merge GitHub's main, settle data-only conflicts, test, build, push; drill with a fake remote
- `5a18701` Browser check for the 1.2 page: sections, counters, doubling, CPU and background contrast; calmer sparks, transform-only pulse
- `d52385e` Live counters show Stale when their source failed; drill checks it
- `41cc39d` Skeptic read: doubling labels use the date a model first reached each length; plain chip rate; ladder step label
- `8aaf0bd` Version 1.2 decisions, sources, commands and continuation brief
- final commit: this report and its screenshots

Other notes:

- Nothing under `data/` was edited by hand. The data changes came from running the derive step.
- No new dependencies.
- `CONTINUATION_BRIEF.md` has a dated 2026-12-05 entry.
- Decisions 54–70 are in `DECISIONS.md`.
- The untracked file `dfds` in the folder looks like saved `git status` output and is not part of the project. I left it alone and did not commit it.
