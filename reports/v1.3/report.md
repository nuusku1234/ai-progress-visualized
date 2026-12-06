# Version 1.3 report: one story in four acts

## For the owner

The page now tells one story, top to bottom: **then and now → latest news → it keeps doubling → what happens next → the evidence**. It is shorter: 5,302 px tall on a computer (was 7,755) and 9,043 px on a phone (was 10,747), with 811 visible words (was 1,006). Metaculus is gone. News sits near the top. There are 11 new hand-checked turning points, a link-preview picture, and search-engine texts that use your new address, **https://aiprogressvisualized.com/**. All checks pass. Nothing has been sent to GitHub yet.

**What you do next:**

1. In PowerShell, in the project folder, run:
   ```powershell
   npm.cmd run publish
   ```
   This sends the 5 new local commits to GitHub safely. It merges the bot's newest data first.
2. Open the repository's **Actions** tab on GitHub. Wait until "Deploy site" shows a green check (a few minutes).
3. Open https://aiprogressvisualized.com/ and press **Ctrl + F5** to reload without the old cached copy.
4. Optional: in GitHub, **Settings → Secrets and variables → Actions**, delete `METACULUS_TOKEN`. Nothing uses it any more.
5. Optional, for Google: see "Search engines" below. It takes about 5 minutes.

## 1. Items, one line each

| Item | Result |
|---|---|
| F1 Four acts | Done. Header with tagline and news link, then Act 1 "Then and now", Act 2 "It keeps doubling", Act 3 "What happens next", Act 4 "The evidence" with a collapsed "More data". The footer's first line is exactly "I can't code. Everything here was made by AI." |
| F2 Metaculus removed | Done. Removed: fetcher, schedule, `config/forecasts.yaml`, both data files, tests, the token line, the cards, the meter part (its "How we know" says so), and Metaculus in footer, SOURCES and AGENTS. **Kept:** one plain link in "What the experts expect" (`content/experts.yaml`, metaculus.com/questions/5121). Why: decision 71. |
| F3 News | Done. Real advances first, then other AI news by points and age, 12 by default. Business, finance, drama, policy and lawsuits, opinion, marketing and old reposts are left out. Each item shows title, source and age. Today's 12 are in section 4. |
| F4 Milestones | Done. 11 new, each source opened (Aug 2025 to Nov 2026). The card says "Hand-checked turning points since 1950, new ones approved weekly." A strip shows every turning point on a true time line, so the shrinking gaps are visible. The catch-up option was removed from the "Weekly milestone candidates" workflow; a local preview remains. |
| F5 Link preview | Done. `og.png` is 1200 × 630 px and 182 KB, with all tags built from the one base URL. It resolves in the built site (HTTP 200, image/png). |
| F6 Fixes | Done. "Updated" = last successful check. The compute axis is in multiples of GPT-3 (no repeated labels). Impact chart: numbered score axis, a legend, and the top dots named. The countdown fits at 375 px. The doubling squares start with outlines. No half-empty rows. |
| F7 Search engines | Done. Title, description, keywords, one h1, FAQ ("About this page") with matching structured data, numbers in the HTML without JavaScript, noscript summary, canonical link, robots.txt, sitemap.xml, a place for the Search Console tag. |
| F8 News near the top | Done. Full width after Act 1: 6 items, "Show more" for 12, then "Show all news (18 more)". The header has a "Latest AI news" link. News titles are not counted as words. |
| Amendment 3 | Done. `baseUrl: https://aiprogressvisualized.com/` in `config/site.yaml`. The canonical link, Open Graph tags, robots.txt and sitemap.xml all use it. I checked that the domain answers over HTTPS and that the old github.io address and plain http both redirect (301). |

## 2. Screenshots

All are in `reports/v1.3/`.

- **Each act, phone (390 px) and desktop (1440 px):** `section-act1-390.png`, `section-act1-1440.png`, `section-news-*.png`, `section-act2-*.png`, `section-act3-*.png`, `section-act4-*.png`.
- **New top of the page (F8):** `top-390.png` and `top-1440.png` (6 news items), `top-390-more.png` and `top-1440-more.png` (after "Show more": 12 items and the "Show all news" button).
- **Footer:** `footer-390.png`, `footer-1440.png`.
- **More data opened:** `more-data-1440.png`.
- **Preview image:** `og-image.png` (a copy of `site/og.png`).

  ![Link preview](og-image.png)

