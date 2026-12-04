# Sources

Every source the project reads. Status = result of the live run on 2026-12-04.
Fetch method: all by the scheduled GitHub Actions jobs (server side). **The visitor's browser contacts no
outside host**: it loads only this site's own files (enforced by the page's Content-Security-Policy).
User-Agent for all requests: `ai-progress-now/1.0 (static open-source dashboard; data fetcher)`.

| Source | URL fetched | Used for | License / terms | Source updates | Our fetch | Status |
|---|---|---|---|---|---|---|
| METR time horizons | https://metr.org/time-horizons/ (finds newest `/assets/benchmark_results_X_Y.yaml`) | D1 time-horizon chart, ticker, meter | CC BY 4.0, "please attribute to METR" (stated on the page) | When METR measures new models (last: model dated 2026-04-07) | Daily, 2 requests | ok |
| Epoch AI benchmark hub | https://epoch.ai/data/benchmark_data.zip | D2 ECI chart, D4 benchmark race, N2 lab models, meter | CC BY 4.0 (README in the zip; cite Epoch AI) | Several times a week | Daily, 1 request | ok |
| Epoch AI notable models | https://epoch.ai/data/notable_ai_models.csv | D3 training compute, N2 lab models | CC BY 4.0 | Weekly or more | Daily, 1 request | ok |
| Epoch AI data centers | https://epoch.ai/data/data_centers/data_centers.zip | D5 largest data centers | CC BY 4.0 | Monthly or more | Daily, 1 request | ok |
| Epoch AI chip sales | https://epoch.ai/data/ai_chip_sales.zip | D5 installed AI compute by chip designer | CC BY 4.0 | Quarterly | Daily, 1 request | ok |
| Arena leaderboard dataset | https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&config=text_style_control&split=latest&… | D6 Arena top 10 | CC BY 4.0 (dataset card); Hugging Face dataset viewer API is public, no token | About weekly | Daily, 1 request | ok |
| Metaculus | https://www.metaculus.com/api/posts/{id}/ | F1 forecast odds, F3 AGI date over time, meter part | Terms: https://www.metaculus.com/terms-of-use/ (page blocked automated reading with HTTP 403; not worked around: owner should read it). Needs a free account's API token for forecast numbers. No CORS header. Play-money (no wagering). | Continuous | Hourly, 8 requests 1.5 s apart, **only with `METACULUS_TOKEN`** | needs-token (by design) |
| Hacker News (Algolia API) | https://hn.algolia.com/api/v1/search?tags=story&numericFilters=… | N1 feed (AI stories ≥100 points) | Public API, no key; HN content links out to original sites | Continuous | Hourly, 1 request | ok |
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
| METR GitHub repository | Only raw run logs; the published YAML on metr.org is the documented source. |
| Epoch's SWE-bench Verified data | Last evaluation April 2026. |
| Anthropic, Meta, xAI, DeepSeek RSS | No working feed (404 or HTML). No scraping. |

## Free-tier limits that matter

- GitHub Actions: unlimited minutes for public repositories on standard runners. Our use ≈ 24 hourly runs × ~1.5 min + 1 daily × ~2 min + deploys ≈ 50–80 min/day.
- GitHub Pages: 1 GB site, 100 GB/month bandwidth (soft), 10 builds/hour soft limit for branch builds (we deploy with Actions artifacts; at most ~25 deploys/day).
- Hugging Face dataset viewer API: public, rate-limited per IP; we make 1 request/day.
- Hacker News Algolia API: 10,000 requests/hour per IP; we make 1/hour.
- Metaculus API: token required for forecasts; we make 8 requests/hour.
- arXiv: 1 request per 3 s; we make 2/hour.
