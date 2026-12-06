Task: AI Progress, Visualized, version 1.3 — "one story in four acts"
The project is a free, static, one-page AI progress dashboard, live at https://nuusku1234.github.io/ai-progress-visualized/ (GitHub Pages, updated by GitHub Actions). Read `AGENTS.md`, `CONTINUATION_BRIEF.md`, `DECISIONS.md` and `reports/v1.2/report.md` first. The owner is not a programmer and reads only the report.
Purpose (unchanged): shake an ordinary person awake about how fast AI is moving, using true numbers shown dramatically. Visual first, few words, details one tap away under "How we know". Every visible number stays true and computed from data; drama comes from presentation, never exaggeration.
Why this version: a visitor review of v1.2 found that multipliers like "262×" are abstract, some live counters mean nothing to normal people, the most striking part ("~2027") is buried far down, the page is long and repetitive, several cards look broken or empty, milestones stop in July 2025, and shared links have no preview. The owner approved a mockup; its layout is described in F1.
Work autonomously. If an item breaks a rule below, stop that item, record why, and continue. Never work around a rule.
Setup

* Read `AGENTS.md` first. Record the branch and head commit.
* The live GitHub bot commits data to `main`: run `git fetch origin` and `git pull --ff-only origin main`. If it cannot fast-forward, stop the whole run and report why (change nothing).
* Save this prompt as `docs/prompts/V1_3_PROMPT.md`.
* Report: `reports/v1.3/report.md`, "For the owner" first; screenshots in `reports/v1.3/`.

Standing rules (as before; never weaken them)

* Commits local, as `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`. Do not push. Fetch and fast-forward pulls are allowed.
* Forbidden: `--force`, reset, clean, rebase, stash, gc; anything outside this folder; creating, logging into or changing any account; purchases or paid plans; printing, logging, copying or committing secrets.
* Data honesty, sources, copyright, privacy and writing rules as in `AGENTS.md`, including v1.2's writing rules (titles ≤ 8 words, one visible sentence ≤ 20 words per card, banned jargon in visible text, details in "How we know").
* No real-money prediction markets, ever. No AI API for scoring.
* No new runtime dependencies unless unavoidable; pin and justify any. Still €0 a month, static, page weight under ~1.5 MB.
* Don't hand-edit files under `data/`; regenerate them with the scripts.
* The owner's PowerShell blocks `npm` scripts: in every instruction to the owner write `npm.cmd`, never `npm`.

Items, in priority order
F1. Restructure into four acts (the approved mockup). One scrolling page, top to bottom:

* Header: LIVE dot, "AI Progress, Visualized", tagline "AI is speeding up faster than our instincts can follow. Here is the real data."
* Act 1 "Then and now": three before → after cards replacing the 262× / 459× / 44× cards. Each shows an older value small and grey, a newer value huge and glowing, and a plain meaning line. Computed from data, one measurement series per card (never mixed):
   * Work AI can finish on its own: first frontier model in METR's newest series → newest (today: "May 2024, 7 minutes → Sep 2026, 40 hours", meaning "A full work week" when it is ≥ 40 h; pick the plain human unit by code).
   * Training the biggest AI: "GPT-3 (2020) = 1 second → today's biggest = {time}", meaning "{N} times more computing".
   * Hardest tests: on the most dramatic non-trivial benchmark in the data (e.g. FrontierMath tiers 1–3), its first recorded best score → latest; meaning "The test is now used up" when saturated.