- **Fixes, before and after:**

  | Fix | Before | After |
  |---|---|---|
  | Countdown at 375 px | `before-countdown-375.png` (cut off) | `after-countdown-375.png` |
  | Doubling squares on a phone | `before-doubling-390.png` (empty box) | `after-doubling-390.png` |
  | Compute axis labels | `before-compute-1440.png` | `after-compute-1440.png` |
  | Impact labels and legend | `before-impact-1440.png` | `after-impact-1440.png` |
  | Desktop rows | `before-rows-1440.png` | `after-rows-1440.png` |

- **Failure drill (arXiv broken on purpose):** `stale-state.png` (the card shows STALE), `stale-counter.png`.

**Page order now:** header (LIVE, title, tagline, "Latest AI news" link) → Act 1 "Then and now: how fast is AI improving?" → "Latest AI news" → Act 2 "It keeps doubling: the AI doubling time" → Act 3 "What happens next if this pace continues?" → Act 4 "The evidence: AI progress charts" → footer (with "How we know" and "About this page").

## 3. The numbers and where they come from

- **Work AI can finish on its own: 7 minutes (May 2024) → 40 hours (Sep 2026), "A full work week".**
  - Inputs: METR's first top model on its newest task suites (GPT-4o, May 13, 2024, 7 minutes) and its newest measurement (GPT-6 Astra, Sep 3, 2026, 2,416 minutes).
  - That is 340 times longer. 40 hours is one work week, so the card says "A full work week".
  - METR's own 95% range for that last measurement is wide: 13 to 2,645 hours. "How we know" says so.
- **Training the biggest AI: GPT-3 (2020) = 1 second → GPT-6 Astra (2026) = 50 minutes, "3,000 times more computing".**
  - Inputs, from Epoch AI: GPT-3 used 3.14 × 10²³ calculations and GPT-6 Astra used 9.40 × 10²⁶. The ratio is 2,994, and 2,994 seconds is about 50 minutes.
  - Act 4 now says "Counting from 2012 instead: … 50 years" so the two "one second" sentences do not look like a contradiction.
- **The hardest tests: FrontierMath (tiers 1-3), 0.7% (Apr 2024) → 95% (Nov 2026), "The test is now used up".**
  - The code picks, among the tracked hard tests, the one with the biggest rise from its first score above zero.
  - The first score was GPT-4 Turbo's 0.7% (Apr 9, 2024). The best now is Claude Fable 5.2's 95.1% (Nov 9, 2026).
  - "Used up" means the best score is within 2 points of the 95% ceiling Epoch AI estimates for this test.
- **"Every 110 days, it gets twice as long."** This is METR's trend: 109.96 days, 95% range 63 to 150 days. The countdown counts down to the next doubling on that trend.
- **The three amber years.** All are "if this pace continues", not forecasts.
  - **~2027, a month of human work** (about 167 hours). Central date Jun 16, 2027; range Feb 2027 to Sep 2027. Inputs: the METR trend line and its range of doubling times.
  - **~2028, a year of human work** (2,000 hours). Central date Jul 14, 2028; range Sep 2027 to Mar 2029. Same trend line. METR's longest task today takes a person about 200 hours, which "How we know" says.
  - **~2029, training runs 100× today's biggest.** Central date Jun 9, 2029; range Mar 2029 to Sep 2029. Input: the trend in Epoch AI's largest models since 2018, about 4.7× a year.
- **The doubling squares** start from the last measurement (40 hours) and double every 110 days, so they reach 2,577 hours by Jun 2028. The amber years start from the trend line instead, which sits a little lower. The two differ by about two months but agree on the year.

## 4. Today's 12 news items and the new milestones

**News: the default 12 (Dec 6, 2026, live data).** Why each made it:

