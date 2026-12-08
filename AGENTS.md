# AGENTS.md: how this project works

A free, static, one-page website about AI progress. GitHub Actions fetch public data on a schedule,
commit it to `data/`, build the site and publish it on GitHub Pages. No server, database, accounts,
paid APIs or trackers. Cost: €0/month.

## Layout

| Path | What it is |
|---|---|
| `site/` | The page: `index.html` (all visible text, in five categories with a sticky category bar), `styles.css`, `circuit.svg` (background), `js/` (app, formatting, trend math, ticker text, `speed.js` ladder/projections/live counters/doubling picture, `impact.js` impact formula, real-advance rules and rubric, `story.js` then-and-now, years, FAQ, structured data and turning-point strip (shared with the build), `news.js` news order and time periods, `freshness.js` "updated" and "stale" from the checks files); `og.png` + `og.json` link-preview image |
| `scripts/sources/*.mjs` | One fetcher per source. Each exports `datasets`, `getRaw(args)`, `parse(raw)` |
| `scripts/run-jobs.mjs` | Runs a group of fetchers (`hourly`, `daily`, `all`) then `derive.mjs` |
| `scripts/derive.mjs` | Builds feed, the news archive (`news.json`, a year, for the time periods), lab releases, milestones, predictions, meter and the impact timeline (`scripts/lib/impact.mjs`) from other data files |
| `scripts/impact-backfill.mjs` | One-time: fetches about 12 months of Hacker News and lab-feed news into `data/impact_history.json`, then derives |
| `scripts/build.mjs` | Copies `site/` + `data/` + ECharts into `dist/`; writes key numbers, FAQ, structured data, `robots.txt` and `sitemap.xml` into the page from `config/site.yaml` (`scripts/lib/static-page.mjs`) |
| `scripts/lib/checks.mjs` | Writes `data/checks_hourly.json` / `data/checks_daily.json`: when each source was last checked and last worked |
| `scripts/og-image.mjs` | `npm run og`: remakes `site/og.png` (link preview) from the data; run locally when the build warns |
| `scripts/milestone-bot.mjs` | Weekly: opens a pull request whose description is a task list of milestone candidates (`--dry-run --catchup` previews the old catch-up locally; it is no longer offered in GitHub) |
| `scripts/milestone-merge.mjs` | On merge of that pull request: adds the ticked candidates to `content/milestones.yaml`, comments on the pull request |
| `scripts/commit-data.sh` | Used by workflows: commit `data/` only if it changed, then push |
| `scripts/publish.mjs` | `npm run publish`: the owner's way to send local commits to GitHub safely (merges the bot's data first) |
| `scripts/word-count.mjs` | `npm run words`: visible words and writing rules |
| `config/*.yaml` | Owner-editable settings: site title, search texts, base URL (`https://aiprogressvisualized.com/`) and Search Console tag, labs, feed, benchmarks, bot |
| `content/*.yaml` | Hand-checked lists: milestones, famous predictions, expert forecasts (every entry has a source URL and date) |
| `schema/` | JSON Schemas every data file must pass |
| `data/` | Fetched data (committed). Shared header: `dataset, source, sourceUrl, license, fetchedAt, dataAsOf, status, note, staleAfterHours, data` |
| `tests/` | `node:test` unit tests; `tests/fixtures/` holds raw samples of every source |
| `.github/workflows/` | `update-hourly`, `update-daily`, `weekly-milestones`, `milestone-approval`, `deploy` |

## Commands

```
npm ci                      # install (exact versions from package-lock.json)
npm test                    # unit tests, offline
npm run data:fixtures       # run every fetcher on saved samples into tmp/fixture-data
npm run data:all            # fetch every source live into data/
npm run build               # build dist/ from data/
npm run serve               # http://localhost:4173
npm run bot:dry-run         # preview the milestone pull request (add --fixtures for offline; --catchup for the one-time catch-up)
node scripts/milestone-merge.mjs --dry-run --body <description.md> --candidates <file.yaml>   # preview what merging adds
npm run check:links         # check every link in content/ and config/labs.yaml (--out file)
npm run check:browser       # Playwright: console errors, screenshots, weight, hosts, CPU, contrast, category bands and bar, news periods (--report-dir reports/v1.4)
npm run words               # visible word count and writing-rule check (titles <= 8 words, sentences <= 20, banned words; news headlines not counted)
npm run og                  # remake site/og.png, the link-preview image (local only; Edge via Playwright)
npm run shots               # fix screenshots: node scripts/compare-shots.mjs --dist dist --prefix after
npm run publish             # owner: fetch, merge GitHub's main, settle data-only conflicts, test, build, push (--no-push to stop before pushing)
node scripts/publish-drill.mjs   # test npm run publish on throwaway copies with a fake remote (never pushes)
node scripts/impact-backfill.mjs [--fixtures --out dir]   # one-time impact backfill (already done 2026-12-05)
```

Any fetcher alone: `node scripts/sources/arxiv.mjs [--fixtures] [--out dir]`.

## Rules (short)

- Every number on the page comes from a fetched file (the build also writes the key ones into the HTML, from the same code). Never type numbers in. Derived numbers (multipliers, years, ratios, impact scores) are computed by code from the data files. Trend estimates are labelled as such and shown next to the last real measurement and its date. A measurement over 90 days old is the big number itself ("last measured"); its estimate is one small line.
- METR: only the newest series (now TH1.1 + TH2) drives the trend, ticker and meter; older series are drawn apart, never mixed.
- Hand-made lists: only entries whose source URL was opened and checked. Record `checked:` date.
- Sources: official APIs, published CSV/JSON/RSS only. No scraping behind logins, no getting around blocks, rate limits or CORS. arXiv: at most one request per 3 seconds. Record every source in `SOURCES.md`.
- Feed: title, source, date, link only. No article text or images.
- No cookies, trackers, ads, third-party fonts or embeds. The one exception: Cloudflare Web Analytics (cookieless, anonymous visit counts; decision 95), whose script loads from `static.cloudflareinsights.com` and reports to `cloudflareinsights.com`. Otherwise the visitor's browser loads only this site's own files. `localStorage` only for "new since last visit", the chart-scale choice and the news period, in try/catch.
- Play-money forecasting only. No real-money markets (not even "playful" or "hypothetical"), and no names, links or logos of betting sites anywhere. Permanent.
- No secrets. The project uses none (Metaculus and its token were removed in version 1.3). Never add one to code, logs, data or the site.
- A failing source keeps its last good data, gets status `stale`, and the workflow ends failed so GitHub emails the owner.
- Exact dependency versions; few dependencies; nothing installed globally.
- Plain words, American spelling, no hype. On the page (version 1.2): card title at most 8 words, one sentence at most 20 words, details in a collapsed "How we know"; no FLOP, H100-equivalent, TH1.1/TH2, log, logarithmic, extrapolation, composite, benchmark, index, provisional or notable in visible text (`npm run words`).
- Record every lasting choice in `DECISIONS.md` (dated, with reason). Keep `CONTINUATION_BRIEF.md` current.
- Git: small local commits as `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`. Never force, reset, clean, rebase, stash or gc. Do not push.
