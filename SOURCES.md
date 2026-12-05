# Sources

Every source the project reads. Status = result of the live run on 2026-12-04 (Metaculus and the impact backfill: 2026-12-05, version 1.1).
The impact timeline (version 1.1) fetches nothing of its own: it scores from the data files below.
Fetch method: all by the scheduled GitHub Actions jobs (server side). **The visitor's browser contacts no
outside host**: it loads only this site's own files (enforced by the page's Content-Security-Policy).
User-Agent for all requests: `ai-progress-visualized/1.1 (static open-source dashboard; data fetcher)`.

| Source | URL fetched | Used for | License / terms | Source updates | Our fetch | Status |
|---|---|---|---|---|---|---|
| METR Q4 2026 capability update (newest series, TH1.1 + TH2) | https://metr.org/assets/images/q4-2026-capability-update/cad6b5d98261f80c.json (the "Download data (JSON)" file of Figure 10 in https://metr.org/blog/2026-11-20-q4-2026-capability-update/) | D1 trend line, task-length ticker, meter | No license stated on the post; we attribute METR and link the post. (METR's time-horizons page data is CC BY 4.0.) | Quarterly capability updates (this one 2026-11-20; newest model GPT-6 Astra, released 2026-09-03) | Daily, 1 request | ok (added in fix run 1) |
| METR time horizons (earlier series, Time Horizon 1.1 and 1.0) | https://metr.org/time-horizons/ (finds newest `/assets/benchmark_results_X_Y.yaml`) | D1 chart, drawn as a separate series, not in the trend | CC BY 4.0, "please attribute to METR" (stated on the page) | Page says "no longer actively updated" (last updated 2026-09-08; newest model dated 2026-04-07) | Daily, 2 requests | ok |
| Epoch AI benchmark hub | https://epoch.ai/data/benchmark_data.zip | D2 ECI chart, D4 benchmark race, N2 lab models, meter | CC BY 4.0 (README in the zip; cite Epoch AI) | Several times a week | Daily, 1 request | ok |
| Epoch AI notable models | https://epoch.ai/data/notable_ai_models.csv | D3 training compute, N2 lab models | CC BY 4.0 | Weekly or more | Daily, 1 request | ok |
| Epoch AI data centers | https://epoch.ai/data/data_centers/data_centers.zip | D5 largest data centers | CC BY 4.0 | Monthly or more | Daily, 1 request | ok |
| Epoch AI chip sales | https://epoch.ai/data/ai_chip_sales.zip | D5 installed AI compute by chip designer | CC BY 4.0 | Quarterly | Daily, 1 request | ok |
| Arena leaderboard dataset | https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&config=text_style_control&split=latest&… | D6 Arena top 10 | CC BY 4.0 (dataset card); Hugging Face dataset viewer API is public, no token | About weekly | Daily, 1 request | ok |
| Metaculus | https://www.metaculus.com/api/posts/{id}/ (header `Authorization: Token …`) | F1 forecast odds, F3 AGI date over time, meter part | Terms: https://www.metaculus.com/terms-of-use/ (no use for AI training; commercial use needs an agreement). API tiers (https://www.metaculus.com/api/): Restricted (default for a new token: question details, **no community forecasts**), Bot Benchmarking and Unrestricted (granted on request through the Data Needs Form on that page, or api-requests@metaculus.com; non-commercial and hobbyist use is asked for the same way). Unauthenticated requests get HTTP 403. No CORS header. Play-money (no wagering). | Continuous | Hourly, 9 requests 1.5 s apart, **only with `METACULUS_TOKEN`** | needs-access (2026-12-05: token works, Restricted tier; all 9 questions open, forecasts hidden) |
| Hacker News (Algolia API) | https://hn.algolia.com/api/v1/search?tags=story&numericFilters=… | N1 feed (AI stories ≥100 points) | Public API, no key; HN content links out to original sites | Continuous | Hourly, 1 request | ok |
| Hacker News (Algolia API), one-time backfill | https://hn.algolia.com/api/v1/search?tags=story&numericFilters=created_at_i>=…,created_at_i<…,points>=100&hitsPerPage=1000 | E6 impact timeline, the 12 months before version 1.1 | As above; limit 10,000 requests an hour per IP | Continuous | Once (`node scripts/impact-backfill.mjs`): 53 requests, 1 s apart, then lab feeds once each | ok (2026-12-05: every week complete) |
| OpenAI news RSS | https://openai.com/news/rss.xml | N1 feed, N2 latest post | Public RSS; titles + links only | Several per week | Hourly | ok |
| Google DeepMind blog RSS | https://deepmind.google/blog/rss.xml | N1, N2 | Public RSS | Weekly | Hourly | ok |
| Google AI blog RSS | https://blog.google/technology/ai/rss/ | N1, N2 (Google) | Public RSS | Several per week | Hourly | ok |
| Google Research blog RSS | https://research.google/blog/rss/ | N1 | Public RSS | Weekly | Hourly | ok |
| Mistral AI news RSS | https://mistral.ai/news/rss | N1, N2 | Public RSS | Monthly | Hourly | ok |
| Hugging Face blog RSS | https://huggingface.co/blog/feed.xml | N1 | Public RSS | Several per week | Hourly | ok |
| arXiv RSS | https://rss.arxiv.org/rss/cs.AI+cs.LG+cs.CL | N3 papers announced today | Metadata CC0; arXiv API terms: max 1 request per 3 s, acknowledge "Thank you to arXiv for use of its open access interoperability" (in page footer) | Daily (Sun–Thu nights US time) | Hourly, 1 request | ok |
| arXiv API | https://export.arxiv.org/api/query?search_query=…&max_results=1 | N3 papers this week | As above | Continuous | Hourly, 1 request 3.5 s after the RSS | ok (after fix: `max_results=0` returns HTTP 500) |
| Hand-checked: milestones | 24 URLs in `content/milestones.yaml` (Wikipedia, arXiv, lab pages, nobelprize.org, METR) | N4 timeline | Links only, own-words sentences | Weekly bot proposes additions | Link check (`npm run check:links`) | all opened and checked 2026-12-04 |
| Hand-checked: famous predictions | 12 URLs in `content/predictions.yaml` | F4 predictions | Links only, own-words summaries | By hand | Link check | all opened and checked 2026-12-04 |
| Hand-checked: expert forecasts (version 1.2) | 5 URLs in `content/experts.yaml`: ai-2027.com, leap.forecastingresearch.org, metaculus.com/questions/5121, aiimpacts.org (ESPAI 2024 paper PDF), 80000hours.org | F5 "What the experts expect" card | Links only, own-words sentences | By hand (owner-editable) | Link check | all opened and checked 2026-12-05; Metaculus answers scripts with HTTP 403 (Cloudflare), the question is confirmed through the Metaculus API |

