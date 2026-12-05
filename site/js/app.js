// AI Progress, Visualized: renders every card from the data files saved with the site.
// Each card is rendered on its own; one broken data file never breaks the others.
// Version 1.2 ("visual first, few words"): each card shows a short title, one plain sentence and a big
// visual; sources, dates, methods, ranges and caveats sit in its "How we know" section.
import { esc, fmtDate, fmtInt, timeAgo, daysAgoText, fmtMinutes, sci, pct, compactNumber } from './format.js';
import { fitValueAt, METER, DAY_MS, measurementAgeDays, MAX_TICKING_AGE_DAYS } from './trends.js';
import { tickerSpecs, tickerView } from './tickers.js';
import { rateSentence, growthSentence, metrDoublingRange, heroTaskLength, heroCompute, heroChips, taskLadder, computeComparisons, projections, yearOf, aboutTimes, doublingArithmetic,
  chipRate, paperRate, nextDoubling, newestModel, dhms, counterValues, doublingSteps, HUMAN_MARKS } from './speed.js';
import { IMPACT, MAX_TOTAL, RUBRIC, SOURCE_TYPES, REAL_ADVANCE } from './impact.js';

const DATASETS = ['metr_horizon', 'epoch_eci', 'epoch_compute', 'epoch_benchmarks', 'epoch_capacity', 'arena', 'forecasts', 'agi_date',
  'predictions', 'feed', 'lab_releases', 'arxiv', 'milestones', 'meter', 'impact', 'experts'];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const NOW = Date.now();

const C = { cyan: '#4fe3ff', violet: '#b9a9ff', green: '#63f0a7', amber: '#ffbd59', red: '#ff7a8a', text: '#e8eef5', muted: '#a9b6c6', dim: '#8794a5', line: '#1c2838', pink: '#ff8fd0' };
const SERIES = [C.cyan, C.violet, C.amber, C.green, C.pink, C.red];
const charts = [];
const $ = (id) => document.getElementById(id);
const fill = (key, text) => { const el = document.querySelector(`[data-fill="${key}"]`); if (el) el.textContent = text; };
const how = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
const monthYearLong = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const longMonth = (d) => monthYearLong.format(new Date(`${String(d).slice(0, 10)}T00:00:00Z`));

// ---------------------------------------------------------------- data loading
async function loadAll() {
  const out = {};
  await Promise.all(DATASETS.map(async (name) => {
    try {
      const r = await fetch(`data/${name}.json`, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      out[name] = await r.json();
    } catch (e) {
      out[name] = { dataset: name, status: 'error', note: `Could not load this data (${e.message}).`, data: null };
    }
  }));
  return out;
}

function isStale(ds) {
  if (!ds) return true;
  if (ds.status === 'stale' || ds.status === 'error') return true;
  if (ds.status === 'needs-token' || ds.status === 'needs-access') return false;
  if (!ds.fetchedAt) return true;
  return NOW - new Date(ds.fetchedAt).getTime() > (ds.staleAfterHours || 24) * 3.6e6;
}

// ---------------------------------------------------------------- "new since your last visit"
const VISIT_KEY = 'ai-progress-visualized.lastVisit.v1';
function readVisit() {
  try { return JSON.parse(window.localStorage.getItem(VISIT_KEY) || 'null'); } catch { return null; }
}
function saveVisit(v) {
  try { window.localStorage.setItem(VISIT_KEY, JSON.stringify(v)); } catch { /* storage blocked: fine */ }
}
const prevVisit = readVisit();
const snapshot = { t: NOW, values: {}, feedIds: [], milestones: [] };
const changes = { stories: 0, numbers: 0, milestones: 0 };

function trackValue(key, value, el) {
  snapshot.values[key] = value;
  if (!prevVisit || !prevVisit.values || !(key in prevVisit.values)) return false;
  if (JSON.stringify(prevVisit.values[key]) === JSON.stringify(value)) return false;
  changes.numbers++;
  if (el) {
    el.classList.add('changed');
    el.setAttribute('title', 'Changed since your last visit');
  }
  return true;
}

// ---------------------------------------------------------------- shared card footer (inside "How we know")
function sourceLabel(ds) {
  const lic = ds.license && /^CC BY/.test(ds.license) ? ` (${ds.license.match(/CC BY[\d. ]*/)[0].trim()})` : '';
  return `${esc(ds.source)}${lic}`;
}

function renderMeta(card, ds) {
  if (!card) return;
  const meta = card.querySelector('.meta');
  const bits = [];
  if (ds && ds.sourceUrl) bits.push(`<span>Source: <a href="${esc(ds.sourceUrl)}" rel="noopener">${sourceLabel(ds)}</a></span>`);
  if (ds && ds.dataAsOf) bits.push(`<span>Data as of ${esc(fmtDate(ds.dataAsOf))}</span>`);
  if (ds && ds.fetchedAt) bits.push(`<span>Updated ${esc(timeAgo(ds.fetchedAt, NOW))}</span>`);
  let badge = '';
  if (ds && ds.status === 'needs-token') badge = '<span class="badge token" title="This source needs an API token that has not been added yet">Needs token</span>';
  else if (ds && ds.status === 'needs-access') badge = '<span class="badge token" title="The token works, but its account tier does not include these numbers">Needs access</span>';
  else if (ds && ds.status === 'error') badge = '<span class="badge error">No data</span>';
  else if (isStale(ds)) badge = `<span class="badge stale" title="${esc(ds?.note || 'Older than expected')}">Stale</span>`;
  if (meta) meta.innerHTML = bits.join('');
  // Freshness problems stay visible on the card itself, not only behind the tap.
  if (badge) card.querySelector('h3, .lead')?.insertAdjacentHTML('afterend', `<p class="card-badge">${badge}</p>`);
  if (ds && !/^needs-/.test(ds.status) && isStale(ds)) {
    card.classList.add('is-stale');
    const why = ds.status === 'stale' || ds.status === 'error' ? ds.note : `Last update was ${timeAgo(ds.fetchedAt, NOW)}, later than expected.`;
    if (meta && why) meta.insertAdjacentHTML('beforeend', `<p class="stale-note">${esc(/[.!?]$/.test(why.trim()) ? why.trim() : why.trim() + '.')}${ds.data ? ' Showing the last good data.' : ''}</p>`);
  }
}

function safe(name, card, fn) {
  try {
    fn();
  } catch (e) {
    console.warn(`Could not render ${name}:`, e);
    if (card) {
      card.classList.add('is-stale');
      card.querySelector('.meta')?.insertAdjacentHTML('beforeend', '<p class="stale-note">This card could not be drawn from the saved data.</p>');
    }
  }
}

// ---------------------------------------------------------------- charts
const LEGEND = { top: 0, left: 0, textStyle: { color: C.muted, fontSize: 12 }, itemWidth: 12, itemHeight: 8, icon: 'circle' };
/** The full chart option: shared defaults plus the chart's own. */
function chartOption(el, option) {
  // Legends wrap on narrow screens: leave more room above the plot there.
  const narrow = el.clientWidth < 560;
  if (option.grid && narrow && option.grid.top < 80 && option.legend?.show !== false) option = { ...option, grid: { ...option.grid, top: option.grid.top + 26 } };
  return {
    animation: !reducedMotion,
    animationDuration: 700,
    textStyle: { fontFamily: getComputedStyle(document.body).fontFamily, color: C.muted },
    grid: { left: 8, right: 16, top: narrow ? 60 : 34, bottom: 8, containLabel: true },
    tooltip: { trigger: 'item', backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text, fontSize: 13 }, confine: true },
    legend: LEGEND,
    ...option,
  };
}
function baseChart(el, option) {
  if (!window.echarts || !el) return null;
  const chart = window.echarts.init(el, null, { renderer: 'canvas' });
  chart.setOption(chartOption(el, option));
  charts.push(chart);
  return chart;
}
const axisCommon = {
  axisLine: { lineStyle: { color: C.line } },
  axisLabel: { color: C.dim, fontSize: 11, hideOverlap: true },
  splitLine: { lineStyle: { color: 'rgba(79,227,255,0.06)' } },
};
const timeAxis = (extra = {}) => ({ type: 'time', ...axisCommon, splitLine: { show: false }, ...extra });
const ts = (d) => new Date(String(d).length === 10 ? `${d}T00:00:00Z` : d).getTime();
const monthYear = (d) => fmtDate(String(d).slice(0, 7));
const tip = { backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text } };

// ---------------------------------------------------------------- "Real size" / "Each step ×10" (E1, renamed in 1.2)
// Real size (linear) is the default: it shows exponential growth the way it feels. The choice is remembered.
const SCALE_KEY = 'ai-progress-visualized.scale.v1';
let scale = 'linear';
try { if (window.localStorage.getItem(SCALE_KEY) === 'log') scale = 'log'; } catch { /* storage blocked: default */ }
const scaled = [];
const scaleName = (s) => (s === 'log' ? 'each step ×10' : 'real size');
/** y-axis name that always says which scale is shown. */
const yName = (what, s) => ({ name: `${what}${window.innerWidth < 700 ? '\n' : ', '}${scaleName(s)}`, nameLocation: 'end', nameGap: 10, nameTextStyle: { color: C.muted, fontSize: 11, align: 'left', lineHeight: 14 } });
function scaledChart(el, build) {
  const chart = baseChart(el, build(scale));
  if (chart) scaled.push({ chart, build, el });
  return chart;
}
function setScale(next) {
  if (next === scale) return;
  scale = next;
  try { window.localStorage.setItem(SCALE_KEY, scale); } catch { /* fine */ }
  // Rebuild each chart from scratch: merging would keep settings of the other scale (such as min: 0).
  for (const c of scaled) c.chart.setOption(chartOption(c.el, c.build(scale)), { notMerge: true });
  syncSwitches();
}
function syncSwitches() {
  for (const b of document.querySelectorAll('.scale-switch button')) b.setAttribute('aria-pressed', String(b.dataset.scale === scale));
  document.documentElement.dataset.scale = scale;
}
function setupSwitches() {
  for (const b of document.querySelectorAll('.scale-switch button')) b.addEventListener('click', () => setScale(b.dataset.scale));
  syncSwitches();
}
const SCALE_HOW = '<p><strong>Real size</strong> draws numbers at their true size, so steady doubling looks flat for years and then shoots up. <strong>Each step ×10</strong> gives every tenfold step the same height (a logarithmic scale), so steady doubling looks like a straight line.</p>';

