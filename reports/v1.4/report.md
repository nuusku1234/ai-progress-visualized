# Version 1.4 report: clear categories, live again

## For the owner

The page is now **five clear categories** in one long scroll. Each opens with a big colored band:

1. **01 · The big picture**
2. **02 · Latest advances**
3. **03 · What AI can do**
4. **04 · Computing power and chips**
5. **05 · What happens next**

A bar under the header stays at the top while you scroll. It shows the five names, lights up the one you are in, and jumps to any of them. The **ticking numbers are back** in a strip of four. **News has time buttons**, from "Last hour" to "Year". The collapsed "More data" box is gone; everything in it now sits in its category.

All checks pass. Nothing has been sent to GitHub yet.

**What you do next:**

1. In PowerShell, in the project folder, run:
   ```powershell
   npm.cmd run publish
   ```
   This sends the 6 new local commits to GitHub safely. It merges the bot's newest data first.
2. Open the repository's **Actions** tab on GitHub. Wait until "Deploy site" shows a green check (a few minutes).
3. Open https://aiprogressvisualized.com/ and press **Ctrl + F5** to reload without the old cached copy.

**Good to know:**

- On quiet days, such as today (Sunday), **"Today" can be empty**. The news card then says "Nothing new today yet." and offers a "Show 7 days" button.
- Your choice of period is remembered in your browser, so you only need to switch once.
- The page is longer than before, because no card is hidden behind "More data" any more. It has fewer words than version 1.3 with that box open. See section 4.

## 1. Items, one line each

| Item | Result |
|---|---|
| G1 Five categories | **Done.** Five bands, each with a large number and title, an outline icon, one sentence and its own color. There is a sticky bar ("Big picture · Advances · Abilities · Computing · Next"); on phones it scrolls sideways. "More data" is removed. The header's "Latest AI news" link still lands on the news card, just below the bar. The FAQ and structured data still match, and the key numbers are still in the HTML. |
| G2 Live strip | **Done.** Four numbers: chips since you opened the page, papers so far today, the countdown and the singularity meter. Each has a label of 6–10 words and its own "How we know". **The countdown is in the strip** (the widest cell), with the doubling squares just below as "It keeps doubling". With reduced motion, the numbers update once a second. Everything fits at 375 px. |
| G3 News by time period | **Done.** Buttons: Last hour · Today · 7 days · 30 days · 3 months · Year, with Today as the default. The first three list the newest first, with real advances marked; the longer ones list the biggest events first. The same stories are left out as in version 1.3. Empty periods say so. "Show more" and "Show all news" still work, and the choice is remembered. "Year" is labelled honestly: older small stories are not kept (section 3). |
| G4 Visual polish | **Done, with one miss on words.** Charts are large and no row is half empty. The circuit background, glow and dark style are kept. Visible words are 982 (version 1.3: 811 with "More data" closed, 1,029 with it open). That is +21% against the closed count. The page is taller (section 4). |
| Not in this run | Recorded as later (decision 94): an "AI and jobs / economics" category with its own paper-colored theme and "context, not cause" framing, an email digest, analytics, and the earlier later list. |

Two small wording choices:
- **"AI chips sold", not "installed".** Epoch AI counts chips sold. When they were installed is not in the data, so "installed" would claim more than we know (decision 87).
- **"Today" means the last 24 hours.** "Since midnight" would empty the list every night in some time zone (decision 89).

## 2. Screenshots

All are in `reports/v1.4/`.

| What | Phone (390 px) | Computer (1440 px) |
|---|---|---|
| Divider 01 · The big picture | `divider-cat-big-390.png` | `divider-cat-big-1440.png` |
| Divider 02 · Latest advances | `divider-cat-advances-390.png` | `divider-cat-advances-1440.png` |
| Divider 03 · What AI can do | `divider-cat-abilities-390.png` | `divider-cat-abilities-1440.png` |
| Divider 04 · Computing power and chips | `divider-cat-computing-390.png` | `divider-cat-computing-1440.png` |
| Divider 05 · What happens next | `divider-cat-next-390.png` | `divider-cat-next-1440.png` |
| Sticky bar at the top | `catbar-390-top.png` | `catbar-1440-top.png` |
| Sticky bar inside "What AI can do" (lit: 03 Abilities) | `catbar-390-abilities.png` | `catbar-1440-abilities.png` |
| Live strip, then 3 seconds later | `strip-390-a.png`, `strip-390-b.png` | `strip-1440-a.png`, `strip-1440-b.png` |
| Live strip at 375 px | `strip-375.png` | |
| News, "Today" (empty today) | `news-today-390.png` | `news-today-1440.png` |
| News, "30 days" | `news-30days-390.png` | `news-30days-1440.png` |
| Whole page | `after-full-390.png` (before: `before-full-390.png`) | `after-full-1440.png` (before: `before-full-1440.png`) |
| Each category in full | `section-cat-*-390.png` | `section-cat-*-1440.png` |

