// Version 1.3 ("one story in four acts"): the page's key numbers and sentences, computed from the data files.
// Shared by the page (browser) and the build (Node), so the static HTML, the search-engine text, the
// link-preview line and what the page draws can never disagree. Pure functions; no page access.
// Rule as before: one comparison uses one measurement series only, and says which.
import { esc, fmtDate, fmtInt, fmtMinutes, sci } from './format.js';
import { aboutTimes, humanDuration, computeComparisons, projections, metrDoublingRange, yearOf, nextDoubling, dhms } from './speed.js';

const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const longMonthFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const monthYear = (d) => monthFmt.format(new Date(`${String(d).slice(0, 10)}T00:00:00Z`));
export const longMonth = (d) => longMonthFmt.format(new Date(`${String(d).slice(0, 10)}T00:00:00Z`));

/** Task length in plain words: "7 minutes", "40 hours", "2,580 hours". */
export function plainMinutes(m) {
  if (m < 1.5) return '1 minute';
  if (m < 90) return `${Math.round(m)} minutes`;
  const h = m / 60;
  return `${h < 10 ? h.toFixed(1).replace(/\.0$/, '') : fmtInt(h)} hours`;
}

// Human units of work, longest first (minutes of a skilled person's work).
export const WORK_UNITS = [
  { minutes: 2000 * 60, one: 'work year' },
  { minutes: 10000, one: 'work month' },
  { minutes: 40 * 60, one: 'work week' },
  { minutes: 8 * 60, one: 'workday' },
];
/**
 * The plain human unit a task length has reached: "A full work week" for 40 hours up to 1.5 weeks,
 * "About 3 work weeks" above that, and so on; below a workday, hours or minutes.
 */
export function workMeaning(minutes) {
  const u = WORK_UNITS.find((x) => minutes >= x.minutes);
  if (u) {
    const n = minutes / u.minutes;
    return n < 1.5 ? `A full ${u.one}` : `About ${fmtInt(n)} ${u.one}s`;
  }
  if (minutes >= 60) return `About ${fmtInt(minutes / 60)} hour${Math.round(minutes / 60) === 1 ? '' : 's'} of work`;
  return `${plainMinutes(minutes)} of work`;
}
/** Lower case, for sentences: "a full work week". */
const lower = (s) => s.replace(/^([A-Z])(?![A-Z])/, (c) => c.toLowerCase()); // keeps "AI" as it is

/** The first and the newest frontier point of METR's newest series. */
export function workSpan(metr) {
  const pts = (metr?.models || []).filter((m) => m.series === metr.primarySeries && m.isSota).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (pts.length < 2) return null;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const series = metr.series.find((s) => s.id === metr.primarySeries);
  return { from: { model: a.name, date: a.date, minutes: a.p50Minutes }, to: { model: b.name, date: b.date, minutes: b.p50Minutes }, factor: b.p50Minutes / a.p50Minutes, seriesLabel: series?.label || metr.primarySeries, seriesUrl: series?.url || '' };
}

/** A short model name for big text: "GPT-3 175B (davinci)" -> "GPT-3". */
export function shortModel(name) {
  return String(name).replace(/\s*\(.*\)\s*$/, '').replace(/\s+\d+(\.\d+)?[BMT]\b/, '').trim();
}

/**
 * The most dramatic hard test in the data: the largest rise from its first recorded score above zero to its
 * best score today (one test only; the best score at each date).
 */
export function hardestTest(bench) {
  const opts = (bench?.benchmarks || []).map((b) => {
    const first = b.records.find((r) => r.value > 0);
    if (!first || !b.best) return null;
    return { b, first, rise: b.best.value - first.value };
  }).filter(Boolean).sort((x, y) => y.rise - x.rise);
  if (!opts.length) return null;
  const { b, first } = opts[0];
  return {
    id: b.id, label: b.label, about: b.about || '', saturated: !!b.saturated, ceiling: b.ceiling, margin: bench.saturationMargin,
    from: { model: first.model, date: first.date, value: first.value },
    to: { model: b.best.model, date: b.best.date, value: b.best.value },
    factor: b.best.value / first.value,
  };
}
const pctText = (v) => `${v * 100 < 9.95 ? (v * 100).toFixed(1).replace(/\.0$/, '') : Math.round(v * 100)}%`;

