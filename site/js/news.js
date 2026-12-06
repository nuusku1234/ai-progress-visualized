// Version 1.3 (F3, F8): which news a visitor sees first. Pure, shared by the page and the tests.
// The default list (12 items; the page shows 6, then "Show more" for the other 6):
//   1. real advances (new models, records, research results), biggest impact score first, then newest;
//   2. then other AI news about models, products, research and tools, ranked by Hacker News points that
//      count half as much for each day of age (an official lab post without Hacker News points counts as
//      100 points, the least a story needs to enter the feed).
// Business, finance, drama or controversy, policy, police and lawsuits, opinion, marketing and old reposts
// never enter the default list; they stay behind "Show all news".

export const NEWS_DEFAULT = 12;
export const NEWS_FIRST = 6;
export const NEWS_LEFT_OUT = ['business', 'finance', 'drama', 'policy', 'opinion', 'marketing', 'old'];
export const LAB_POST_POINTS = 100;
const HALF_LIFE_HOURS = 24;

/** Points with age: points × 0.5^(hours old / 24). */
export function newsRank(item, nowMs) {
  const pts = item.kind === 'hn' ? item.points || 0 : Math.max(item.points || 0, LAB_POST_POINTS);
  const hours = Math.max(0, (nowMs - new Date(item.publishedAt).getTime()) / 3.6e6);
  return pts * 0.5 ** (hours / HALF_LIFE_HOURS);
}

/** Returns { top, rest } with a plain reason on each top item (why it made the list). */
export function pickNews(items, nowMs, n = NEWS_DEFAULT) {
  const real = items.filter((i) => i.impact?.real)
    .sort((a, b) => (b.impact.score - a.impact.score) || (a.publishedAt < b.publishedAt ? 1 : -1))
    .map((i) => ({ ...i, why: `Real advance, impact score ${i.impact.score}: ${i.impact.rule}` }));
  const others = items.filter((i) => !i.impact?.real && !NEWS_LEFT_OUT.includes(i.impact?.category))
    .map((i) => ({ i, r: newsRank(i, nowMs) }))
    .sort((a, b) => b.r - a.r)
    .map(({ i, r }) => ({ ...i, why: `Other AI news (${i.impact?.category === 'product' ? 'product or tool' : 'models, research or tools'}): ${i.kind === 'hn' ? `${i.points} points` : `official ${i.source} post`}, ${Math.round(r)} after age` }));
  const top = [...real, ...others].slice(0, n);
  const ids = new Set(top.map((i) => i.id));
  return { top, rest: items.filter((i) => !ids.has(i.id)) };
}