1. "OpenAI: Smooth four-dimensional Poincaré conjecture disproved [pdf]" (github.com, 254 points). Real advance, impact 3: the title states a result ("disproved"), from a lab.
2. "OpenAI's matrix multiplication paper solved a harder problem in computer science" (newscientist.com, 244 points). Real advance, impact 2: the title states a result ("solved").
3. "Joint statement from OpenAI and Anthropic on recent advances in cryptography" (OpenAI). An official post, merged with its Hacker News copy (1,137 points).
4. "Mistral Vibe: The coding agent for chonky codebases" (mistral.ai, 434 points). A new AI tool.
5. "AI-Driven Scam Economy: Persuasion Knowledge, Consumer Vulnerability Empowerment" (journals.sagepub.com, 144 points). A research paper.
6. "OpenAI mcpfs: MCP Filesystem Tools" (github.com, 129 points). A tool.
7. "Reinforcement Learning from Verifiable Rewards (eBook)" (rlvrbook.com, 118 points). Research and teaching material.
8. "C64 3D first person game written in assembly by an LLM" (github.com, 128 points, 2 days old).
9. "Commitment tuning: Training reasoning models without annotated rationales" (Google Research). An official post.
10. "Ash: a leading Physical AI model built for the edge" (Hugging Face). An official post, a model.
11. "Welcome Qwen 4: Cutting-edge intelligence on-device" (Hugging Face). An official post, a model.
12. "Introducing mid-conversation instructions in the Gemini API" (Google AI blog). An official post, a product feature.

My skeptic read of the first list found three items that do not belong, and the rules now leave them out:
- "Anthropic is not living up to its ideals": opinion.
- "Claude refuses to share information on Dario Amodei's wife": drama.
- An OpenAI customer story: marketing.

New rule words: "not living up" and "ideals" (opinion), "refuses" and "refused" (drama). A lab's `/customer-stories/` and `/case-studies/` links now count as marketing. A test covers all three. The list changes every hour.

**New milestones** (each source opened 2026-12-06; the link check returned HTTP 200 for every one):

| Date | Title | Source |
|---|---|---|
| 2025-08-07 | GPT-5 | https://openai.com/index/introducing-gpt-5/ |
| 2025-12-11 | Expert-level office work | https://openai.com/index/introducing-gpt-5-2 |
| 2026-02-13 | A new physics result | https://openai.com/index/new-result-theoretical-physics |
| 2026-04-07 | Too capable to release | https://www.anthropic.com/glasswing |
| 2026-05-20 | A famous conjecture disproved | https://openai.com/index/model-disproves-discrete-geometry-conjecture |
| 2026-06-09 | Mythos-class AI for everyone | https://www.anthropic.com/news/claude-fable-5-mythos-5 |
| 2026-09-03 | GPT-6 Astra | https://openai.com/index/gpt-6-astra (the page shows no date; the date comes from Epoch AI) |
| 2026-09-23 | AI finds a new enzyme system | https://www.anthropic.com/news/claude-discovers-novel-enzyme-system |
| 2026-10-06 | A batch of new math results | https://openai.com/index/sharing-ai-progress-in-mathematics |
| 2026-11-09 | Open physics problems solved | https://www.anthropic.com/claude-fable-and-mythos-5-2 |
| 2026-11-24 | AI designs working proteins | https://openai.com/index/gpt-6-models-demonstrate-intrinsic-protein-design-capabilities |

Not added:
- Knuth's "Claude's Cycles": the PDF could not be read.
- The Poincaré preprint: not confirmed yet.
- A METR "40 hours" milestone: METR's text does not say it in words; the number is only in its chart data.

Full link check: `link-check.md` (68 of 69 ok). The one failure is the Metaculus link, which answers scripts with 403 as before; it works in a browser.

## 5. Words and page height

| | Before (v1.2) | After (v1.3) |
|---|---|---|
| Visible words | 1,006 | 811 (plus 88 in news headlines, which are no longer counted) |
| Page height, 1440 px | 7,755 px | 5,302 px |
| Page height, 390 px | 10,747 px | 9,043 px |
| Page weight | 345 KB | 358 KB (30 requests, all from this site) |

Writing rules: no title over 8 words, no sentence over 20, no banned words (`words-after.json`).

## 6. Changed visible texts (before → after)

**Header and footer**

| Where | Before | After |
|---|---|---|
| Tagline | How fast AI is moving, shown with real data. Updated every hour. | AI is speeding up faster than our instincts can follow. Here is the real data. |
| Header | (none) | "Latest AI news" link |
| Footer, first line | Real data from METR, Epoch AI, Arena, Metaculus, arXiv, Hacker News and AI lab blogs. No cookies, no tracking. | I can't code. Everything here was made by AI. |
| Footer, second line | (none) | Real public data from METR, Epoch AI, Arena, arXiv, Hacker News and AI labs. No cookies, no tracking. |
| Footer, new box | (none) | "About this page", with 5 questions and answers (section 7) |