/** Act 1, "Then and now": three before -> after cards. Each field is plain text (escape when writing HTML). */
export function thenNow({ metr, compute, bench }) {
  const out = [];
  const w = metr && workSpan(metr);
  if (w) {
    out.push({
      id: 'work', title: 'Work AI can finish on its own', chart: '#card-metr',
      before: { when: monthYear(w.from.date), value: plainMinutes(w.from.minutes) },
      after: { when: monthYear(w.to.date), value: plainMinutes(w.to.minutes) },
      meaning: workMeaning(w.to.minutes),
      how: `From ${plainMinutes(w.from.minutes)} (${w.from.model}, ${fmtDate(w.from.date)}) to ${plainMinutes(w.to.minutes)} (${w.to.model}, ${fmtDate(w.to.date)}): ${fmtInt(w.factor)} times longer. The length of tasks, timed by how long they take a skilled person, that AI agents finish half the time. One series only: METR's ${w.seriesLabel} task suites, from the first top model it measured to the newest. Work week = 40 hours, work month ≈ 167 hours, work year = 2,000 hours.`,
      source: { text: 'METR', url: w.seriesUrl },
    });
  }
  if (compute?.largest) {
    const c = computeComparisons(compute, [2020])[0];
    if (c) {
      out.push({
        id: 'compute', title: 'Training the biggest AI', chart: '#card-compute',
        before: { when: `${shortModel(c.base.model)} (${c.year})`, value: '1 second' },
        after: { when: `${shortModel(c.to.model)} (${yearOf(c.to.date)})`, value: c.duration },
        meaning: `${aboutTimes(c.ratio)} times more computing`,
        how: `The largest training run of ${c.year} was ${c.base.model} (${c.base.org || ''}${c.base.org ? ', ' : ''}${fmtDate(c.base.date)}), ${sci(c.base.flop, 2)} calculations (FLOP). The largest on record now is ${c.to.model} (${fmtDate(c.to.date)}), ${sci(c.to.flop, 2)}: ${fmtInt(c.ratio)} times as many. If the first took one second, the second would take ${fmtInt(c.ratio)} seconds, about ${c.duration}. Epoch AI estimates training compute from published details.`,
        source: { text: 'Epoch AI (CC BY 4.0)', url: 'https://epoch.ai/data/ai-models' },
      });
    }
  }
  const t = bench && hardestTest(bench);
  if (t) {
    out.push({
      id: 'tests', title: 'The hardest tests', sub: t.label.replace(/\s*\(([^)]*)\)/, ', $1'), chart: '#card-bench',
      before: { when: monthYear(t.from.date), value: pctText(t.from.value) },
      after: { when: monthYear(t.to.date), value: pctText(t.to.value) },
      meaning: t.saturated ? 'The test is now used up' : `${aboutTimes(t.factor)} times higher score`,
      how: `${t.label}${t.about ? ` (${t.about.replace(/\.\s*$/, '')})` : ''}: the first score above zero on record was ${pctText(t.from.value)} (${t.from.model}, ${fmtDate(t.from.date)}); the best today is ${(t.to.value * 100).toFixed(1)}% (${t.to.model}, ${fmtDate(t.to.date)}). Chosen by code as the hard test in the data with the biggest rise.${t.saturated ? ` "Used up" (saturated): the best score is within ${Math.round(t.margin * 100)} points of the highest score Epoch AI thinks the test allows (${Math.round(t.ceiling * 100)}%), so it no longer tells the strongest models apart.` : ''}`,
      source: { text: 'Epoch AI benchmark hub (CC BY 4.0)', url: 'https://epoch.ai/benchmarks' },
    });
  }
  return out;
}

/** Act 3: the three "if this pace continues" years. */
export const PROJECTION_TEXT = {
  workmonth: 'AI finishes a month of human work',
  workyear: 'AI finishes a year of human work',
  compute100: 'Training runs 100× today’s biggest',
};
export function nextYears({ metr, compute }) {
  return projections({ metr, compute }).map((p) => ({ ...p, year: yearOf(p.central), text: PROJECTION_TEXT[p.id] || p.what }));
}