/** An exponential trend line as many points, so it curves on the real-size scale. */
function curve(fit, from, to, n = 60) {
  const a = ts(from);
  const b = ts(to);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / n;
    return [t, fitValueAt(fit, new Date(t).toISOString().slice(0, 10))];
  });
}

/** Task length in plain words: "7 minutes", "40 hours", "2,580 hours". */
function plainMinutes(m) {
  if (m < 1.5) return '1 minute';
  if (m < 90) return `${Math.round(m)} minutes`;
  const h = m / 60;
  return `${h < 10 ? h.toFixed(1).replace(/\.0$/, '') : fmtInt(h)} hours`;
}
const yearsText = (y) => `${Math.round(y * 2) / 2} years`.replace('.5 years', '½ years');

// ---------------------------------------------------------------- hero: a few years, three numbers
function heroCard({ value, label, span, howHtml, href }) {
  return `<article class="card hero-card"><p class="hero-value mono">${esc(value)}</p><p class="hero-label">${esc(label)}</p>
    <p class="hero-span">${esc(span)}</p>
    <details class="how"><summary>How we know</summary><div class="how-body">${howHtml}<p><a href="${href}">See the chart</a></p></div></details></article>`;
}
function renderHero(D) {
  const out = [];
  if (D.metr_horizon?.data?.models) {
    const h = heroTaskLength(D.metr_horizon.data);
    if (h) {
      const series = D.metr_horizon.data.series.find((x) => x.id === h.seriesId);
      out.push(heroCard({
        value: `${fmtInt(h.factor)}×`,
        label: 'longer tasks AI can finish on its own',
        span: `in ${yearsText(h.years)}`,
        howHtml: `<p>From ${esc(fmtMinutes(h.from.minutes))} (${esc(h.from.model)}, ${esc(fmtDate(h.from.date))}) to ${esc(fmtMinutes(h.to.minutes))} (${esc(h.to.model)}, ${esc(fmtDate(h.to.date))}): the length of tasks, timed by how long they take a skilled person, that AI agents finish half the time. Measured by METR on its ${esc(h.seriesLabel)} tasks (${h.years.toFixed(1)} years apart).</p>
          ${h.shortSpan ? '<p>No single METR series reaches back five years, and series are never mixed, so the longest one is used.</p>' : ''}
          ${h.newest ? `<p>On METR's newer, harder ${esc(h.newest.seriesLabel)} tasks: ${fmtInt(h.newest.factor)}× in ${h.newest.years.toFixed(1)} years, from ${esc(h.newest.from.model)} (${esc(monthYear(h.newest.from.date))}) to ${esc(h.newest.to.model)} (${esc(monthYear(h.newest.to.date))}).</p>` : ''}
          <p>Source: <a href="${esc(series?.url || D.metr_horizon.sourceUrl)}" rel="noopener">${esc(series?.title || 'METR')}</a></p>`,
        href: '#card-metr',
      }));
    }
  }
  if (D.epoch_compute?.data?.largest) {
    const h = heroCompute(D.epoch_compute.data);
    if (h) out.push(heroCard({
      value: `${fmtInt(h.factor)}×`,
      label: 'more computing power to train the biggest AI',
      span: `in ${yearsText(h.years)}`,
      howHtml: `<p>The largest training run on record at each date: ${esc(sci(h.from.flop, 1))} calculations (FLOP) for ${esc(h.from.model)} (${esc(h.from.org)}, ${esc(fmtDate(h.from.date))}) and ${esc(sci(h.to.flop, 1))} for ${esc(h.to.model)} (${esc(h.to.org)}, ${esc(fmtDate(h.to.date))}), ${h.years.toFixed(1)} years apart. Epoch AI estimates training compute from published details.</p>
        <p>Source: <a href="${esc(D.epoch_compute.sourceUrl)}" rel="noopener">Epoch AI (CC BY 4.0)</a></p>`,
      href: '#card-compute',
    }));
  }
  if (D.epoch_capacity?.data?.quarters) {
    const h = heroChips(D.epoch_capacity.data);
    if (h) out.push(heroCard({
      value: `${fmtInt(h.factor)}×`,
      label: `more AI chips sold per year by ${h.designer}`,
      span: `in ${yearsText(h.years)}`,
      howHtml: `<p>${esc(compactNumber(h.from.h100e))} in the year to ${esc(fmtDate(h.from.end))}${h.from.startIsDataStart ? ' (the first full year in the data)' : ''}, against ${esc(compactNumber(h.to.h100e))} in the year to ${esc(fmtDate(h.to.end))}. Chips are counted by computing power, in units of one Nvidia H100 ("H100-equivalents"), so a newer, faster chip counts as more than one.</p>
        <p>${esc(h.designer)} only, because Epoch AI's data adds other chip makers in later years, so a total would compare different sets of companies. ${esc(h.designer)} made ${Math.round(h.shareOfLatest * 100)}% of the latest year's total. The data starts in 2022, so the span is shorter than five years.</p>
        <p>Source: <a href="${esc(D.epoch_capacity.sourceUrl)}" rel="noopener">Epoch AI (CC BY 4.0)</a></p>`,
      href: '#card-capacity',
    }));
  }
  $('hero-grid').innerHTML = out.join('') || '<p class="small">These comparisons appear when the data files load.</p>';
}

// ---------------------------------------------------------------- F1: live counters
function counterCard({ id, value, label, tag, howHtml, extra = '', ds = null }) {
  // A counter whose source failed or is late keeps running on the last good data, marked Stale.
  const stale = ds && isStale(ds) ? ` <span class="badge stale" title="${esc(ds.status === 'stale' || ds.status === 'error' ? ds.note || 'Last update failed' : 'Older than expected')}. Running on the last good data.">Stale</span>` : '';
  return `<article class="card counter${stale ? ' is-stale' : ''}" id="counter-${id}"><p class="c-value mono" aria-live="off">${esc(value)}</p>${extra}
    <p class="c-label">${esc(label)}</p><p class="c-tag">${esc(tag)}${stale}</p>
    <details class="how"><summary>How we know</summary><div class="how-body">${howHtml}</div></details></article>`;
}
const pad = (n) => String(n).padStart(2, '0');
const clock = (ms) => { const t = dhms(ms); return `${t.d}d ${pad(t.h)}h ${pad(t.m)}m ${pad(t.s)}s`; };

function renderCounters(D) {
  const opened = Date.now();
  const chips = D.epoch_capacity?.data ? chipRate(D.epoch_capacity.data) : null;
  const papers = D.arxiv?.data ? paperRate(D.arxiv.data) : null;
  const doubling = D.metr_horizon?.data ? nextDoubling(D.metr_horizon.data, opened) : null;
  const model = D.lab_releases?.data ? newestModel(D.lab_releases.data) : null;
  const cards = [];
  const capSrc = D.epoch_capacity ? `<a href="${esc(D.epoch_capacity.sourceUrl)}" rel="noopener">Epoch AI, AI chip sales (CC BY 4.0)</a>` : '';
  const chipHow = chips ? `<p>Rate: ${fmtInt(chips.sold)} chips sold in the four quarters from ${esc(fmtDate(chips.from))} to ${esc(fmtDate(chips.to))}, all chip makers. That is ${chips.perSecond.toFixed(2)} a second.</p>
    <p>Chips are counted by computing power in units of one Nvidia H100 ("H100-equivalents"): a newer, faster chip counts as more than one. Sales are not the same as chips switched on.</p><p>The counter grows at that steady rate; it is not a live feed of sales. Source: ${capSrc}.</p>` : '';
  if (chips) {
    cards.push(counterCard({ id: 'chips-open', value: '0', label: 'AI chips sold since you opened this page', tag: "at last year's pace", howHtml: chipHow, ds: D.epoch_capacity }));
    cards.push(counterCard({ id: 'chips-today', value: '0', label: 'AI chips sold so far today', tag: "at last year's pace", howHtml: `<p>Counted from midnight UTC.</p>${chipHow}`, ds: D.epoch_capacity }));
  }
  if (papers) {
    cards.push(counterCard({ id: 'papers', value: '0', label: 'New AI research papers so far today', tag: "at last week's pace", ds: D.arxiv,
      extra: '<span class="c-bar" aria-hidden="true"><span class="c-bar-fill"></span></span>',
      howHtml: `<p>Rate: ${fmtInt(papers.count)} papers submitted to arXiv's AI, machine learning and language categories from ${esc(fmtDate(papers.from))} to ${esc(fmtDate(papers.to))}: about ${fmtInt(papers.perDay)} a day, one every ${(86400 / papers.perDay / 60).toFixed(1)} minutes. Counted from midnight UTC. The bar fills until the next paper at that pace.</p>
        <p>The counter runs at that average pace; arXiv itself announces papers in batches on weekday evenings, US time. Source: <a href="${esc(D.arxiv.sourceUrl)}" rel="noopener">arXiv</a>.</p>` }));
  }
  if (doubling) {
    const range = metrDoublingRange(D.metr_horizon.data.fit);
    cards.push(counterCard({ id: 'doubling', value: clock(doubling.msLeft), label: "Until AI's work length doubles again", tag: 'if this pace continues', ds: D.metr_horizon,
      howHtml: `<p>Last measured: AI agents finish, half the time, tasks that take a skilled person ${esc(plainMinutes(doubling.last.value))} (${esc(doubling.last.model)}, released ${esc(fmtDate(doubling.last.date))}; METR, ${esc(doubling.last.series)} tasks).</p>
        <p>METR's trend doubles that length every ${Math.round(doubling.doublingDays)} days${range ? ` (95% range ${Math.round(range.low)} to ${Math.round(range.high)} days)` : ''}. Counting whole doublings from that measurement, the next one falls on <span data-fill="doubling-date">${esc(fmtDate(new Date(doubling.at).toISOString()))}</span>, at about <span data-fill="doubling-len">${esc(plainMinutes(doubling.minutes))}</span>. When it passes, the countdown rolls to the next one.</p>
        <p>This is the trend continued, not a measurement. Source: <a href="${esc(D.metr_horizon.data.series.find((s) => s.id === D.metr_horizon.data.primarySeries)?.url || D.metr_horizon.sourceUrl)}" rel="noopener">METR</a>.</p>` }));
  }
  if (model) {
    cards.push(counterCard({ id: 'model', value: clock(opened - model.atMs), label: 'Since the newest model from a top AI lab', tag: `${model.model} (${model.lab})`, ds: D.lab_releases,
      howHtml: `<p>${esc(model.model)} from ${esc(model.lab)}, dated ${esc(fmtDate(model.date))} by <a href="${esc(model.datedByUrl)}" rel="noopener">${esc(model.datedBy)}</a>. Only the date is known, so the clock counts from midnight UTC that day. Labs: the ${(D.lab_releases.data.labs || []).length} in "Newest model from each lab" below.</p>` }));
  }
  // The singularity meter stays (a toy).
  const m = D.meter?.data;
  if (m) {
    const rows = m.components.map((p) => {
      const input = p.id === 'horizon' ? fmtMinutes(p.input) : p.id === 'agi2030' ? pct(p.input) : p.input.toFixed(1);
      const age = p.measured ? measurementAgeDays(p.measured.date, NOW) : null;
      const when = p.measured ? `<br><span class="small">${esc(p.measured.model)}, ${esc(fmtDate(p.measured.date))}${age > MAX_TICKING_AGE_DAYS ? `, over ${MAX_TICKING_AGE_DAYS} days ago` : ''}</span>` : '';
      return `<tr><td>${esc(p.label)}${when}</td><td class="num">${esc(input)}</td><td class="num">${p.score.toFixed(1)}</td></tr>`;
    }).join('');
    cards.push(counterCard({ id: 'meter', value: `${m.value.toFixed(1)} / 100`, label: 'How close to the singularity? Just for fun', tag: 'a toy, not a forecast', ds: D.meter,
      extra: `<span class="gauge" aria-hidden="true"><span class="gauge-fill" style="transform:scaleX(${(m.value / 100).toFixed(3)})"></span></span>`,
      howHtml: `<p><strong>This is a toy, not a forecast.</strong> It squeezes a few real measurements onto one 0–100 scale. The ends of the scale are arbitrary, so 100 does not mean "singularity reached". Every part uses the last real measurement, never a trend estimate.</p>
        <table class="mini"><thead><tr><th>Part</th><th class="num">Measured</th><th class="num">Score</th></tr></thead><tbody>${rows}</tbody>
        <tfoot><tr><td><strong>Meter (average)</strong></td><td></td><td class="num"><strong>${m.value.toFixed(1)}</strong></td></tr></tfoot></table>
        ${m.missing.length ? `<p>Not included right now: ${m.missing.map(esc).join('; ')}.</p>` : ''}
        <div class="formula">task length score = 100 × ln(minutes) ÷ ln(${fmtInt(METER.horizonMaxMinutes)})   (1 minute = 0, 2,000 work hours = 100)
capability score  = 100 × (top score − ${METER.eciMin}) ÷ (${METER.eciMax} − ${METER.eciMin})
odds score        = 100 × Metaculus chance of weakly general AI before 2030
meter             = average of the scores that are available</div>` }));
    trackValue('meter', Math.round(m.value * 10) / 10, null);
  }
  $('counters').innerHTML = cards.join('');
  const val = (id) => $(`counter-${id}`)?.querySelector('.c-value');
  const bar = $('counter-papers')?.querySelector('.c-bar-fill');
  let next = doubling;
  const int = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  // Write a number only when it changes, so the page lays out once a second or so, not every frame.
  const put = (id, text) => { const el = val(id); if (el && el.textContent !== text) el.textContent = text; };
  const tick = () => {
    const t = Date.now();
    const v = counterValues({ chips, papers }, t, opened);
    if (chips) {
      put('chips-open', int.format(Math.floor(v.chipsSinceOpen)));
      put('chips-today', int.format(Math.floor(v.chipsToday)));
    }
    if (papers) {
      put('papers', int.format(Math.floor(v.papersToday)));
      if (bar) bar.style.transform = `scaleX(${(v.papersToday % 1).toFixed(4)})`;
    }
    if (next) {
      if (next.at <= t) { // the doubling date passed while the page was open: roll to the next one
        next = nextDoubling(D.metr_horizon.data, t);
        fill('doubling-date', fmtDate(new Date(next.at).toISOString()));
        fill('doubling-len', plainMinutes(next.minutes));
      }
      put('doubling', clock(next.at - t));
    }
    if (model) put('model', clock(t - model.atMs));
  };
  tick();
  // Smooth when motion is welcome; once a second when the visitor prefers less motion.
  if (reducedMotion) setInterval(tick, 1000);
  else {
    const loop = () => { tick(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}

// ---------------------------------------------------------------- F4: feel the exponential
function renderDoubling(D) {
  const d = D.metr_horizon.data;
  const steps = doublingSteps(d);
  if (!steps.length) return;
  fill('double-lead', `Every ${Math.round(d.fit.doublingDays)} days, the tasks AI can finish on its own get twice as long.`);
  const svg = $('double-svg');
  const max = steps[steps.length - 1].minutes;
  const S = 380;
  const side = (m) => Math.max(1.2, S * Math.sqrt(m / max));
  svg.innerHTML = steps.map((s, i) => {
    const w = side(s.minutes);
    return `<rect class="sq ${s.projected ? 'proj' : 'meas'}" data-i="${i}" x="10" y="${(390 - w).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" rx="1.5"/>`;
  }).join('');
  const rects = [...svg.querySelectorAll('rect')];
  // The human-scale marks, each with the step that first passed it.
  const marks = HUMAN_MARKS.filter((m) => m.id !== 'hour' && m.id !== 'workmonth').map((m) => ({ ...m, step: steps.find((s) => s.marks.includes(m.label)) })).filter((m) => m.step);
  $('double-marks').innerHTML = marks.map((m) => `<li data-i="${steps.indexOf(m.step)}" class="${m.step.projected ? 'proj' : 'meas'}"><span class="mk-label">${esc(m.label.replace(/^an? /, '').replace(/^./, (c) => c.toUpperCase()))}</span> <span class="mk-when">${m.step.projected ? `~${yearOf(m.step.date)}` : esc(monthYear(m.step.reached.find((r) => r.label === m.label)?.date || m.step.date))}</span></li>`).join('');
  const markEls = [...$('double-marks').querySelectorAll('li')];
  const now = $('double-now');
  const show = (n) => {
    rects.forEach((r, i) => r.classList.toggle('on', i <= n));
    rects.forEach((r, i) => r.classList.toggle('cur', i === n));
    markEls.forEach((li) => li.classList.toggle('on', Number(li.dataset.i) <= n));
    const s = steps[n];
    now.innerHTML = `<span class="dn-date">${esc(monthYear(s.date))}</span><span class="dn-len">${esc(plainMinutes(s.minutes))}</span><span class="dn-tag ${s.projected ? 'proj' : ''}">${s.projected ? 'if this pace continues' : 'measured'}</span>`;
  };
  let timer = null;
  const play = () => {
    clearInterval(timer);
    if (reducedMotion) { show(steps.length - 1); return; }
    let n = 0;
    show(0);
    timer = setInterval(() => { n++; if (n >= steps.length) { clearInterval(timer); return; } show(n); }, 520);
  };
  show(steps.length - 1);
  $('double-play').addEventListener('click', play);
  if (!reducedMotion && 'IntersectionObserver' in window) {
    show(-1 + 1);
    rects.forEach((r) => r.classList.remove('on'));
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); play(); } }, { threshold: 0.35 });
    io.observe($('double'));
  }
  const last = d.lastMeasured;
  const lastMeasuredStep = steps.filter((s) => !s.projected).pop();
  how('double-how', `<p>Each square's area is a task length: how long the task takes a skilled person, for tasks AI agents finish half the time. Squares are ${Math.round(d.fit.doublingDays)} days apart, METR's doubling time${metrDoublingRange(d.fit) ? ` (95% range ${Math.round(metrDoublingRange(d.fit).low)} to ${Math.round(metrDoublingRange(d.fit).high)} days)` : ''}.</p>
    <p><strong>Solid squares are measurements:</strong> the longest task any frontier model in METR's ${esc(d.series.find((s) => s.id === d.primarySeries)?.label || '')} series had been measured at by that date (${steps.filter((s) => !s.projected).map((s) => `${esc(monthYear(s.date))}: ${esc(s.model)}, ${esc(plainMinutes(s.minutes))}`).join('; ')}). Real progress came in uneven jumps.</p>
    <p>The labels give the month a top model was first measured at that length: ${marks.filter((m) => !m.step.projected).map((m) => { const r = m.step.reached.find((x) => x.label === m.label); return r?.model ? `${esc(m.label)} (${esc(plainMinutes(m.minutes))}), ${esc(r.model)}, ${esc(monthYear(r.date))}` : ''; }).filter(Boolean).join('; ')}.</p>
    <p><strong>Dashed squares are not measured:</strong> each doubles the last measurement (${esc(plainMinutes(last.value))}, ${esc(last.model)}, ${esc(fmtDate(last.date))}) once more, if this pace continues. Work week = 40 hours, work month ≈ 167 hours, work year = 2,000 hours. METR's longest task today takes about ${fmtInt((d.series.find((s) => s.id === d.primarySeries)?.longestTaskMinutes || 0) / 60)} hours, so longer lengths could not be measured yet.</p>
    ${lastMeasuredStep ? '' : ''}`);
}

// ---------------------------------------------------------------- METR task length, with the work ladder
function renderMetr(D) {
  const ds = D.metr_horizon;
  const d = ds.data;
  const primary = d.series.find((s) => s.id === d.primarySeries);
  const label = (id) => d.series.find((s) => s.id === id)?.label || id;
  const front = d.models.filter((m) => m.series === d.primarySeries && m.isSota).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (front.length >= 2) {
    const a = front[0];
    const b = front[front.length - 1];
    fill('metr-lead', `From ${plainMinutes(a.p50Minutes)} in ${longMonth(a.date)} to ${plainMinutes(b.p50Minutes)} in ${longMonth(b.date)}.`);
  }
  const has = (id) => d.models.some((m) => m.series === id);
  const pt = (m) => ({ value: [ts(m.date), m.p50Minutes], name: m.name, lo: m.p50Low, hi: m.p50High, suite: label(m.series) });
  const fitEnd = new Date(NOW).toISOString().slice(0, 10);
  const fitLine = curve(d.fit, d.fit.from, d.fit.to);
  const extLine = curve(d.fit, d.fit.to, fitEnd);
  const inSeries = (id, frontier) => d.models.filter((m) => m.series === id && (frontier === undefined || m.isSota === frontier)).map(pt);
  const range = metrDoublingRange(d.fit);
  const build = (s) => ({
    grid: { left: 8, right: 16, top: 54, bottom: 8, containLabel: true },
    legend: { ...LEGEND, data: ['Top models', 'Other models', 'Trend', 'If this pace continues'] },
    xAxis: timeAxis(),
    yAxis: { type: s === 'log' ? 'log' : 'value', logBase: 10, ...(s === 'log' ? {} : { min: 0 }), ...axisCommon, ...yName('Task length', s), axisLabel: { ...axisCommon.axisLabel, formatter: (v) => (v === 0 ? '0' : fmtMinutes(v)) } },
    tooltip: { ...tip, formatter: (p) => p.data?.name ? `<b>${esc(p.data.name)}</b><br>${fmtDate(new Date(p.value[0]).toISOString())}<br>${fmtMinutes(p.value[1])} at 50% success<br><span style="color:${C.dim}">Tasks: ${esc(p.data.suite)}</span>${p.data.lo ? `<br><span style="color:${C.dim}">95% range ${fmtMinutes(p.data.lo)}–${fmtMinutes(p.data.hi)}</span>` : ''}` : `${p.seriesName}` },
    series: [
      { name: 'Top models', type: 'scatter', symbolSize: 11, itemStyle: { color: C.cyan, shadowBlur: 12, shadowColor: C.cyan }, data: inSeries(primary.id, true) },
      { name: 'Other models', type: 'scatter', symbolSize: 7, itemStyle: { color: C.dim }, data: inSeries(primary.id, false) },
      ...(has('th11') ? [{ name: `Earlier: ${label('th11')}`, type: 'scatter', symbolSize: 7, itemStyle: { color: 'transparent', borderColor: C.violet, borderWidth: 1.2, opacity: 0.6 }, data: inSeries('th11') }] : []),
      ...(has('th10') ? [{ name: `Earlier: ${label('th10')}`, type: 'scatter', symbol: 'diamond', symbolSize: 8, itemStyle: { color: 'transparent', borderColor: C.muted, borderWidth: 1.2 }, data: inSeries('th10') }] : []),
      { name: 'Trend', type: 'line', showSymbol: false, data: fitLine, lineStyle: { color: C.cyan, width: 2 }, itemStyle: { color: C.cyan }, silent: true },
      { name: 'If this pace continues', type: 'line', showSymbol: false, data: extLine, lineStyle: { color: C.cyan, width: 2, type: 'dashed' }, itemStyle: { color: C.cyan }, silent: true },
    ],
  });
  scaledChart($('chart-metr'), build);
  // The work ladder as a staircase.
  const L = taskLadder(d);
  const short = { minutes: 'Few minutes', hour: '1 hour', workday: 'Workday', workweek: 'Work week', workmonth: 'Work month', workyear: 'Work year' };
  $('stairs').innerHTML = L.rungs.map((r, i) => {
    const when = r.reached ? monthYear(r.reached.date) : `~${yearOf(r.projected.central)}`;
    return `<li class="stair ${r.reached ? 'reached' : 'projected'}" style="--i:${i + 1}"><span class="st-block"></span><span class="st-label">${esc(short[r.id] || r.label)}</span><span class="st-when mono">${esc(when)}</span></li>`;
  }).join('');
  const specs = tickerSpecs(D);
  const view = specs.horizon ? tickerView(specs.horizon, NOW) : null;
  const ladderRows = L.rungs.map((r) => r.reached
    ? `<li>${esc(r.label)}: reached ${esc(monthYear(r.reached.date))} by ${esc(r.reached.model)} (${esc(fmtMinutes(r.reached.minutes))})${r.reached.atSeriesStart ? ', the first model measured in this series' : ''}.</li>`
    : `<li>${esc(r.label)}: if this pace continues, around ${yearOf(r.projected.central)}${r.projected.early ? ` (${esc(monthYear(r.projected.early))} to ${esc(monthYear(r.projected.late))})` : ''}.${r.beyondTasks ? ` Longer than METR's longest task (about ${fmtInt(L.longestTaskMinutes / 60)} hours), so it could not be measured with today's tasks.` : ''}</li>`).join('');
  how('metr-how', `<p>METR gives AI agents software and research tasks and times how long each takes a skilled person. The chart shows the task length an agent finishes <strong>half the time</strong> (its "50% time horizon"). ${esc(rateSentence({ doublingDays: d.fit.doublingDays, range, rangeSource: "METR's" }))}</p>
    <p>Trend and dots: METR's newest series, measured on its ${esc(primary.label)} task suites (published ${esc(fmtDate(primary.published))}). The solid line is METR's own trend through its top models, ${esc(fmtDate(d.fit.from))} to ${esc(fmtDate(d.fit.to))}; the dashed part continues it and is not a measurement.${has('th11') ? ` Hollow circles: METR's earlier ${esc(label('th11'))} results, on easier tasks only, so the same model scores higher there; a separate series, not in the trend.` : ''}${has('th10') ? ` Diamonds: early models measured with METR's original method (${esc(label('th10'))}), also not in the trend.` : ''}</p>
    ${view ? `<p>Last measured: ${view.measuredHtml}${view.estimateText ? ` ${esc(view.estimateText)}` : ''}</p>` : ''}
    <p><strong>The ladder</strong> (one series only, ${esc(L.seriesLabel)}): a step is reached by the first top model measured at or above it; later steps show where METR's trend line would cross them.</p><ul>${ladderRows}</ul>
    ${SCALE_HOW}`);
}

// ---------------------------------------------------------------- overall ability (Epoch Capabilities Index)
function renderEci(D) {
  const d = D.epoch_eci.data;
  if (d.fit) fill('eci-lead', `The best AI's score rises about ${d.fit.perYear.toFixed(0)} points a year.`);
  const lastDate = d.models[d.models.length - 1].date;
  const recordLine = [...d.records.map((r) => [ts(r.date), r.value, r.model]), [ts(lastDate), d.top.value, d.top.model]];
  baseChart($('chart-eci'), {
    grid: { left: 8, right: 48, top: 34, bottom: 8, containLabel: true },
    xAxis: timeAxis(),
    yAxis: { type: 'value', scale: true, ...axisCommon },
    tooltip: { ...tip, formatter: (p) => `<b>${esc(p.data[2] || p.data.name)}</b><br>${fmtDate(new Date(p.value[0]).toISOString())}<br>Score: ${Number(p.value[1]).toFixed(1)}` },
    series: [
      { name: 'Models', type: 'scatter', symbolSize: 6, itemStyle: { color: 'rgba(185,169,255,0.55)' }, data: d.models.map((m) => [ts(m.date), m.value, m.model]) },
      { name: 'Best so far', type: 'line', step: 'end', showSymbol: true, symbolSize: 6, data: recordLine, lineStyle: { color: C.cyan, width: 3, shadowBlur: 10, shadowColor: C.cyan }, itemStyle: { color: C.cyan },
        endLabel: { show: true, color: C.cyan, fontFamily: 'monospace', formatter: () => d.top.value.toFixed(1) } },
    ],
  });
  const first = d.records[0];
  how('eci-how', `<p>Epoch AI combines many test results into one score, the Epoch Capabilities Index (ECI), so models tested on different tests can be compared. Each dot is a model; the bright line is the best score so far.</p>
    ${d.fit ? `<p>The best score has risen about ${d.fit.perYear.toFixed(1)} points a year (straight-line fit through record-setting models since ${esc(fmtDate(d.fit.from))}), about ${(d.fit.perYear * 3).toFixed(0)} points in three years. The score is a straight-line scale, so this card has no "each step ×10" view.</p>` : ''}
    ${first ? `<p>First top score in this data: ${esc(first.model)} (${esc(monthYear(first.date))}), ${first.value.toFixed(1)}. Today's top: ${esc(d.top.model)} (${esc(fmtDate(d.top.date))}), ${d.top.value.toFixed(1)}${d.top.ciLow ? ` (90% range ${d.top.ciLow.toFixed(1)} to ${d.top.ciHigh.toFixed(1)})` : ''}.</p>` : ''}`);
  trackValue('eciTopModel', d.top.model, $('card-eci'));
}

// ---------------------------------------------------------------- computing power for training
function renderCompute(D) {
  const d = D.epoch_compute.data;
  const cs = computeComparisons(d);
  if (cs.length) fill('compute-lead', `If training ${cs[0].year}'s biggest AI took one second, training today's biggest would take ${cs[0].duration}.`);
  const start = '2010-01-01';
  const pts = d.models.filter((m) => m.date >= start);
  const fitLine = curve(d.fit, d.fit.from, new Date(NOW).toISOString().slice(0, 10));
  const build = (s) => ({
    grid: { left: 8, right: 16, top: 54, bottom: 8, containLabel: true },
    legend: { ...LEGEND, data: ['Biggest at the time', 'Other models', 'Trend'] },
    xAxis: timeAxis(),
    yAxis: { type: s === 'log' ? 'log' : 'value', logBase: 10, ...(s === 'log' ? {} : { min: 0 }), ...axisCommon, ...yName('Calculations', s), axisLabel: { ...axisCommon.axisLabel, formatter: (v) => (v === 0 ? '0' : s === 'log' ? sci(v, 0).replace('1 × ', '') : sci(v, 0)) } },
    tooltip: { ...tip, formatter: (p) => p.data?.[2] ? `<b>${esc(p.data[2])}</b><br>${esc(p.data[3] || '')}<br>${fmtDate(new Date(p.value[0]).toISOString())}<br>${sci(p.value[1], 1)} calculations` : p.seriesName },
    series: [
      { name: 'Other models', type: 'scatter', symbolSize: 5, itemStyle: { color: 'rgba(135,148,165,0.6)' }, data: pts.filter((m) => !m.frontier).map((m) => [ts(m.date), m.flop, m.model, m.org]) },
      { name: 'Biggest at the time', type: 'scatter', symbolSize: 9, itemStyle: { color: C.cyan, shadowBlur: 8, shadowColor: C.cyan }, data: pts.filter((m) => m.frontier).map((m) => [ts(m.date), m.flop, m.model, m.org]) },
      { name: 'Trend', type: 'line', showSymbol: false, silent: true, data: fitLine, lineStyle: { color: C.violet, width: 2, type: 'dashed' } },
    ],
  });
  scaledChart($('chart-compute'), build);
  how('compute-how', `<p>Training compute is the total number of calculations used to train a model, counted in FLOP (floating-point operations). For the biggest models it has grown about ${d.fit.growthPerYear.toFixed(1)}× a year since ${yearOf(d.fit.from)}. ${esc(rateSentence({ doublingDays: d.fit.doublingDays, range: d.fit.doublingDaysLow95 ? { low: d.fit.doublingDaysLow95, high: d.fit.doublingDaysHigh95 } : null, rangeSource: "Our fit's" }))} The fit is ours (least squares through ${d.fit.n} models that were among the largest when they came out); Epoch AI publishes no range for it.</p>
    <p><strong>As time:</strong> ${cs.map((c) => `if the biggest training run of ${c.year} (${esc(c.base.model)}, ${esc(sci(c.base.flop, 1))}) took one second, ${esc(c.to.model)} (${esc(sci(c.to.flop, 1))}, ${esc(fmtDate(c.to.date))}) would take about ${esc(c.duration)}`).join('; ')}. Times scale with the number of calculations.</p>
    ${SCALE_HOW}`);
}

// ---------------------------------------------------------------- tests (benchmarks)
function renderBench(D) {
  const d = D.epoch_benchmarks.data;
  fill('bench-lead', `Best scores over time on ${d.benchmarks.length} of the hardest tests for AI.`);
  const series = d.benchmarks.map((b, i) => {
    const pts = b.records.map((r) => [ts(r.date), +(r.value * 100).toFixed(1), r.model]);
    pts.push([ts(b.lastDate), +(b.best.value * 100).toFixed(1), b.best.model]);
    return { name: b.label, type: 'line', step: 'end', data: pts, showSymbol: false, lineStyle: { width: 3, color: SERIES[i] }, itemStyle: { color: SERIES[i] },
      endLabel: { show: true, color: SERIES[i], fontFamily: 'monospace', formatter: () => `${(b.best.value * 100).toFixed(0)}%` } };
  });
  baseChart($('chart-bench'), {
    grid: { left: 8, right: 52, top: 54, bottom: 8, containLabel: true },
    xAxis: timeAxis(),
    yAxis: { type: 'value', min: 0, max: 100, ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: '{value}%' } },
    tooltip: { ...tip, trigger: 'axis', formatter: (ps) => `${fmtDate(new Date(ps[0].value[0]).toISOString())}<br>${ps.map((p) => `<span style="color:${p.color}">●</span> ${esc(p.seriesName)}: ${p.value[1]}% <span style="color:${C.dim}">(${esc(p.value[2])})</span>`).join('<br>')}` },
    series,
  });
  $('bench-list').innerHTML = d.benchmarks.map((b, i) => `<li><span class="swatch" style="background:${SERIES[i]}"></span><strong>${esc(b.label)}</strong>
    <span class="mono">${(b.best.value * 100).toFixed(1)}%</span> <span class="small">by ${esc(b.best.model)}, ${esc(fmtDate(b.best.date))}</span>
    ${b.saturated ? `<span class="badge stale" title="Best score is within ${Math.round(d.saturationMargin * 100)} points of the highest score Epoch thinks is possible (${Math.round(b.ceiling * 100)}%)">Saturated</span>` : ''}
    <span class="small">${esc(b.about)}</span></li>`).join('');
  fill('bench-how', `Each line is the best score any model had reached by that date on a hard test (benchmark), from Epoch AI's benchmark hub. When the best score comes within ${Math.round(d.saturationMargin * 100)} points of what the test allows, the test is "saturated": it no longer tells strong models apart.`);
  d.benchmarks.forEach((b) => trackValue(`bench-${b.id}`, Math.round(b.best.value * 1000) / 1000));
}

// ---------------------------------------------------------------- AI chips
function renderCapacity(D) {
  const d = D.epoch_capacity.data;
  fill('capacity-lead', `All AI chips sold since 2022 grew ${aboutTimes(d.growthLastYear.factor)}× in just one year.`);
  const days = (ts(d.growthLastYear.to) - ts(d.growthLastYear.from)) / DAY_MS;
  const color = (i) => SERIES[i % SERIES.length];
  const build = (s) => ({
    grid: { left: 8, right: 16, top: 74, bottom: 8, containLabel: true },
    xAxis: timeAxis(),
    yAxis: { type: s === 'log' ? 'log' : 'value', logBase: 10, ...axisCommon, ...yName('Chips sold since 2022', s), axisLabel: { ...axisCommon.axisLabel, formatter: (v) => compactNumber(v) } },
    tooltip: { ...tip, trigger: 'axis', formatter: (ps) => `Through ${fmtDate(new Date(ps[0].value[0]).toISOString())}<br>${ps.filter((p) => p.value[1] > 0 && p.seriesName !== 'All chip makers').map((p) => `<span style="color:${p.color}">●</span> ${esc(p.seriesName)}: ${compactNumber(p.value[1])}`).join('<br>')}<br><b>Total: ${compactNumber(d.quarters.find((q) => ts(q.date) === ps[0].value[0])?.total || 0)} chips (H100-equivalents)</b>` },
    // Real size: stacked areas (the top edge is the total). Each step ×10: one line per chip maker plus the
    // total, unstacked (stacking on a log scale would distort the bands).
    series: s === 'log'
      ? [{ name: 'All chip makers', type: 'line', showSymbol: false, lineStyle: { width: 2.5, color: C.text }, itemStyle: { color: C.text }, data: d.quarters.map((q) => [ts(q.date), q.total]) },
        ...d.designers.map((name, i) => ({ name, type: 'line', showSymbol: false, lineStyle: { width: 1.5, color: color(i) }, itemStyle: { color: color(i) }, data: d.quarters.filter((q) => q.byDesigner[name] > 0).map((q) => [ts(q.date), q.byDesigner[name]]) }))]
      : d.designers.map((name, i) => ({ name, type: 'line', stack: 'total', areaStyle: { opacity: 0.35 }, showSymbol: false, lineStyle: { width: 1.5, color: color(i) }, itemStyle: { color: color(i) }, data: d.quarters.map((q) => [ts(q.date), q.byDesigner[name] || 0]) })),
  });
  scaledChart($('chart-capacity'), build);
  const rows = d.dataCenters.slice(0, 6).map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.owner)}</td><td class="num">${compactNumber(r.h100e)}</td><td class="num">${r.powerMW ? `${fmtInt(r.powerMW)} MW` : '–'}</td></tr>`).join('');
  how('capacity-how', `<p>All AI chip computing power sold since 2022, by chip maker, from Epoch AI. Chips are counted in units of one Nvidia H100 ("H100-equivalents"), so a newer, faster chip counts as more than one. The total grew ${d.growthLastYear.factor.toFixed(2)}× from ${esc(fmtDate(d.growthLastYear.from))} to ${esc(fmtDate(d.growthLastYear.to))}. ${esc(growthSentence(d.growthLastYear.factor, days))}</p>
    <p><strong>Largest known AI data centers</strong> (Epoch AI):</p>
    <div class="table-wrap"><table class="dc-table"><thead><tr><th scope="col">Data center</th><th scope="col">Owner</th><th scope="col" class="num">Chips (H100-eq.)</th><th scope="col" class="num">Power</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${SCALE_HOW}`);
  trackValue('largestDC', d.dataCenters[0].name, $('card-capacity'));
}

// ---------------------------------------------------------------- Arena
function renderArena(D) {
  const d = D.arena.data;
  const row = (r) => `<li><span class="rank">${r.rank}</span><span>${esc(r.model)} <span class="org">${esc(String(r.org || '').replace(/^./, (c) => c.toUpperCase()))}</span></span><span class="mono">${r.rating}</span></li>`;
  $('arena-list').innerHTML = d.top.slice(0, 5).map(row).join('');
  $('arena-more').innerHTML = d.top.slice(5).map(row).join('');
  trackValue('arenaTop', d.top[0].model, $('card-arena'));
}

// ---------------------------------------------------------------- forecasts (Metaculus)
function renderOdds(D) {
  const ds = D.forecasts;
  const box = $('odds');
  const qs = (ds.data?.questions || []).map((q) => `<li><a href="${esc(q.url)}" rel="noopener">${esc(q.label)}</a>${q.state ? ` <span class="small">(${esc(q.state)}${q.closes ? `, closes ${esc(fmtDate(q.closes))}` : ''})</span>` : ''}</li>`).join('');
  if (ds.status === 'needs-access' || ds.status === 'needs-token' || !ds.data?.questions?.some((q) => q.value !== undefined)) {
    box.innerHTML = '<p class="lead">Waiting for Metaculus to share its forecast numbers with this site.</p>';
    how('odds-how', `<p>Forecasters on Metaculus estimate answers to questions about AI; nobody bets money there. ${ds.status === 'needs-access'
      ? "This site's Metaculus token works, but Metaculus shares community forecasts through its API only with accounts it has granted access. Until then, the numbers are on Metaculus itself:"
      : 'Metaculus shares its community forecasts only with an API token, and none has been added yet. The questions:'}</p><ul>${qs}</ul>`);
    return;
  }
  const fmtVal = (q) => (q.kind === 'binary' ? pct(q.value) : q.kind === 'date' ? fmtDate(q.value) : `${Number(q.value).toFixed(q.value < 10 ? 1 : 0)}`);
  const fmtChange = (q) => {
    if (q.change7d === null || q.change7d === undefined) return '<span class="small">–</span>';
    if (q.kind === 'binary') {
      const pts = q.change7d * 100;
      if (Math.abs(pts) < 0.5) return '<span class="small">no change</span>';
      return `<span class="${pts > 0 ? 'up' : 'down'}">${pts > 0 ? '+' : '−'}${Math.abs(pts).toFixed(0)} pts</span>`;
    }
    if (q.kind === 'date') {
      if (Math.abs(q.change7d) < 1) return '<span class="small">no change</span>';
      return `<span class="${q.change7d < 0 ? 'up' : 'down'}">${Math.abs(q.change7d)} days ${q.change7d < 0 ? 'sooner' : 'later'}</span>`;
    }
    return `<span>${q.change7d > 0 ? '+' : ''}${q.change7d.toFixed(1)}</span>`;
  };
  box.innerHTML = `<table class="odds"><thead><tr><th>Question</th><th class="num">Forecast</th><th class="num">7 days</th></tr></thead><tbody>${ds.data.questions.map((q) => `
    <tr data-q="${q.id}"><td><a href="${esc(q.url)}" rel="noopener">${esc(q.label)}</a></td>
    <td class="num mono val">${esc(fmtVal(q))}</td><td class="num">${fmtChange(q)}</td></tr>`).join('')}</tbody></table>`;
  how('odds-how', `<p>Forecasters on ${esc(ds.data.platform)} estimate answers to questions about AI, and the site combines their guesses into one community forecast. Nobody bets money there. "7 days" is the change over the last week.</p><ul>${ds.data.questions.map((q) => `<li>${esc(q.label)}: ${q.kind === 'date' ? 'median date' : q.kind === 'binary' ? 'chance of yes' : 'median'}${q.forecasters ? `, ${fmtInt(q.forecasters)} forecasters` : ''}</li>`).join('')}</ul>`);
  for (const q of ds.data.questions) trackValue(`fc-${q.id}`, q.value, box.querySelector(`tr[data-q="${q.id}"]`));
}

function renderAgi(D) {
  const ds = D.agi_date;
  const el = $('chart-agi');
  const links = (ds.data?.questions || []).map((q) => `<a href="${esc(q.url)}" rel="noopener">${esc(q.label)}</a>`).join(' · ');
  if (ds.status === 'needs-access' || ds.status === 'needs-token' || !ds.data?.questions?.some((q) => q.series.length)) {
    // Nothing to draw yet: the card stays out of the way until Metaculus shares the history.
    $('card-agi').hidden = true;
    $('card-odds').classList.add('wide');
    $('odds-how')?.insertAdjacentHTML('beforeend', `<p>A chart of how the expected AGI date has moved appears here once Metaculus shares its forecast history: ${links}</p>`);
    return;
  }
  baseChart(el, {
    xAxis: timeAxis(),
    yAxis: { type: 'time', ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: (v) => new Date(v).getUTCFullYear() } },
    tooltip: { ...tip, trigger: 'axis', formatter: (ps) => `${fmtDate(new Date(ps[0].value[0]).toISOString())}<br>${ps.map((p) => `<span style="color:${p.color}">●</span> ${esc(p.seriesName)}: ${fmtDate(new Date(p.value[1]).toISOString())}`).join('<br>')}` },
    series: ds.data.questions.map((q, i) => ({ name: q.label, type: 'line', showSymbol: false, lineStyle: { width: 2.5, color: SERIES[i] }, itemStyle: { color: SERIES[i] }, data: q.series.map((p) => [ts(p.date), ts(p.median)]) })),
  });
  how('agi-how', `<p>The Metaculus community's median date for the first "weakly general" AI system, and for a stronger "general AI" test, as it changed over the years. A falling line means forecasters expect it sooner. ${links}</p>`);
}

// ---------------------------------------------------------------- famous predictions
function renderPredictions(D) {
  const items = D.predictions.data.items;
  const year = new Date(NOW).getUTCFullYear();
  const labels = items.map((p) => `${p.person.replace(/ \(.*\)$/, '')} (${p.saidYear})`);
  const series = [];
  items.forEach((p, i) => {
    const end = p.targetYearHigh || p.targetYear;
    const past = end < year;
    const color = past ? 'rgba(169,182,198,0.45)' : SERIES[i % 2 ? 1 : 0];
    series.push({ type: 'line', data: [[p.saidYear, i], [p.targetYear, i]], showSymbol: false, silent: true, lineStyle: { color, width: 1.5, type: 'dotted' } });
    if (p.targetYearHigh) series.push({ type: 'line', data: [[p.targetYear, i], [p.targetYearHigh, i]], showSymbol: false, silent: true, lineStyle: { color, width: 6, opacity: 0.6 } });
    series.push({ type: 'scatter', data: [{ value: [p.targetYear, i], p }], symbolSize: 12, itemStyle: { color, borderColor: past ? 'transparent' : '#fff', borderWidth: past ? 0 : 1 } });
  });
  const minYear = Math.min(...items.map((p) => p.saidYear)) - 2;
  const maxYear = Math.max(...items.map((p) => p.targetYearHigh || p.targetYear)) + 3;
  series.push({ type: 'line', data: [], markLine: { silent: true, symbol: 'none', label: { formatter: 'now', color: C.green }, lineStyle: { color: C.green, type: 'solid', opacity: 0.6 }, data: [{ xAxis: year }] } });
  baseChart($('chart-predictions'), {
    grid: { left: 8, right: 24, top: 16, bottom: 8, containLabel: true },
    legend: { show: false },
    xAxis: { type: 'value', min: minYear, max: maxYear, ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: (v) => String(v) } },
    yAxis: { type: 'category', data: labels, inverse: true, ...axisCommon, axisLabel: { color: C.muted, fontSize: 11 }, splitLine: { show: false } },
    tooltip: { ...tip, formatter: (prm) => { const p = prm.data?.p; return p ? `<b>${esc(p.person)}</b>, ${p.saidYear}<br>${esc(p.predicts)}<br>Points to: ${p.targetYear}${p.targetYearHigh ? `–${p.targetYearHigh}` : ''}${p.approx ? ' (our reading)' : ''}` : ''; } },
    series,
  });
  $('pred-list').innerHTML = items.map((p) => `<li><span class="who">${esc(p.person)}</span>, ${p.saidYear}: ${esc(p.predicts)} <span class="yr">→ ${p.targetYear}${p.targetYearHigh ? `–${p.targetYearHigh}` : ''}</span>${p.note ? ` <span class="small">${esc(p.note)}</span>` : ''} <a class="small" href="${esc(p.url)}" rel="noopener">source</a></li>`).join('');
}

// ---------------------------------------------------------------- F6: latest AI news, by impact
const FEED_TOP = 10;
function feedItem(i, prevIds) {
  const isNew = prevIds && !prevIds.has(i.id);
  if (isNew) changes.stories++;
  const score = i.impact?.score;
  const sub = i.kind === 'hn'
    ? `<span>${esc(i.site)}</span><a href="${esc(i.discussionUrl)}" rel="noopener">${fmtInt(i.points)} points</a>`
    : `<span class="src-lab">${esc(i.source)}</span>`;
  return `<li class="${isNew ? 'is-new' : ''}">${score ? `<span class="f-score mono" title="Impact score ${score} of 7">${score}</span>` : ''}<div><a class="title" href="${esc(i.url)}" rel="noopener">${esc(i.title)}</a>${isNew ? ' <span class="badge new">new</span>' : ''}
    <div class="sub">${sub}<span>${esc(timeAgo(i.publishedAt, NOW))}</span></div></div></li>`;
}
function renderFeed(D) {
  const items = D.feed.data.items;
  const prevIds = prevVisit?.feedIds ? new Set(prevVisit.feedIds) : null;
  // The list arrives sorted by impact score, then newest. Real advances lead; everything else waits behind a button.
  const real = items.filter((i) => i.impact?.real);
  const top = real.slice(0, FEED_TOP);
  const rest = items.filter((i) => !top.includes(i));
  $('feed').innerHTML = top.map((i) => feedItem(i, prevIds)).join('') || '<li class="small">No new models or research results in the last few days.</li>';
  $('feed-rest').innerHTML = rest.map((i) => feedItem(i, prevIds)).join('');
  const more = $('feed-more');
  if (rest.length) {
    more.hidden = false;
    more.textContent = `Show all news (${rest.length} more)`;
    more.addEventListener('click', () => {
      const open = $('feed-rest').hidden;
      $('feed-rest').hidden = !open;
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Show less' : `Show all news (${rest.length} more)`;
    });
  }
  snapshot.feedIds = items.map((i) => i.id);
  how('feed-how', `<p>Popular AI stories on Hacker News (at least 100 points, last 48 hours) and posts from official lab blogs (last 10 days), checked every hour. Titles link to the original; titles are the publishers' own words.</p>
    <p>Sorted by the impact score of the model or result each story is about (the number on the left, 1 to 7; see "The biggest advances this year"), then newest first. The first list shows only real advances: new models, records and research results. Everything else, such as product, business, policy and opinion stories, is under "Show all news".</p>`);
}

// ---------------------------------------------------------------- F5: what the experts expect
function renderExperts(D) {
  const items = D.experts.data.items;
  $('experts').innerHTML = items.map((x) => `<li><a href="${esc(x.url)}" rel="noopener">${esc(x.name)}</a> <span class="yr mono">${esc(String(x.year))}</span><span class="x-says">${esc(x.says)}</span></li>`).join('');
  how('experts-how', `<p>Public forecasts chosen for credibility, with faster and slower views side by side. Each sentence is our own short summary; open the link for the full forecast, its method and its caveats. Forecasts are opinions about the future, not measurements.</p><ul>${items.map((x) => `<li><strong>${esc(x.name)}</strong> (${esc(x.publisher)}): ${esc(x.why)} <span class="small">Checked ${esc(fmtDate(x.checked))}.</span></li>`).join('')}</ul>`);
}

// ---------------------------------------------------------------- newest model from each lab
function renderLabs(D) {
  const labs = D.lab_releases.data.labs;
  $('labs').innerHTML = labs.map((l) => {
    const m = l.latestModel;
    return `<li><div><a class="lab" href="${esc(l.site)}" rel="noopener">${esc(l.lab)}</a><div class="model">${m ? esc(m.model) : 'No model on record'}</div></div>
      <div class="days">${m ? esc(daysAgoText(Math.floor((NOW - ts(m.date)) / DAY_MS))) : '–'}</div></li>`;
  }).join('');
  how('labs-how', `<p>The newest model from each major lab in Epoch AI's records, and how long ago it came out.</p><ul>${labs.filter((l) => l.latestModel).map((l) => `<li>${esc(l.lab)}: ${esc(l.latestModel.model)}, ${esc(fmtDate(l.latestModel.date))}, dated by <a href="${esc(l.latestModel.datedByUrl)}" rel="noopener">${esc(l.latestModel.datedBy)}</a></li>`).join('')}</ul>`);
}

// ---------------------------------------------------------------- arXiv
function renderArxiv(D) {
  const d = D.arxiv.data;
  // F8: never a weekend 0 as the headline. The data keeps the last day that had papers.
  const hist = Object.entries(d.history).sort();
  let la = d.latestAnnouncement;
  if (!(la.count > 0) && hist.length) la = { date: hist[hist.length - 1][0], count: hist[hist.length - 1][1] };
  $('arxiv').innerHTML = `
    <div><div class="big">${fmtInt(la.count)}</div><div class="lbl">new on ${esc(fmtDate(la.date))}</div></div>
    <div><div class="big">${fmtInt(d.weekSubmitted.count)}</div><div class="lbl">in the past week</div></div>`;
  how('arxiv-how', `<p>Papers in arXiv's AI, machine learning and language categories (cs.AI, cs.LG, cs.CL), each counted once. "New on" = the latest daily announcement (new papers and cross-lists; replacements not counted). arXiv announces papers on weekday evenings, US time, so weekends add none and the last weekday is shown. "In the past week" = papers submitted ${esc(fmtDate(d.weekSubmitted.from))} to ${esc(fmtDate(d.weekSubmitted.to))}.</p>`);
  trackValue('arxivToday', la.count, $('card-arxiv'));
  if (hist.length < 2) {
    $('chart-arxiv').outerHTML = '<p class="small">A day-by-day chart appears here once a few announcement days have been recorded.</p>';
    return;
  }
  baseChart($('chart-arxiv'), {
    grid: { left: 4, right: 4, top: 8, bottom: 4, containLabel: true },
    legend: { show: false },
    xAxis: { type: 'category', data: hist.map(([k]) => k.slice(5)), ...axisCommon },
    yAxis: { type: 'value', ...axisCommon, splitNumber: 2 },
    tooltip: { ...tip, trigger: 'axis' },
    series: [{ type: 'bar', data: hist.map(([, v]) => v), itemStyle: { color: C.cyan, borderRadius: [2, 2, 0, 0] } }],
  });
}

// ---------------------------------------------------------------- milestones
function renderMilestones(D) {
  const items = D.milestones.data.items;
  const ol = $('timeline');
  const detail = $('milestone-detail');
  const key = (m) => `${m.date}|${m.title}`;
  const prev = prevVisit?.milestones ? new Set(prevVisit.milestones) : null;
  ol.innerHTML = items.map((m, i) => {
    const isNew = prev && !prev.has(key(m));
    if (isNew) changes.milestones++;
    return `<li class="${isNew ? 'is-new' : ''}"><button type="button" data-i="${i}" aria-pressed="false"><span class="yr">${esc(String(m.date).slice(0, 4))}</span><span class="dot"></span><span class="ttl">${esc(m.title)}</span></button></li>`;
  }).join('');
  snapshot.milestones = items.map(key);
  const show = (i) => {
    const m = items[i];
    ol.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.i) === i)));
    detail.innerHTML = `<strong>${esc(fmtDate(m.date))}: ${esc(m.title)}.</strong> ${esc(m.text)} <a href="${esc(m.url)}" rel="noopener">Source</a>`;
  };
  ol.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (b) show(Number(b.dataset.i));
  });
  show(items.length - 1);
  ol.scrollLeft = ol.scrollWidth;
}