**The strip moving:** 3 seconds apart, the chips went from 0 to 2 and the countdown went from 15d 06h 05m 03s to 15d 06h 04m 59s (phone). Papers stayed at 228, because at today's pace (322 a day) one arrives about every 4.5 minutes; its bar fills toward the next one. The meter does not tick, because it is a measurement.

**Page order** (top to bottom):

- Header, with the "Latest AI news" link
- Sticky category bar
- **01 · The big picture:** then and now (work, training, hardest tests); live strip; "It keeps doubling" (the squares)
- **02 · Latest advances:** Latest AI news; the biggest advances this year (impact chart); turning points; newest model from each lab; new AI research papers
- **03 · What AI can do:** how long a task AI can finish alone (chart and staircase); the hardest tests; one score for overall AI ability; which AI people prefer
- **04 · Computing power and chips:** computing power used to train AI; AI chips sold, by maker; largest AI data centers
- **05 · What happens next:** if this pace continues (the years); famous predictions; what the experts expect
- Footer, with "About this page"

**Strongest chart first:**
- Categories 3 and 4 open with their strongest charts: work length, and training computing.
- Category 2 opens with the news, because the brief puts it first and it is what changes every hour. The impact chart comes right after it.
- Category 1 opens with the three then-and-now cards, as the brief asks.
- Category 5 opens with the three big years, then the predictions chart.

## 3. News today, by period, and how far back it reaches

These were computed on 2026-12-06 at 17:01 UTC (a Sunday). A number in brackets is a real advance's impact score.

**How far back the history reaches:**
- Every headline: from **2026-09-08** (about 90 days). This includes Hacker News AI stories with 100+ points and lab blog posts.
- Older than that: only stories that **scored 2 or more**. They are kept for a year, from 2025-12-06.
- The page therefore says under "Year": "Before Sep 8, 2026, only stories scoring 2 or more are kept."
- 30 days and 3 months are complete.
- The archive (`data/news.json`) holds 1,421 entries: 889 from Hacker News, 453 lab posts and 79 records from Epoch AI.

**Last hour:** empty. The page says "Nothing new in the last hour yet."

**Today (last 24 hours):** empty in the main list. The page says "Nothing new today yet." and offers "Show 7 days". "Show other news (3)" shows three left-out stories:
- "I gave Claude a $100 drone and some instructions" (left out as money; really a hobby story, a word-rule mistake)
- "Brazil Sends Google the Bill for YouTube's Fake AI Doctors" (business)
- "Anthropic is not living up to its ideals" (opinion)

**7 days** (newest first):
1. Mistral Vibe: The coding agent for chonky codebases (mistral.ai)
2. AI-Driven Scam Economy: Persuasion Knowledge, Consumer Vulnerability Empowerment (journals.sagepub.com)
3. Reinforcement Learning from Verifiable Rewards (eBook) (rlvrbook.com)
4. OpenAI mcpfs: MCP Filesystem Tools (github.com)
5. Joint statement from OpenAI and Anthropic on recent advances in cryptography (OpenAI)

The newest first is by design for short periods. The real advance "Poincaré conjecture disproved" [3] is 6th.

**30 days** (biggest first):
1. [5] Claude Fable 5.2 and Mythos 5.2 (anthropic.com, Nov 9)
2. [4] GPT-6 models demonstrate intrinsic protein-design capabilities (OpenAI, Nov 24)
3. [4] Gemini 4 Carbon is now available (Google DeepMind, Nov 10)
4. [3] OpenAI: Smooth four-dimensional Poincaré conjecture disproved [pdf] (github.com, Dec 5)
5. [3] GPT 6.2 Astra Solves a Historical Mystery (generativehistory.substack.com, Nov 25)

**3 months:**
1. [5] Claude Fable 5.2 and Mythos 5.2 (anthropic.com, Nov 9)
2. [4] GPT-6 models demonstrate intrinsic protein-design capabilities (OpenAI, Nov 24)
3. [4] Gemini 4 Carbon is now available (Google DeepMind, Nov 10)
4. [4] Le Chonk: Built for Coders, Trusted by Defenders. (Mistral AI, Oct 29)
5. [4] Using thousands of AI agents to uncover new leads in biological data (OpenAI, Oct 21)