**Section titles**

| Before | After |
|---|---|
| In just a few years / Right now, as you read / The big curves | Then and now: how fast is AI improving? / It keeps doubling: the AI doubling time |
| How capable is AI? / What happens next? / News and labs / Milestones | What happens next if this pace continues? / Latest AI news / The evidence: AI progress charts |

**Cards and counters**

| Before | After |
|---|---|
| Three hero cards ("longer tasks…", "more computing power…", "more AI chips…") | Three before→after cards: "Work AI can finish on its own", "Training the biggest AI", "The hardest tests", with "A full work week", "3,000 times more computing", "The test is now used up" |
| "Doubling, again and again" + "Every 110 days, the tasks AI can finish on its own get twice as long." | "AI's work length doubles again in [countdown]" + "Every 110 days, it gets twice as long. If this pace continues." |
| Six counters (chips since you opened the page, chips today, papers, countdown, since newest model, meter) | Two small counters: papers today and the singularity meter. The countdown is the centerpiece. |
| "If this pace continues": "Trends can bend. These are not forecasts." | Three amber years: "AI finishes a month of human work", "AI finishes a year of human work", "Training runs 100× today's biggest", then "If this pace continues. Trends can bend; these are not forecasts." |
| "What forecasters expect": "Waiting for Metaculus to share its forecast numbers with this site." | Removed (F2) |
| News: "Real advances first, biggest first." | "Real advances first, then other AI news." with "Show more" and "Show all news (N more)" |
| Compute: "If training 2012's biggest AI took one second, training today's biggest would take 50 years." | "Counting from 2012 instead: if that year's biggest AI took one second, today's would take 50 years." |
| Milestones: "Turning points in AI since 1950. Tap one to read more." | "Turning points": "Hand-checked turning points since 1950, new ones approved weekly." The buttons show month and year ("Nov 2026"). |
| Ability score, Arena, labs, arXiv, data centers: open cards | Inside a collapsed "More data" (same texts) |
| Freshness label: when the data last changed | When the source was last checked successfully (see "Updated" below) |

**Browser tab and link preview**

| Before | After |
|---|---|
| Tab title "AI Progress, Visualized" | "How Fast Is AI Improving? Live Charts \| AI Progress, Visualized" (63 characters) |
| (no description or preview) | Description: "Live charts of AI progress: how long AI can work on its own, training computing, hardest tests and what happens next if the pace continues. Updated hourly." (154 characters). Preview line: "2024: 7 minutes of work. 2026: a full work week." |

**How "Updated" works now (F6):**
- Each update job writes a small file every time it runs, whether it worked or not: `data/checks_hourly.json` and `data/checks_daily.json`.
- For each source, the file records when it was last checked and when that last worked.
- The page shows "Updated" as the last successful check. A source whose numbers did not change no longer looks old.
- "Stale" appears only when a source failed, or when its last good check is older than its limit (for example 3 hours for hourly sources).

## 7. Search engines

- **Title:** How Fast Is AI Improving? Live Charts | AI Progress, Visualized
- **Description:** see section 6.
- **Keywords:** AI progress, how fast is AI improving, AI progress chart, exponential AI growth, AGI timeline, AI capabilities over time, METR time horizon, singularity.
- **One h1** ("AI Progress, Visualized"). The section titles are phrased as people search, for example "Then and now: how fast is AI improving?".
- **FAQ ("About this page")**, the same text as the structured data:
  1. *How fast is AI improving?* The length of tasks AI agents can finish on their own grew from 7 minutes in May 2024 to 40 hours in September 2026, METR measures. That length doubles about every 110 days.
  2. *What is the AI doubling time?* About 110 days for the length of tasks AI agents finish half the time, on METR's trend (95% range 63 to 150 days). The computing used to train the biggest AI doubles about every 163 days, from Epoch AI's data.
  3. *When could AI do a month of human work?* Around 2027, if this pace continues (range Feb 2027 to Sep 2027). Trends can bend, so this is not a forecast.
  4. *How much more computing does training AI use now?* If training GPT-3 (2020) took one second, training GPT-6 Astra would take about 50 minutes: 3,000 times more computing, from Epoch AI's data.
  5. *Where does this data come from?* From METR, Epoch AI, Arena, arXiv, Hacker News and official AI lab blogs. It is fetched every hour or every day and saved with the site. No cookies, no tracking.