/** The countdown to the next doubling, as text, at a moment. */
export function countdownText(metr, nowMs) {
  const n = nextDoubling(metr, nowMs);
  if (!n) return null;
  const t = dhms(n.msLeft);
  const pad = (x) => String(x).padStart(2, '0');
  return { ...n, parts: [`${t.d}d`, `${pad(t.h)}h`, `${pad(t.m)}m`, `${pad(t.s)}s`] };
}

/** The link-preview line: "2024: 7 minutes of work. 2026: a full work week." */
export function previewLine(metr) {
  const w = workSpan(metr);
  if (!w) return '';
  const end = WORK_UNITS.some((u) => w.to.minutes >= u.minutes) ? lower(workMeaning(w.to.minutes)) : `${plainMinutes(w.to.minutes)} of work`;
  return `${yearOf(w.from.date)}: ${plainMinutes(w.from.minutes)} of work. ${yearOf(w.to.date)}: ${end}.`;
}

/** "About this page": questions people search, answered from the data (also the FAQ structured data). */
export function faq({ metr, compute }) {
  const out = [];
  const w = metr && workSpan(metr);
  const dd = metr?.fit?.doublingDays;
  const range = metr?.fit ? metrDoublingRange(metr.fit) : null;
  const years = nextYears({ metr, compute });
  const month = years.find((y) => y.id === 'workmonth');
  if (w && dd) {
    out.push({ q: 'How fast is AI improving?', a: `The length of tasks AI agents can finish on their own grew from ${plainMinutes(w.from.minutes)} in ${longMonth(w.from.date)} to ${plainMinutes(w.to.minutes)} in ${longMonth(w.to.date)}, METR measures. That length doubles about every ${Math.round(dd)} days.` });
    out.push({ q: 'What is the AI doubling time?', a: `About ${Math.round(dd)} days for the length of tasks AI agents finish half the time, on METR's trend${range ? ` (95% range ${Math.round(range.low)} to ${Math.round(range.high)} days)` : ''}.${compute?.fit ? ` The computing used to train the biggest AI doubles about every ${Math.round(compute.fit.doublingDays)} days, from Epoch AI's data.` : ''}` });
  }
  if (month) out.push({ q: 'When could AI do a month of human work?', a: `Around ${month.year}, if this pace continues (range ${monthYear(month.early)} to ${monthYear(month.late)}). Trends can bend, so this is not a forecast.` });
  const c = compute?.largest ? computeComparisons(compute, [2020])[0] : null;
  if (c) out.push({ q: 'How much more computing does training AI use now?', a: `If training ${shortModel(c.base.model)} (${c.year}) took one second, training ${shortModel(c.to.model)} would take about ${c.duration}: ${aboutTimes(c.ratio)} times more computing, from Epoch AI's data.` });
  out.push({ q: 'Where does this data come from?', a: 'From METR, Epoch AI, Arena, arXiv, Hacker News and official AI lab blogs. It is fetched every hour or every day and saved with the site. No cookies, no ads; Cloudflare Web Analytics counts visits anonymously.' });
  return out;
}

/** One plain paragraph for people and search engines without JavaScript. */
export function summaryText({ metr, compute }) {
  const w = metr && workSpan(metr);
  const ys = nextYears({ metr, compute });
  const parts = [];
  if (w) parts.push(`AI agents could finish tasks of ${plainMinutes(w.from.minutes)} in ${longMonth(w.from.date)} and ${plainMinutes(w.to.minutes)} in ${longMonth(w.to.date)} (METR).`);
  if (metr?.fit) parts.push(`That length doubles about every ${Math.round(metr.fit.doublingDays)} days.`);
  if (ys.length) parts.push(`If this pace continues: ${ys.map((y) => `${lower(y.text)} around ${y.year}`).join('; ')}.`);
  return parts.join(' ');
}

// ---------------------------------------------------------------- HTML snippets (same markup in the build and the page)
export function thenNowHtml(cards, howExtra = () => '') {
  return cards.map((c) => `<article class="card tn-card" id="tn-${esc(c.id)}"><h3>${esc(c.title)}</h3>${c.sub ? `<p class="tn-sub">${esc(c.sub)}</p>` : ''}
    <p class="tn-before"><span class="tn-when">${esc(c.before.when)}</span> <span class="tn-val mono">${esc(c.before.value)}</span></p>
    <p class="tn-arrow" aria-hidden="true">↓</p>
    <p class="tn-after"><span class="tn-when">${esc(c.after.when)}</span> <span class="tn-big mono">${esc(c.after.value)}</span></p>
    <p class="tn-meaning">${esc(c.meaning)}</p>
    <details class="how"><summary>How we know</summary><div class="how-body"><p>${esc(c.how)}</p><p>Source: <a href="${esc(c.source.url)}" rel="noopener">${esc(c.source.text)}</a>. <a href="${esc(c.chart)}">See the chart</a>.</p>${howExtra(c)}</div></details></article>`).join('');
}

export function yearsHtml(years) {
  return years.map((y) => `<li><span class="proj-year mono">~${y.year}</span><span class="proj-what">${esc(y.text)}</span></li>`).join('');
}

export function faqHtml(items) {
  return items.map((x) => `<h3 class="faq-q">${esc(x.q)}</h3><p class="faq-a">${esc(x.a)}</p>`).join('');
}

/** schema.org structured data: the website and the FAQ (the same text as the collapsed section). */
export function jsonLd({ title, description, baseUrl, faqItems }) {
  return [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: title, url: baseUrl, description },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqItems.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) },
  ];
}