// ---------------------------------------------------------------- if this pace continues
function renderProjections(D) {
  const ps = projections({ metr: D.metr_horizon?.data, compute: D.epoch_compute?.data });
  const short = { workmonth: 'AI finishes tasks that take a person a month', compute100: 'Training runs 100× bigger than today’s biggest' };
  const val = (p) => (p.id === 'workmonth' ? fmtMinutes(p.lastMeasured.value) : `${sci(p.lastMeasured.value, 1)} FLOP`);
  $('projections-list').innerHTML = ps.map((p) => `<li><span class="proj-year mono">~${yearOf(p.central)}</span><span class="proj-what">${esc(short[p.id] || p.what)}</span></li>`).join('') || '<li class="small">Not enough data to project.</li>';
  how('projections-how', `<p>Each line asks one question: if a measured trend kept its rate, when would it reach this point? Trends can bend: growth can slow when computing power, energy or training data run short, or speed up with a new method.</p><ul>${ps.map((p) => `<li><strong>${esc(p.what)}:</strong> around ${yearOf(p.central)} (range ${esc(monthYear(p.early))} to ${esc(monthYear(p.late))}). Rests on: ${esc(p.basis)}. Last measurement: ${esc(p.lastMeasured.model)}, ${esc(val(p))}, ${esc(fmtDate(p.lastMeasured.date))}.${p.caveat ? ` ${esc(p.caveat)}` : ''}</li>`).join('')}</ul>`);
}

