Task: AI Progress, Visualized, version 1.2 — "visual first, few words"
The project is a free, static, one-page AI progress dashboard, live at https://nuusku1234.github.io/ai-progress-visualized/ (GitHub Pages, updated by GitHub Actions). Read `AGENTS.md`, `CONTINUATION_BRIEF.md`, `DECISIONS.md` and `reports/v1.1/report.md` first. The owner is not a programmer and reads only the report.
What the owner wants now. The site's job is to shake an ordinary person awake: make them feel how fast AI is moving, grasp exponential growth, and wonder what happens next. Today the page is too text-heavy, too detailed and full of words ordinary people don't know (FLOP, H100-equivalents, TH1.1 + TH2, steady-rate scale…). Version 1.2 is visual first: big charts, big moving numbers, short plain sentences. Details stay available, but only one tap away.
What does not change: every number stays true. Drama comes from real data shown well, never from exaggeration. Visible text may be short and punchy ("Every 110 days, AI doubles how much work it can do on its own."), but it must be correct. The sourcing, dates and caveats move behind a "How we know" tap; they are not deleted. A doubter who taps should find solid ground.
Work autonomously. If an item breaks a rule below, stop that item, record why, and continue. Never work around a rule.
Setup

* Read `AGENTS.md` first. Record the branch and head commit.
* The site is live and the GitHub bot commits data to `main`. Run `git fetch origin` and `git pull --ff-only origin main`. If it cannot fast-forward, stop the whole run and report why (change nothing).
* Save this prompt as `docs/prompts/V1_2_PROMPT.md`.
* Report: `reports/v1.2/report.md`, "For the owner" first; screenshots in `reports/v1.2/`.

Standing rules (as before; never weaken them)

* Commits local, as `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`. Do not push. Fetching and fast-forward pulls are allowed.
* Forbidden: `--force`, reset, clean, rebase, stash, gc; anything outside this folder; creating, logging into or changing any account; purchases or paid plans; printing, logging, copying or committing secrets.
* Data honesty, sources, copyright, privacy and writing rules as in `AGENTS.md`. Every number on the page is computed from data files by code. Rates and "since you opened this page" counters are labelled as running at a measured rate, in plain words.
* No real-money prediction markets, ever. No AI API for scoring.
* No new dependencies unless unavoidable; pin and justify any. Still €0 a month, static, page weight under ~1.5 MB.
* Avoid editing files under `data/` by hand; regenerate them with the existing scripts, so they merge cleanly with the bot's commits.

Writing rules for this version [DECIDED]

* Visible text per card: a title of at most 8 words and one plain sentence of at most 20 words. Everything else goes into a collapsed "How we know" section (sources, dates, method, ranges, caveats).
* Words an ordinary reader knows. Not in visible text: FLOP, H100-equivalent, TH1.1/TH2, log, logarithmic, extrapolation, composite, benchmark, index, provisional, notable. Say "computing power", "AI chips", "tests", "the trend", "if this pace continues".
* Numbers rounded for humans (40 hours, 10× a year, 1.6 days); exact values in "How we know".
* Cut the total visible text of the page by at least two thirds. Report the word counts before and after.

Items, in priority order
F1. Live counters ("Right now, as you read"). Replace the "Right now" panel. The owner wants numbers that visibly move in real time. Use honest rate counters, like a world-population clock: each starts at zero when the page opens (or at a known count at midnight UTC) and grows at a rate measured from the data. Candidates (use those the data supports; choose 4–6):