**Year** (labelled: before Sep 8, 2026 only stories scoring 2 or more):
1. [6] GPT-6 Astra: A new generation of intelligence (OpenAI, Sep 3)
2. [5] Claude Fable 5.2 and Mythos 5.2 (anthropic.com, Nov 9)
3. [5] Claude Fable 5.1 (Anthropic) (Epoch AI records, Sep 1)
4. [5] Claude Opus 5 (Anthropic) (Epoch AI records, Jul 24)
5. [5] Claude Fable 5 (Anthropic) (Epoch AI records, Jun 9)

## 4. Words and page height

| | Version 1.3 | Version 1.4 |
|---|---|---|
| Visible words (`npm run words`, news headlines not counted) | 811 ("More data" closed); 1,029 with it open | 982 |
| Page height, phone 390 px | 9,043 px | 12,164 px |
| Page height, computer 1440 px | 5,302 px | 8,251 px |
| Page weight (sent, compressed) | 358 KB | 466 KB (30 requests, all from this site) |

**Words:** the brief allowed about +10%. Against version 1.3 as it opened (811), this is +21%.
- The like-for-like comparison is version 1.3 with "More data" opened (1,029). Those cards are now always shown, so 982 is 4% fewer.
- The new words are the five category sentences, the bar labels and the strip labels.
- I trimmed what I could without losing clarity: shorter band sentences and news leads, and turning points showing the newest 12.

**Height:** the page is taller because nothing is collapsed any more, and each band adds space.

**Weight:** grew by the news archive, about 110 KB compressed. It is far under the 1.5 MB limit.

## 5. Changed visible texts (before → after)

| Where | Before | After |
|---|---|---|
| Section titles | "Then and now: how fast is AI improving?" | Band "01 · The big picture", sentence "How far AI has come, and how fast."; the old title stays as a small heading above the three cards |
| | "It keeps doubling: the AI doubling time" | Card title "It keeps doubling" (inside 01) |
| | "What happens next if this pace continues?" | Band "05 · What happens next", sentence "Where today's trends point, and what people expect." |
| | "The evidence: AI progress charts" | Removed; the cards moved into bands 02, 03 and 04 |
| | — | Band "02 · Latest advances", sentence "News, the biggest steps and turning points." |
| | — | Band "03 · What AI can do", sentence "How long AI works alone, and how well." |
| | — | Band "04 · Computing power and chips", sentence "The machines behind AI, and their growth." |
| Collapsed box | "More data" / "Ability score, top AI, newest models, papers, data centers" | Removed; each card is in its category |
| Category bar | — | "01 Big picture · 02 Advances · 03 Abilities · 04 Computing · 05 Next" |
| Countdown | "AI’s work length doubles again in" (above the number) | "until AI's work length doubles again" (below the number), tag "if this pace continues" |
| Chips counter | (removed in version 1.3) | "AI chips sold since you opened this page", tag "at last year's pace" |
| Papers counter | "AI research papers so far today" | "New AI research papers so far today" (6 words, as the brief asks) |
| Meter | unchanged | "How close to the singularity? Just for fun", tag "a toy, not a forecast" |
| News card lead | "Real advances first, then other AI news." | "Newest first. Numbers mark real advances." (Last hour, Today, 7 days) / "Biggest events first, by impact score." (30 days, 3 months, Year) |
| News period buttons | — | "Last hour · Today · 7 days · 30 days · 3 months · Year" |
| News, empty period | — | "Nothing new in the last hour yet." / "Nothing new today yet." / "Nothing new in the last 7 days." / "Nothing in the last 30 days." (etc.), with a "Show 7 days" style button |
| News, left-out stories under an empty period | — | "Show other news (N)" (otherwise still "Show all news (N more)") |
| News, Year | — | "Before Sep 8, 2026, only stories scoring 2 or more are kept." |
| News "How we know" | — | Adds what each period means, that "Today" is the last 24 hours, how far back the history reaches, and that the choice is remembered |
| Years card | "If this pace continues. Trends can bend; these are not forecasts." | Title "If this pace continues", sentence "Trends can bend; these are not forecasts." |
| Turning points | all buttons in one row | the newest 12, plus a "23 earlier" button at the left that brings back the rest |
| Research papers | "A day-by-day chart appears here once a few announcement days have been recorded." | "A daily chart appears after a few more days." |
| Data centers | a table | bars with names and amounts, note "Computing power, in top Nvidia chips"; the table is in "How we know" |
| Famous predictions chart | "now" label at the bottom (touched "2020") | "now" label at the top |
| Footer privacy | "…to remember your chart choice…" | "…to remember your chart and news choices…" |