- **Checks** (browser check, `browser-check.json` → `staticHtml`):
  - The built HTML, read as plain text without JavaScript, contains: 7 minutes, 40 hours, A full work week, 1 second, 50 minutes, 3,000 times more computing, 95%, Every 110 days, ~2027, ~2028, ~2029, the newest milestone, and the FAQ.
  - The structured data parses as JSON (WebSite + FAQPage), and its 5 answers match the visible FAQ word for word.
  - The canonical link and og:url are `https://aiprogressvisualized.com/`. og:image is `https://aiprogressvisualized.com/og.png`, with alt text.
  - `robots.txt` allows everything and names `https://aiprogressvisualized.com/sitemap.xml`. `sitemap.xml` lists the home page.
  - Now that the site is at the root of its own domain, search engines read this robots.txt.
  - Every chart has a label for screen readers.
- **Your next step (optional):**
  1. Go to Google Search Console and add the property `https://aiprogressvisualized.com/` (URL prefix).
  2. Choose "HTML tag" and copy only the `content="…"` value.
  3. Paste it into `config/site.yaml` at `googleSiteVerification: ""` (between the quotes).
  4. Ask me to commit it, or commit it yourself. Then run `npm.cmd run publish`, wait for the deploy, and click **Verify** in Search Console.
  5. In Search Console, under **Sitemaps**, submit `sitemap.xml`.

  No account was created for you, and the site has no analytics.

## 8. Checks run

- **Tests:** `npm test` passes 70 of 70 (67 before; 3 Metaculus tests removed, new tests in `tests/v13.test.mjs`).
- **Fresh clone:** `git clone` into `tmp/clone`, then `npm ci`, `npm test` (70 pass) and `npm run build`. All worked.
- **Workflows:** the workflow test passes, and no secrets are used anywhere. The workflow changes only remove lines (the token, the catch-up box); no workflow gained permissions.
- **Browser check at 390 and 1440 px:**
  - No console errors and no sideways scrolling.
  - Only this site's own host is contacted, with no cookies.
  - Lowest text contrast is 5.5:1.
  - The countdown fits at 375 px.
  - News shows 6, then 12 after "Show more".
- **Failure drill:** with arXiv broken on purpose, the job ends failed, the papers card and counter show STALE, and the check file keeps the last good time.
- **Publish drill:** 5 of 5 pass.
- **Skeptic read:** I checked every number on the page against its data file (section 3). Fixes it led to:
  - the news rules (section 4);
  - the second "one second" sentence (section 3);
  - the chip tooltip no longer uses a jargon word;
  - a stray period in the tests' "How we know".
- **First-time phone read:**
  - *Fixed:*
    - the act titles' second line touched the first;
    - on the impact chart, model names covered each other;
    - the tests chart's time axis showed "Apr Jul Oct" with no years (now 2025, 2026);
    - the turning-point strip had no years (now 1950 … 2026);
    - every turning-point button just said "2026" (now "Nov 2026").
  - *Left as is:*
    - The "New AI research papers" box in "More data" has no day-by-day chart yet. Its history began Dec 4, and the chart appears after a few announcement days.
    - The turning-point row opens scrolled to the newest entry, so a half-visible entry at the left edge hints that it scrolls.
    - The singularity meter is labelled "just for fun" and "a toy, not a forecast".
- **Preview image:** made locally with `npm run og` (not in GitHub). When a new METR measurement changes the line, the build prints a warning to remake it.

## 9. Not in this run (later)

Not done in this run:
- extras for the custom domain (email on the domain);
- analytics (never trackers);
- an email digest;
- "then vs now" examples of model answers;
- the earlier later list (decision 70).

Real-money markets stay out permanently.

## 10. Git state

- **Start:** branch `main`. `git fetch origin` and `git pull --ff-only origin main` fast-forwarded to `5c994a9`.
- **New local commits, as "Claude", none pushed:**
  - `1f9c9d7` Remove Metaculus
  - `1ff1c34` Version 1.3 code
  - `1e2415c` Regenerated data
  - `02b5399` Docs (decisions 71–82, brief, AGENTS, prompt with the three amendments)
  - a last commit with this report, its screenshots, and two small fixes (chip tooltip wording, word-count list)
- **Not committed:** the stray file `dfds` (it looks like saved `git status` output and is not part of the project).
- `CONTINUATION_BRIEF.md` has a dated 2026-12-06 entry.