// ---------------------------------------------------------------- impact timeline (E6, F2)
const IMPACT_DEFAULT_MIN = 3;
function renderImpact(D) {
  const ds = D.impact;
  const d = ds.data;
  const items = d.items;
  const jitter = (id) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ((h % 1000) / 1000 - 0.5) * 0.5; };
  const point = (i) => ({ value: [ts(i.date), i.score + jitter(i.id)], item: i, symbolSize: 4 + i.score * 2.6,
    itemStyle: i.final ? { color: i.category === 'research' ? C.green : C.cyan, opacity: 0.55 + i.score * 0.06 } : { color: 'transparent', borderColor: i.category === 'research' ? C.green : C.amber, borderWidth: 1.5 } });
  const el = $('chart-impact');
  const option = (min) => ({
    grid: { left: 8, right: 16, top: 30, bottom: 8, containLabel: true },
    legend: { show: false },
    xAxis: timeAxis({ min: ts(d.showFrom), max: NOW }),
    yAxis: { type: 'value', min: min - 0.5 < 1 ? 1 : min - 0.5, max: 7, interval: 1, ...axisCommon, name: 'Impact score (1 to 7)', nameLocation: 'end', nameGap: 10, nameTextStyle: { color: C.muted, fontSize: 11, align: 'left' }, axisLabel: { ...axisCommon.axisLabel, formatter: (v) => (Number.isInteger(v) ? String(v) : '') } },
    tooltip: { ...tip, formatter: (p) => p.data?.item ? `<b>${esc(p.data.item.title)}</b><br>${fmtDate(p.data.item.date)} · score ${p.data.item.score}${p.data.item.final ? '' : ' (may still change)'}<br><span style="color:${C.dim}">Select for details</span>` : '' },
    series: [{ type: 'scatter', data: items.filter((i) => i.score >= min).map(point) }],
  });
  const chart = baseChart(el, option(IMPACT_DEFAULT_MIN));
  $('impact-all').addEventListener('change', (e) => chart?.setOption(chartOption(el, option(e.target.checked ? 1 : IMPACT_DEFAULT_MIN)), { notMerge: true }));
  const detail = $('impact-detail');
  const show = (i) => {
    const parts = i.parts.length ? i.parts.map((p) => `<li>${esc(p.label)}: +${p.points}</li>`).join('') : '<li>No signals beyond the base score of 1.</li>';
    const hist = i.final ? `Final score (made final ${esc(fmtDate(i.finalizedAt || i.date))}).` : `May still change: re-scored on every update until 90 days after ${esc(fmtDate(i.date))}.`;
    const earlier = [i.firstScore !== undefined && i.firstScore !== i.score ? `first scored ${i.firstScore}` : '', i.day30Score !== null && i.day30Score !== undefined && i.day30Score !== i.score ? `${i.day30Score} at 30 days` : ''].filter(Boolean).join(', ');
    const link = i.postTitle ? `<strong>${esc(i.title)}</strong> · Lab post: <a href="${esc(i.url)}" rel="noopener">${esc(i.postTitle)}</a>` : `<a href="${esc(i.url)}" rel="noopener"><strong>${esc(i.title)}</strong></a>`;
    detail.hidden = false;
    detail.innerHTML = `<p>${link}${i.discussionUrl ? ` · <a href="${esc(i.discussionUrl)}" rel="noopener">Hacker News discussion</a>` : ''}</p>
      <p>${esc(fmtDate(i.date))} · <strong>score ${i.score} of 7</strong> (total ${i.raw}) · ${hist}${earlier ? ` Earlier: ${esc(earlier)}.` : ''}${i.rescoredIn ? ' Re-scored once when the research rule was added (version 1.2).' : ''}</p>
      <p class="small">Why it counts: ${esc(i.rule || '')}.</p>
      <ul class="parts"><li>Base: +${IMPACT.base}</li>${parts}</ul>${i.missing?.length ? `<p class="small">Based on fewer signals: ${esc(i.missing.join(', '))} not available or not fresh at the last update.</p>` : ''}`;
  };
  chart?.on('click', (p) => { if (p.data?.item) show(p.data.item); });
  const top = [...items].sort((a, b) => b.raw - a.raw || (a.date < b.date ? 1 : -1)).slice(0, 10);
  const ol = $('impact-top');
  ol.innerHTML = top.map((i, n) => `<li><button type="button" data-n="${n}"><span class="score mono">${i.score}</span> <span>${esc(i.title)}</span> <span class="small">${esc(monthYear(i.date))}</span></button></li>`).join('');
  ol.addEventListener('click', (e) => { const b = e.target.closest('button[data-n]'); if (b) show(top[Number(b.dataset.n)]); });
  const r = IMPACT.records;
  const bf = d.backfill;
  const total = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const shownDefault = items.filter((i) => i.score >= IMPACT_DEFAULT_MIN).length;
  const exGroups = [...REAL_ADVANCE.exclude, REAL_ADVANCE.old, { id: 'other', label: 'not a new model, a record or a research result' }];
  const exLabel = (id) => exGroups.find((g) => g.id === id)?.label || id;
  how('impact-how', `<p><strong>What is on the chart.</strong> Only real advances since ${esc(fmtDate(d.showFrom))}: new AI models in Epoch AI's or METR's records (blue), new records on measures tracked on this page (they belong to a model), and research results (green). ${fmtInt(shownDefault)} items score ${IMPACT_DEFAULT_MIN} or more and are shown; "Show smaller advances" adds the ${fmtInt(items.length - shownDefault)} that score 2. Solid dots are final; hollow ones may still change.</p>
    <p><strong>Left out:</strong> ${fmtInt(total(d.excluded))} news items that are not advances (${Object.entries(d.excluded || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(exLabel(k))}: ${fmtInt(n)}`).join('; ')}), and ${fmtInt(d.minor || 0)} minor items that scored 1.</p>
    <p><strong>The rules</strong> (whole words, case ignored; exclusions are checked first): ${REAL_ADVANCE.exclude.map((g) => `<em>${esc(g.label)}</em>: ${g.words.map(esc).join(', ')}`).join('. ')}. A headline ending in a question mark, or an older item posted again ("(2021)"), is left out too. A <em>research result</em> is a title that states one (${REAL_ADVANCE.result.map(esc).join(', ')}), or a science or math topic (${REAL_ADVANCE.topic.map(esc).join(', ')}) from a lab's own pages or a paper, or a paper with at least ${REAL_ADVANCE.paperAttention} Hacker News points.</p>
    <p><strong>The score</strong> = ${IMPACT.base} + records and research + notable + coverage + attention, rounded to a whole number from ${IMPACT.min} to ${IMPACT.max}.</p>
    <ul>
      <li><strong>Records and research</strong> (together up to ${r.cap}): a new top point on METR's task-length chart +${r.metr}; a new top score on Epoch AI's Capabilities Index +${r.eci}; a new best on a test tracked on this page +${r.benchmark} each (up to ${r.benchmarkMax}); a research result +${IMPACT.research.result}, plus ${IMPACT.research.primary} when it comes from a lab or a paper.</li>
      <li><strong>Notable</strong>: listed in Epoch AI's notable-models database, +${IMPACT.notable}.</li>
      <li><strong>Coverage</strong>: +${IMPACT.coverage.perExtraSource} for each independent type of source beyond the first, up to ${IMPACT.coverage.cap}. Types: ${Object.values(SOURCE_TYPES).map(esc).join(', ')}.</li>
      <li><strong>Attention</strong>: Hacker News points on a log scale, 0 at ${fmtInt(IMPACT.attention.minPoints)}, ${IMPACT.attention.cap} at ${fmtInt(IMPACT.attention.fullPoints)} or more, so a viral story cannot dominate.</li>
    </ul>
    <p>The highest possible total is ${MAX_TOTAL}, which rounds to ${Math.round(MAX_TOTAL)}; no mix of these signals reaches ${IMPACT.max}, because they cannot see changes to daily life. New items are re-scored on every update; at ${IMPACT.provisionalDays} days the score becomes final, because METR and Epoch often measure or list a model weeks after its release. Items made final before the research rule existed were re-scored once when it was added (version 1.2) and say so.</p>
    <p><strong>What the numbers mean</strong> (fixed anchors as a guide; not scored or drawn):</p>
    <ul class="rubric">${RUBRIC.map((x) => `<li><span class="score mono">${x.score}</span> ${esc(x.text)}</li>`).join('')}</ul>
    ${bf ? `<p class="small">Items before ${esc(fmtDate(bf.to))} come from a one-time backfill (${esc(fmtDate(bf.from))} to ${esc(fmtDate(bf.to))}) and were scored as final. ${bf.notes.map(esc).join(' ')}</p>` : ''}`);
}

// ---------------------------------------------------------------- main
function sinceLastVisit() {
  const el = $('since-last-visit');
  if (!prevVisit?.t) return;
  const parts = [];
  if (changes.stories) parts.push(`${changes.stories} new ${changes.stories === 1 ? 'story' : 'stories'}`);
  if (changes.numbers) parts.push(`${changes.numbers} updated ${changes.numbers === 1 ? 'number' : 'numbers'}`);
  if (changes.milestones) parts.push(`${changes.milestones} new ${changes.milestones === 1 ? 'milestone' : 'milestones'}`);
  el.textContent = `Since your last visit ${timeAgo(new Date(prevVisit.t).toISOString(), NOW)}: ${parts.length ? parts.join(', ') : 'nothing new yet'}.`;
  el.hidden = false;
}

async function main() {
  const D = await loadAll();
  const card = (id) => $(id);
  for (const el of document.querySelectorAll('article[data-dataset]')) renderMeta(el, D[el.dataset.dataset]);
  const has = (n) => D[n] && D[n].data;
  safe('switches', null, setupSwitches);
  safe('hero', null, () => renderHero(D));
  safe('counters', null, () => renderCounters(D));
  if (has('metr_horizon')) safe('doubling', card('card-double'), () => renderDoubling(D));
  if (has('metr_horizon')) safe('METR', card('card-metr'), () => renderMetr(D));
  if (has('epoch_compute')) safe('compute', card('card-compute'), () => renderCompute(D));
  if (has('epoch_capacity')) safe('capacity', card('card-capacity'), () => renderCapacity(D));
  if (has('epoch_eci')) safe('ECI', card('card-eci'), () => renderEci(D));
  if (has('epoch_benchmarks')) safe('benchmarks', card('card-bench'), () => renderBench(D));
  if (has('arena')) safe('arena', card('card-arena'), () => renderArena(D));
  if (has('impact')) safe('impact', card('card-impact'), () => renderImpact(D));
  safe('projections', card('card-projections'), () => renderProjections(D));
  if (D.forecasts) safe('odds', card('card-odds'), () => renderOdds(D));
  if (D.agi_date) safe('agi', card('card-agi'), () => renderAgi(D));
  if (has('predictions')) safe('predictions', card('card-predictions'), () => renderPredictions(D));
  if (has('feed')) safe('feed', card('card-feed'), () => renderFeed(D));
  if (has('experts')) safe('experts', card('card-experts'), () => renderExperts(D));
  if (has('lab_releases')) safe('labs', card('card-labs'), () => renderLabs(D));
  if (has('arxiv')) safe('arxiv', card('card-arxiv'), () => renderArxiv(D));
  if (has('milestones')) safe('milestones', card('card-milestones'), () => renderMilestones(D));
  sinceLastVisit();
  // Keep earlier numbers for keys this visit could not read, so a broken source does not erase them.
  saveVisit({
    ...snapshot,
    values: { ...(prevVisit?.values || {}), ...snapshot.values },
    feedIds: snapshot.feedIds.length ? snapshot.feedIds : prevVisit?.feedIds || [],
    milestones: snapshot.milestones.length ? snapshot.milestones : prevVisit?.milestones || [],
  });
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => charts.forEach((c) => c.resize()), 150); });
  document.documentElement.dataset.ready = 'true';
}

if (window.echarts) main();
else window.addEventListener('load', main, { once: true });