/** F4: the milestones on a true time line (1950 to now): one tick each, so recent years visibly crowd. */
export function densityHtml(items, nowMs) {
  if (!items?.length) return '';
  const t = (d) => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`);
  const t0 = Date.UTC(1950, 0, 1);
  const x = (ms) => ((ms - t0) / (nowMs - t0)) * 1000;
  const decades = [];
  for (let y = 1970; Date.UTC(y, 0, 1) < nowMs; y += 20) decades.push(`<line class="dec" x1="${x(Date.UTC(y, 0, 1)).toFixed(1)}" x2="${x(Date.UTC(y, 0, 1)).toFixed(1)}" y1="34" y2="40"/>`);
  const ticks = items.map((m) => `<line class="tick" x1="${x(t(m.date)).toFixed(1)}" x2="${x(t(m.date)).toFixed(1)}" y1="6" y2="32"/>`);
  return `<line class="axis" x1="0" x2="1000" y1="34" y2="34"/>${decades.join('')}${ticks.join('')}`;
}

/** Year labels under the strip, as HTML (text inside the stretched drawing would be squeezed on phones). */
export function densityYearsHtml(nowMs) {
  const t0 = Date.UTC(1950, 0, 1);
  const pct = (ms) => (((ms - t0) / (nowMs - t0)) * 100).toFixed(1);
  const years = [1950, 1970, 1990, 2010].map((y) => `<span style="left:${pct(Date.UTC(y, 0, 1))}%">${y}</span>`);
  return `${years.join('')}<span class="end" style="left:100%">${new Date(nowMs).getUTCFullYear()}</span>`;
}

/** "Nov 2026" for dates with a month, else the year: the recent turning points are months apart, not years. */
export const milestoneWhen = (d) => (String(d).length >= 7 ? monthYear(`${String(d).slice(0, 7)}-01`) : String(d).slice(0, 4));

/**
 * The milestone buttons (the page adds the click handling). Version 1.4: `recent` shows only the newest ones,
 * after an "Earlier" button that brings back the rest (the static HTML still lists every turning point).
 */
export function timelineHtml(items, isNew = () => false, { recent = 0 } = {}) {
  const from = recent && items.length > recent ? items.length - recent : 0;
  const earlier = from ? `<li class="tl-earlier"><button type="button" data-earlier="${from}"><span class="yr">${esc(milestoneWhen(items[0].date))}–</span><span class="dot"></span><span class="ttl">${from} earlier</span></button></li>` : '';
  return earlier + items.slice(from).map((m, k) => `<li class="${isNew(m) ? 'is-new' : ''}"><button type="button" data-i="${from + k}" aria-pressed="false"><span class="yr">${esc(milestoneWhen(m.date))}</span><span class="dot"></span><span class="ttl">${esc(m.title)}</span></button></li>`).join('');
}

export { fmtMinutes };
