# Continuation brief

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