## 6. Checks run

- **Tests:** `npm test` passes 81 of 81. That is 70 before, plus 11 new ones in `tests/v14.test.mjs`. They cover the periods, ordering, empty texts, one entry per event, the coverage note, the archive builder, the newest-12 turning points, the five categories in order, the strip labels and the chips pace.
- **Fresh clone:** `git clone` into `tmp/clone14`, then `npm ci`, `npm test` (81 pass) and `npm run build`. All worked.
- **Workflows:** nothing under `.github/` changed in this run, so no workflow gained permissions. The workflow test passes as part of `npm test`.
- **Browser check** (`node scripts/browser-check.mjs --drill-dist tmp/v14-dist-drill --report-dir reports/v1.4`), at 390 and 1440 px. All passed:
  - no console errors, no sideways scrolling;
  - only this site's own host is contacted, with no cookies;
  - page weight 466 KB;
  - lowest text contrast 5.5:1 on the background and 5.8:1 in cards;
  - band text at least 6.8:1, worst case against the brightest pixel;
  - the bar sticks at the top and lights "03 Abilities" inside that category;
  - clicking "Next" lands on band 05 just below the bar, and the header news link lands on the news card;
  - the strip fits at 375 px;
  - news: default "Today", 30 days shows 6 then 12 after "Show more", "Show all news" appears, the Year note shows, and the chosen period survives a reload;
  - the key numbers are in the HTML without JavaScript, and the FAQ matches the structured data.
- **Failure drill:** with arXiv broken on purpose, the job ends failed (exit 1), arXiv gets status `stale`, and both the papers card and its strip cell show STALE (`stale-state.png`, `stale-counter.png`).
- **Publish drill:** 5 of 5 pass (`node scripts/publish-drill.mjs`, never pushes).
- **Word rules** (`npm run words`): all strip labels are 6–10 words. No title is over 8 words, no sentence over 20, and no banned word appears.

**First-time read on a phone:**

*Fixed:*
- "Nothing new today yet." sat next to "Show all news (3 more)", which sounds like a contradiction. Under an empty period, the button now says "Show other news (3)".
- In "Famous predictions", the "now" label overlapped the year 2020. It is now at the top of the line.
- (Earlier in the run) The big ghost number behind a band's title overlapped the title on phones. It is now smaller and sits higher.
- (Earlier in the run) Long card screenshots were partly covered by the sticky bar. Screenshots now hide the bar.

*Left as is:*
- The chips counter starts at 0 and adds about 1 every 1.6 seconds. It looks slow for the first second; the bar shows it moving.
- "Training the biggest AI" says GPT-3 = 1 second → 50 minutes today. The compute card says 2012 = 1 second → 50 years today. Both are labelled with their start year, and both were in version 1.3.
- The 7-day list is mostly small news, because short periods are newest first by design. Real advances in it carry their score.
- In "Real size", old models lie flat at zero on the compute chart. "Each step ×10" shows them. This is unchanged.
- The doubling squares take most of a phone screen. That is intended; it is the picture of doubling.

## 7. Decisions recorded

`DECISIONS.md` 83–94 (2026-12-06) cover:
- the five categories and their order;
- the accent colors;
- the sticky bar;
- the strip, with the countdown placed in it;
- "sold" instead of "installed";
- the news archive and the periods, with "Today" = 24 hours;
- honest coverage;
- the newest-12 turning points;
- data-center bars;
- the word count;
- the later list.

`AGENTS.md`, `SOURCES.md` (Hacker News row: also used for the news periods, no extra requests) and `CONTINUATION_BRIEF.md` (dated entry) are updated. `package.json` version is 1.4.0.

## 8. Git state

- **Start:** branch `main` at `6366310`. `git fetch origin` and `git pull --ff-only origin main` fast-forwarded to `88a8678`.
- **New local commits, as "Claude", none pushed:**
  - `b61472a` Version 1.4 prompt
  - `9c1cc8e` News archive for time periods (`data/news.json`, derive step, schema)
  - `0ae9af8` Five categories with bands and a sticky bar, live strip, news by time period
  - `810d22a` Browser check for version 1.4
  - `9bfdeb7` Docs for version 1.4 (decisions 83–94, brief, AGENTS, sources)
  - a last commit with this report, its screenshots, and the two phone-read fixes (empty-period button, "now" label)
- **Not committed:** the stray file `dfds` (it looks like saved `git status` output and is not part of the project).