* Act 2 "It keeps doubling": one large card: the doubling countdown as the centerpiece ("AI's work length doubles again in 15d 11h 02m 25s", "Every 110 days, it gets twice as long. If this pace continues."), the doubling squares beside it, and only two small counters: AI research papers so far today, and the singularity meter. Remove the "AI chips sold" counters and the "since the newest model" counter. Under it, the task-length chart with its staircase.
* Act 3 "What happens next": three big amber "if this pace continues" years from data (work month, work year, 100× today's training computing), the line "If this pace continues. Trends can bend; these are not forecasts.", then "What the experts expect" (links) beside "Famous predictions".
* Act 4 "The evidence": a row of three smaller chart cards (hardest tests, training computing, AI chips by maker), the impact timeline, then "Latest AI news" beside "Turning points" (milestones). Everything else (capability score, Arena top five, newest model per lab, arXiv paper counts, AI data centers) goes into one collapsed "More data" card at the end of Act 4, not deleted.
* Footer: first line exactly "I can't code. Everything here was made by AI." Second line: "Real public data from METR, Epoch AI, Arena, arXiv, Hacker News and AI labs. No cookies, no tracking." The rest under "How we know". Test: screenshots of each act at 390 and 1440 px; visible word count (target: below v1.2's 1,006); total page height before and after.

F2. Remove Metaculus completely. We have no access to its data. [DECIDED] Remove the "What forecasters expect" and "When will AGI arrive?" cards, the Metaculus fetcher and its schedule, `config/forecasts.yaml`, the Metaculus part of the singularity meter (keep the meter on the parts it has, and say so in its "How we know"), every `METACULUS_TOKEN` use in workflows and code, and Metaculus from the footer, `SOURCES.md` and the docs (record in `DECISIONS.md` why). Keep the plain link to the Metaculus AGI question in "What the experts expect" (a link needs no data access), unless the link list reads better without it; say which. Test: a search of the repository for "metaculus" lists only the experts link and history files; workflows still pass the workflow test.
F3. More news. "Latest AI news" shows 12 items by default: real advances first (impact order), then other AI news about models, products, research and tools, by Hacker News points and recency. Keep business, finance, drama, police and lawsuits, and opinion out of the default 12 (they stay behind "Show all news"). Each item: title, source, age. Test: today's 12 listed in the report, with why each made it.
F4. More and more recent milestones. The timeline stops in July 2025. [DECIDED] Add 8–12 hand-checked milestones from August 2025 to today, each with a date, one plain sentence and a source URL you opened (official lab post or a reputable report); unverifiable ones are dropped. Pick turning points, not every release: e.g. major new frontier models that set records across the tracked measures, the first public Mythos-class model, AI producing new mathematical or scientific results (the discrete-geometry conjecture disproof, the theoretical-physics result, the smooth 4D Poincaré disproof if confirmed), and anything comparable in the data. Change the card text to say entries are hand-checked or approved weekly. Add one visual cue that the gaps between turning points are shrinking (e.g. a time axis where recent years are visibly crowded), drawn from the dates, no extra words. The weekly approval bot stays; the one-time catch-up workflow can be removed if this makes it redundant (say which). Test: link check of every new source; the list in the report.
F5. Link preview. Add Open Graph and Twitter card tags (title, description, image, absolute URL from one config value so a future custom domain is a one-line change). Make a 1200×630 PNG preview image: dark circuit background, "AI Progress, Visualized", the line "2024: 7 minutes of work. 2026: a full work week." (values from data at build time if feasible; otherwise generated locally, committed, and regenerated by a documented command), and a rising curve. Keep it under 300 KB. Test: the image in the report; tags listed; a check that the image URL resolves in the built site.
F6. Fixes carried over.

* "Updated" shows the last successful check, not the last data change (v1.2 missed this): record it cheaply (e.g. one small status file per job), so cards never look old or turn stale when a source had nothing new; stale only when checks fail or the source itself is overdue. Explain the mechanism in the report.
* Compute chart: no repeated axis labels (today "2 × 10²⁷" appears three times); use human units or clean ticks.
* Impact timeline: numbers on the score axis, a small legend for the dot colors and hollow dots, and the top 3–5 dots labelled with names.
* Phone: the countdown must never be cut off (today its seconds clip at 375 px); the doubling squares must not start as a large empty box.
* No half-empty rows next to cards on desktop. Test: screenshots before and after for each.

Not in this run (record as later): custom domain, visitor analytics, email digest, "then vs now" model output examples, everything on the earlier later list. Real-money markets stay out permanently.
Verification

* All unit tests pass (baseline: 67) plus new ones.
* Fresh clone → `npm ci` → `npm test` → `npm run build` works.
* Workflow test passes; no workflow gains permissions.
* Browser check: no console errors at 390 and 1440 px, only the site's own host contacted, no sideways scrolling, contrast ≥ 4.5:1, page weight.
* Failure drill still passes.
* Skeptic read: every visible number backed in its "How we know".
* Read the page top to bottom as a first-time visitor on a phone and list in the report anything that still looks broken, empty or confusing.

Report, "For the owner" first

1. Each item in one line: done / partly / stopped, and why.
2. Screenshots: each act at phone and desktop width, the footer, the link preview image.
3. The before → after values and "what happens next" years with their inputs, in plain sentences.
4. Today's 12 news items and the new milestones with sources.
5. Visible word count and page height before and after.
6. Every changed user-facing text, before and after (long ones summarized, new text in full).
7. What the owner does next, numbered: `npm.cmd run publish`, then check the Actions tab, then reload the site with Ctrl + F5.
8. Git state: commits, nothing pushed. Add a dated entry to `CONTINUATION_BRIEF.md`.

---

## Amendments received during the run (2026-12-06)

1. **F7, search engines (SEO), no tracking added:** search-friendly title (under ~65 characters, keeps "How fast is AI improving"), meta description (under ~155) and keywords; one h1, h2/h3 phrased the way people search within the 8-word rule; key numbers in the static HTML at build time plus a noscript summary; a collapsed "About this page" FAQ (4–6 questions from the data) with matching JSON-LD (WebSite + FAQPage); canonical link, robots.txt and sitemap.xml from one base URL; alt text on the preview image and a label on every chart; a documented place for the Google Search Console verification tag (the owner signs up; no accounts, no analytics). Report a "Search engines" section with the owner's next step.
2. **F8, news near the top:** "Latest AI news" directly after Act 1, full width; top 6, "Show more" for the rest of the 12, then "Show all news"; compact items with the "new" badge; Turning points stays in Act 4 without half-empty rows; a small "Latest AI news" link in the header; news titles do not count toward the word budget. Screenshots of the new top at 390 and 1440 with and without "Show more"; report the new page order.
3. **Base URL:** the site's base URL is https://aiprogressvisualized.com (custom domain now live, HTTPS on). Use it as the base-URL config value for the canonical link, Open Graph tags, sitemap.xml and robots.txt.
