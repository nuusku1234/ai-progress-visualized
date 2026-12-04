# Continuation brief

Updated 2026-12-04, end of version 1. Read `AGENTS.md` first (layout, commands, rules), then `DECISIONS.md`.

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
5. Later list (not started): real-money markets (ruled out for now), cost of intelligence, AI money, open vs closed gap, US vs China, stock signals, Hugging Face trending, AI summaries on every feed item, weekly archive, RSS out, chart detail pages, custom domain, Cloudflare Worker, monetization.

## Gotchas

- arXiv API fails on `max_results=0`; keep `max_results=1`. Keep ≥3 s between arXiv requests.
- Pushes made with `GITHUB_TOKEN` do not trigger other workflows: that is why data workflows call `deploy.yml` directly.
- Fixture runs write to `tmp/fixture-data/`, never `data/`, unless `--out` says so.
- `npm run check:browser` uses the installed Microsoft Edge (`PW_CHANNEL=chromium` for Playwright's Chromium).
- Failure drill: `node scripts/run-jobs.mjs hourly --fixtures --break arxiv --out tmp/drill-data`.