* AI chips installed since you opened this page (from Epoch's yearly chip sales).
* Computing power added to the world's AI capacity today.
* New AI research papers today (from arXiv's 7-day rate; never show a weekend zero).
* Countdown: "AI's work length doubles again in about {N} days" (days, hours, minutes, seconds ticking down to the next doubling of METR's trend line from the last measurement; when it passes, roll to the next one). Labelled "if this pace continues".
* Time since the last top AI model was released (counting up, from the lab tracker).
* AI lab revenue earned since you opened this page, only if Epoch's company data supports a clear yearly figure. Each counter: big moving number, a 6–10 word label, and "How we know" with source, rate and date. Smooth animation; respect `prefers-reduced-motion` (update once a second instead). The singularity meter stays. Test: each rate recomputed by hand once; screenshots a few seconds apart showing movement.

F2. Only real advances on the impact timeline. The owner sees blog posts and random items that are not real advances. [DECIDED]

* The timeline and the "highest scores" list include only: new AI models (matched to Epoch's records), new records on tracked measures, and research results (papers, math or science results from labs or papers with strong attention). Exclude product, marketing, policy, business, finance, opinion and drama items (e.g. "3 Gemini holiday trends", "Expanding AI access for California's public servants", "Nvidia delays quarterly report"). Classify by clear published rules; record them in `DECISIONS.md`.
* Add a research-result signal so a real result without a tracked record can reach 3–4. Today's test case: "OpenAI: Smooth four-dimensional Poincaré conjecture disproved" should score at least 3.
* Show only items scoring 3 or more on the chart by default; a small toggle shows the rest. Test: today's top 20 and a sample of 20 excluded items listed in the report with the rule that decided each; your honest judgment of the misses.

F3. Visual-first rewrite of every section. Apply the writing rules to every card. Bigger charts, fewer words. Merge where it helps (e.g. the work ladder drawn as a visual staircase or bar ladder next to the task-length chart, not a list). Scale switch labels: "Real size" and "Each step ×10". Keep the page order roughly: hero → live counters → the big curves → capability and tests → impact timeline → what's next (if this pace continues, expert forecasts, famous predictions) → news and labs → milestones → footer. Test: screenshots at 390 and 1440 px of every section; word counts.
F4. One "feel the exponential" visual. A simple animated graphic near the top that makes doubling physical, e.g. a line or square that doubles with each 110-day step from May 2024 to today and then, faded and dashed, "if this pace continues" to 2028, with human-scale labels (a coffee break → a workday → a work week → a work year). Built from METR's measured points and trend. Keep it small and fast. Test: screenshot of the start and end states.
F5. Expert forecasts: links to the most credible ones. Next to the news feed, a short card "What the experts expect" with 5–7 links to the most credible public AI forecasts, each with one plain sentence in your own words and the year it was published. Balance fast and slower views. Candidates (open each, verify it exists and what it says, and keep only the credible, current ones): AI 2027 (AI Futures Project); Epoch AI's forecasts and reports; Metaculus AGI questions; Forecasting Research Institute's expert panel (LEAP); AI Impacts' survey of AI researchers; METR's time-horizon page; 80,000 Hours' review of AGI timelines. Record why each was kept or dropped. Owner-editable file. Test: link check (status codes); list in the report.
F6. News feed by impact. Rename "Breakthrough feed" to "Latest AI news". Sort by impact score, then recency. Show the top 10 that pass F2's "real advance" rule first; everything else behind "Show all news". Test: today's top 10 before and after.
F7. Catch-up milestones. The timeline stops in July 2025, which undercuts the site's message. Prepare a one-time catch-up pull request with the strongest candidates since July 2025 (impact score 5 or more, plus research results such as the Poincaré disproof if they score well), at most 10, using the existing approval checklist. Since nothing may be pushed or opened on GitHub, prepare it as a script the owner runs once (or a workflow the owner starts with "Run workflow"), and give the steps. Test: dry-run output in the report.
F8. Small fixes. Capabilities score shows at most 1–2 decimals (never "174.102260"). arXiv never shows a weekend "0" as a headline; show the last announcement day. Impact chart: score-2 dots hidden by default (F2).
F9. Background: glowing cyan chips. Replace the background with a subtle circuit-board / microchip motif in glowing cyan (chips, traces, a gentle pulse along some traces). Pure CSS/SVG, light on CPU and battery, static under `prefers-reduced-motion`, behind content with text contrast still at least 4.5:1. Keep the rest of the dark look. Test: screenshots; CPU check (no layout thrash; animation via transform/opacity only).
F10. Publish helper. Since the GitHub bot also commits to `main`, write `npm run publish` (works in Windows PowerShell): fetch; merge `origin/main` into local `main`; if only files under `data/` conflict, take GitHub's version and rerun the derive/build steps, then commit; any other conflict → stop and print plain instructions to ask for help; run `npm test`; then `git push origin main`. The agent must not run the push part; test the rest against a throwaway local copy with a fake remote. Test: dry runs with no conflict, a `data/` conflict, and a code conflict.
Not in this run (record as later): "then vs now" model output examples, email digest, everything on the earlier later list. Real-money markets stay out permanently.
Verification

* All unit tests pass (baseline: 53) plus new ones.
* Fresh clone → `npm ci` → `npm test` → `npm run build` works.
* Workflow test passes; no workflow gets new permissions unless needed for F7 (justify).
* Browser check: no console errors at 390 and 1440 px, only the site's own host contacted, no sideways scrolling, contrast ≥ 4.5:1, page weight.
* Failure drill still passes.
* Skeptic read: tap through every "How we know" once; every visible number is backed there.

Report, "For the owner" first

1. Each item in one line: done / partly / stopped, and why.
2. Screenshots of the new top of the page (phone and desktop), the live counters a few seconds apart, the doubling visual, the impact timeline, the background.
3. Visible word count before and after.
4. The live counters: each rate and its source in one plain line.
5. Impact timeline: today's top 20 and the excluded sample (F2).
6. The expert forecast links, each with why it was kept.
7. Every changed user-facing text, before and after (a table is fine; long texts may be summarized with the new text in full).
8. What the owner does next, numbered: run `npm run publish`, start the catch-up milestones, check the Actions tab.
9. Git state: commits, nothing pushed. Add a dated entry to `CONTINUATION_BRIEF.md`.
