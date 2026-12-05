// Version 1.2, F2 and F6: only real advances on the impact timeline; research-result signal; news by impact.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IMPACT, MAX_TOTAL, classifyItem, scoreSignals, attentionPoints } from '../site/js/impact.js';
import { scoreImpact, upgradeFinal } from '../scripts/lib/impact.mjs';
import { buildFeed } from '../scripts/derive.mjs';

const news = (title, url, extra = {}) => classifyItem({ kind: 'news', title, url, nowYear: 2026, ...extra });

test("the owner's examples are excluded, each by a published rule", () => {
  assert.equal(news('3 Gemini holiday trends — and prompts to try', 'https://blog.google/x', { labPost: true }).category, 'product');
  assert.equal(news('Expanding AI access for California’s public servants', 'https://openai.com/index/x', { labPost: true }).category, 'policy');
  assert.equal(news('Nvidia Delays Quarterly Report Due to Material Weaknesses in Internal Controls', 'https://www.wsj.com/x').category, 'finance');
  assert.equal(news('OpenAI might have stolen another major proof', 'https://twitter.com/x').category, 'drama', 'an exclusion word wins over "proof"');
  assert.equal(news('Did AI rediscover a cryptographic attack NSA had known since 2015?', 'https://x.test/').category, 'opinion');
  assert.equal(news('A Mathematical Framework for Transformer Circuits (2021)', 'https://x.test/').category, 'old');
  assert.equal(news('Commitment tuning: Training reasoning models', 'https://huggingface.co/blog/x', { labPost: true }).category, 'other');
  assert.equal(classifyItem({ kind: 'model', title: 'GPT-6 Astra' }).category, 'model');
});

test('research results: a stated result, a science topic from a lab, or a much-discussed paper', () => {
  const p = news('OpenAI: Smooth four-dimensional Poincaré conjecture disproved [pdf]', 'https://github.com/openai/math/blob/main/preprints/x/paper.pdf');
  assert.deepEqual([p.real, p.category, p.primary], [true, 'research', true]);
  assert.equal(news('Claude designed protein binders', 'https://www.anthropic.com/research/x').primary, true);
  assert.equal(news('Sharing AI progress in mathematics', 'https://openai.com/index/x', { labPost: true }).category, 'research');
  assert.equal(news('Tao: Open math problems being non-renewably mined by AI', 'https://mathstodon.xyz/x').real, false, 'a topic alone, not from a lab or paper, is not a result');
  assert.equal(news('Some new attention method', 'https://arxiv.org/abs/1', { hnPoints: 300 }).category, 'research');
  assert.equal(news('Some new attention method', 'https://arxiv.org/abs/1', { hnPoints: 299 }).real, false);
  assert.equal(news('Frostbite: A new CPU architecture discovered by AI', 'https://x.test/').primary, false);
});

test('research signal: today\'s Poincaré item reaches 3; the highest total is unchanged', () => {
  // HN only, 215 points, from OpenAI's own code page: 1 + 1.25 + 0.75 + attention 0.2 = 3.2 -> 3.
  const s = scoreSignals({ research: { primary: true }, sources: ['hn'], hnPoints: 215 });
  assert.ok(Math.abs(s.raw - (1 + 2 + attentionPoints(215))) < 0.01);
  assert.equal(s.score, 3);
  // Without a primary source and little attention a result stays at 2 (shown with the toggle).
  assert.equal(scoreSignals({ research: { primary: false }, sources: ['hn'], hnPoints: 120 }).score, 2);
  // Research shares the records cap, so nothing can pass 5.75 and 7 is still never reached.
  const all = scoreSignals({ research: { primary: true }, metrRecord: true, eciRecord: true, benchmarkRecords: ['A', 'B'], notable: true, sources: ['lab', 'hn', 'records'], hnPoints: 1e6 });
  assert.equal(all.raw, MAX_TOTAL);
  assert.equal(IMPACT.research.result + IMPACT.research.primary, IMPACT.records.cap);
});

test('final items from before version 1.2 are classified once; research finals are re-scored once', () => {
  const f = { id: 'https://openai.com/index/model-disproves-conjecture', kind: 'news', date: '2026-05-20', title: 'An OpenAI model has disproved a central conjecture', url: 'https://openai.com/index/model-disproves-conjecture', org: 'OpenAI', score: 2, raw: 2.43, final: true, parts: [{ label: 'Covered by 2 independent source types (official lab blog, Hacker News)', points: 0.5 }, { label: '1030 points on Hacker News', points: 0.6 }] };
  const u = upgradeFinal(f);
  assert.equal(u.category, 'research');
  assert.equal(u.raw, 4.43);
  assert.equal(u.score, 4);
  assert.equal(u.rescoredIn, '1.2');
  assert.equal(u.scoreBefore, 2);
  assert.deepEqual(upgradeFinal(u), u, 'running again changes nothing');
  const biz = upgradeFinal({ ...f, id: 'x', title: 'OpenAI raises $40 billion', url: 'https://openai.com/index/funding' });
  assert.equal(biz.category, 'finance');
  assert.equal(biz.score, 2, 'excluded items keep their score; they are just not shown');
});

test('news feed: sorted by impact score, then recency; each item says whether it is a real advance', () => {
  const D = JSON.parse(fs.readFileSync('tests/fixtures/impact/inputs.json', 'utf8'));
  const now = new Date('2026-06-10T12:00:00Z');
  const { newsIndex } = scoreImpact(D, null, { now });
  const cfg = { labPosts: { lookbackDays: 400, maxPerLab: 10 }, maxItems: 30 };
  const feed = buildFeed(D.hn, D.lab_posts, cfg, now, newsIndex);
  assert.ok(feed.length >= 3);
  for (let i = 1; i < feed.length; i++) {
    const [a, b] = [feed[i - 1], feed[i]];
    assert.ok(a.impact.score > b.impact.score || (a.impact.score === b.impact.score && a.publishedAt >= b.publishedAt), 'score, then newest first');
  }
  const x = feed.find((i) => /Model X 2/.test(i.title));
  assert.equal(x.impact.real, true);
  assert.equal(x.impact.score, 5, 'a story about a model carries the model\'s score');
  assert.equal(feed.find((i) => /board fight/.test(i.title)).impact.real, false);
});

test('arXiv (F8): a weekend with 0 announced papers keeps the last announcement day as the headline', async () => {
  const { parse } = await import('../scripts/sources/arxiv.mjs');
  const rss = '<?xml version="1.0"?><rss><channel><title>x</title><pubDate>Sat, 05 Dec 2026 00:00:00 -0500</pubDate></channel></rss>';
  const api = '<feed><opensearch:totalResults>2484</opensearch:totalResults></feed>';
  const out = parse({ rss, api, weekFrom: '2026-11-28', weekTo: '2026-12-05', prev: { data: { history: { '2026-12-03': 498, '2026-12-04': 512 } } } }).arxiv;
  assert.equal(out.data.latestAnnouncement.date, '2026-12-04');
  assert.equal(out.data.latestAnnouncement.count, 512);
  assert.equal(out.data.latestAnnouncement.quietDay, '2026-12-05');
  assert.ok(!('2026-12-05' in out.data.history), 'a 0 is never recorded');
});