## Lab pages without a feed (link only, nothing fetched)

Anthropic https://www.anthropic.com/news · Meta https://ai.meta.com/blog/ · xAI https://x.ai/news · DeepSeek https://api-docs.deepseek.com/ (news posts in the sidebar) · Qwen https://qwen.ai/research.
Their models still appear in N2 through Epoch's lists.

## Checked and not used

| Source | Why not |
|---|---|
| Manifold Markets | Runs prize drawings in real USDC and sells Mana for USDC/crypto (About page; Terms §6.9). Breaks the play-money-only rule. |
| Polymarket, Kalshi and any real-money market | Ruled out by the brief. Not named or linked on the page. |
| GitHub Models (milestone bot summaries) | Retired 2026-07-30 (GitHub docs). Bot works without it. |
| Microsoft AI blog feed | Feed returns HTTP 410 (gone). |
| Qwen blog feed | Last post 2025; not current. |
| METR GitHub repository (github.com/METR/eval-analysis-public) | Analysis code and report configs only; last change 2026-03-06 (Time Horizon 1.1). No TH2 data. Checked 2026-12-04 (fix run 1). |
| Epoch AI's METR mirror (`metr_time_horizons_external.csv` in Epoch's benchmark zip) | Same Time Horizon 1.1 data as METR's YAML (newest model dated 2026-04-07); no TH2 values. Checked 2026-12-04 (fix run 1). |
| Epoch's SWE-bench Verified data | Last evaluation April 2026. |
| Anthropic, Meta, xAI, DeepSeek RSS | No working feed (404 or HTML). No scraping. |
| Epoch AI GATE model (expert forecasts, version 1.2) | Epoch says the model's outputs are not its own forecasts. Checked 2026-12-05. |
| Epoch AI trends pages (expert forecasts, version 1.2) | The same Epoch data this page already charts. |
| METR time-horizons page (expert forecasts, version 1.2) | Says it is no longer actively updated; its data is already on the page. |
| Epoch AI company data (lab revenue counter, version 1.2) | Not fetched; would be a new source. On the later list. |

## Free-tier limits that matter

- GitHub Actions: unlimited minutes for public repositories on standard runners. Our use ≈ 24 hourly runs × ~1.5 min + 1 daily × ~2 min + deploys ≈ 50–80 min/day.
- GitHub Pages: 1 GB site, 100 GB/month bandwidth (soft), 10 builds/hour soft limit for branch builds (we deploy with Actions artifacts; at most ~25 deploys/day).
- Hugging Face dataset viewer API: public, rate-limited per IP; we make 1 request/day.
- Hacker News Algolia API: 10,000 requests/hour per IP; we make 1/hour.
- Metaculus API: token required, and a tier that includes forecasts (granted by Metaculus on request); we make 9 requests/hour (one per question).
- arXiv: 1 request per 3 s; we make 2/hour.
