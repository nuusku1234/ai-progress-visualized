// AI Progress, Visualized: renders every card from the data files saved with the site.
// Each card is rendered on its own; one broken data file never breaks the others.
// Version 1.4 ("clear categories, live again"): five categories in one long scroll, each opened by a big
// divider band: 01 the big picture (then and now, the live strip, the doubling squares), 02 latest advances
// (news by period, impact timeline, turning points, labs, papers), 03 what AI can do, 04 computing power and
// chips, 05 what happens next. A sticky bar jumps between them. Key numbers and sentences come from story.js,
// which the build also uses to write them into the static HTML.
import { esc, fmtDate, fmtInt, timeAgo, daysAgoText, fmtMinutes, sci, pct, compactNumber } from './format.js';
import { fitValueAt, METER, DAY_MS, measurementAgeDays, MAX_TICKING_AGE_DAYS } from './trends.js';
import { tickerSpecs, tickerView } from './tickers.js';
import { rateSentence, growthSentence, metrDoublingRange, taskLadder, computeComparisons, yearOf, aboutTimes,
  paperRate, chipRate, nextDoubling, dhms, counterValues, doublingSteps, HUMAN_MARKS } from './speed.js';
import { IMPACT, MAX_TOTAL, RUBRIC, SOURCE_TYPES, REAL_ADVANCE } from './impact.js';
import { CHECK_FILES, updatedAt, isStale as staleBy } from './freshness.js';
import { thenNow, thenNowHtml, nextYears, yearsHtml, densityHtml, densityYearsHtml, timelineHtml, shortModel } from './story.js';
import { newsForPeriod, newSince, isReal, timeOf, PERIODS, DEFAULT_PERIOD, NEWS_DEFAULT, NEWS_FIRST, NEWS_LEFT_OUT } from './news.js';

const DATASETS = ['metr_horizon', 'epoch_eci', 'epoch_compute', 'epoch_benchmarks', 'epoch_capacity', 'arena',
  'predictions', 'news', 'lab_releases', 'arxiv', 'milestones', 'meter', 'impact', 'experts', ...CHECK_FILES];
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

// Version 1.3 (F6): freshness comes from the jobs' last successful checks (freshness.js).
let CHECKS = [];
const isStale = (ds) => staleBy(ds, CHECKS, NOW);

// ---------------------------------------------------------------- "new since your last visit"
const VISIT_KEY = 'ai-progress-visualized.lastVisit.v1';
function readVisit() {
  try { return JSON.parse(window.localStorage.getItem(VISIT_KEY) || 'null'); } catch { return null; }
}
function saveVisit(v) {
  try { window.localStorage.setItem(VISIT_KEY, JSON.stringify(v)); } catch { /* storage blocked: fine */ }
}
const prevVisit = readVisit();
const snapshot = { t: NOW, values: {}, milestones: [] };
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
  const meta = card.querySelector(':scope > details.how > .meta, :scope > .how > .meta');
  const bits = [];
  const upd = updatedAt(ds, CHECKS);
  if (ds && ds.sourceUrl) bits.push(`<span>Source: <a href="${esc(ds.sourceUrl)}" rel="noopener">${sourceLabel(ds)}</a></span>`);
  if (ds && ds.dataAsOf) bits.push(`<span>Data as of ${esc(fmtDate(ds.dataAsOf))}</span>`);
  if (upd) bits.push(`<span>Updated ${esc(timeAgo(upd, NOW))}</span>`);
  let badge = '';
  if (ds && ds.status === 'error') badge = '<span class="badge error">No data</span>';
  else if (isStale(ds)) badge = `<span class="badge stale" title="${esc(ds?.note || 'Not checked as often as expected')}">Stale</span>`;
  if (meta) meta.innerHTML = bits.join('');
  // Freshness problems stay visible on the card itself, not only behind the tap.
  if (badge) card.querySelector('h3, .lead, .cd-label')?.insertAdjacentHTML('afterend', `<p class="card-badge">${badge}</p>`);
  if (ds && isStale(ds)) {
    card.classList.add('is-stale');
    const why = ds.status === 'stale' || ds.status === 'error' ? ds.note : `Last successful check was ${timeAgo(upd, NOW)}, later than expected.`;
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
// Version 1.3 (F6): a narrow chart over a few years shows only the years, so month names never repeat without one.
const yearsOnly = { axisLabel: { ...axisCommon.axisLabel, formatter: { year: '{yyyy}', month: '', day: '', hour: '', minute: '', second: '', millisecond: '' } } };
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

// ---------------------------------------------------------------- 01: then and now
function renderThenNow(D) {
  const cards = thenNow({ metr: D.metr_horizon?.data, compute: D.epoch_compute?.data, bench: D.epoch_benchmarks?.data });
  if (!cards.length) return;
  const dsOf = { work: 'metr_horizon', compute: 'epoch_compute', tests: 'epoch_benchmarks' };
  $('then-now').innerHTML = thenNowHtml(cards);
  for (const c of cards) {
    const el = $(`tn-${c.id}`);
    el.dataset.dataset = dsOf[c.id];
    trackValue(`then-${c.id}`, c.after.value, el.querySelector('.tn-big'));
  }
}

// ---------------------------------------------------------------- 01: the live strip (G2)
// Four numbers: AI chips sold since the page opened, research papers so far today, the countdown to the next
// doubling of AI's work length, and the singularity meter. Each runs at a rate computed from a data file.
const pad = (n) => String(n).padStart(2, '0');
const clockParts = (ms) => { const t = dhms(ms); return [`${t.d}d`, `${pad(t.h)}h`, `${pad(t.m)}m`, `${pad(t.s)}s`]; };

/** A strip cell whose source failed or is late keeps running on the last good data, marked Stale. */
function markStale(cell, ds) {
  if (!cell || !ds || !isStale(ds)) return;
  cell.classList.add('is-stale');
  const why = ds.status === 'stale' || ds.status === 'error' ? ds.note || 'Last update failed' : 'Not checked as often as expected';
  cell.querySelector('.c-tag')?.insertAdjacentHTML('beforeend', ` <span class="badge stale" title="${esc(why)}. Running on the last good data.">Stale</span>`);
}

function renderStrip(D) {
  const opened = Date.now();
  const chips = D.epoch_capacity?.data ? chipRate(D.epoch_capacity.data) : null;
  const papers = D.arxiv?.data ? paperRate(D.arxiv.data) : null;
  const doubling = D.metr_horizon?.data ? nextDoubling(D.metr_horizon.data, opened) : null;
  const int = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  if (chips) {
    how('chips-how', `<p>Rate: Epoch AI's count of AI chips sold by all chip makers grew by ${fmtInt(chips.sold)} from ${esc(fmtDate(chips.from))} to ${esc(fmtDate(chips.to))}, its latest four quarters: about ${fmtInt(chips.perYear / 365.25 / 24)} an hour, one every ${(1 / chips.perSecond).toFixed(1)} seconds. The counter starts at zero when you open the page and runs at that pace; the bar fills until the next chip.</p>
      <p>Chips are counted in units of one Nvidia H100 ("H100-equivalents"), so a newer, faster chip counts as more than one. These are chips sold; Epoch AI does not say when each one is switched on. Source: <a href="${esc(D.epoch_capacity.sourceUrl)}" rel="noopener">${sourceLabel(D.epoch_capacity)}</a>.</p>`);
    markStale($('counter-chips'), D.epoch_capacity);
  } else $('counter-chips')?.remove();
  if (papers) {
    how('papers-how', `<p>Rate: ${fmtInt(papers.count)} papers submitted to arXiv's AI, machine learning and language categories from ${esc(fmtDate(papers.from))} to ${esc(fmtDate(papers.to))}: about ${fmtInt(papers.perDay)} a day, one every ${(86400 / papers.perDay / 60).toFixed(1)} minutes. Counted from midnight UTC. The bar fills until the next paper at that pace.</p>
      <p>The counter runs at that seven-day average, so a weekend never shows zero; arXiv itself announces papers in batches on weekday evenings, US time. Source: <a href="${esc(D.arxiv.sourceUrl)}" rel="noopener">arXiv</a>.</p>`);
    markStale($('counter-papers'), D.arxiv);
  } else $('counter-papers')?.remove();
  // The singularity meter stays (a toy), on the parts it has. A measurement, so it does not tick.
  const m = D.meter?.data;
  if (m) {
    const cell = $('counter-meter');
    cell.querySelector('.c-value').textContent = `${m.value.toFixed(1)} / 100`;
    cell.querySelector('.gauge-fill').style.transform = `scaleX(${(m.value / 100).toFixed(3)})`;
    const rows = m.components.map((p) => {
      const input = p.id === 'horizon' ? fmtMinutes(p.input) : p.input.toFixed(1);
      const age = p.measured ? measurementAgeDays(p.measured.date, NOW) : null;
      const when = p.measured ? `<br><span class="small">${esc(p.measured.model)}, ${esc(fmtDate(p.measured.date))}${age > MAX_TICKING_AGE_DAYS ? `, over ${MAX_TICKING_AGE_DAYS} days ago` : ''}</span>` : '';
      return `<tr><td>${esc(p.label)}${when}</td><td class="num">${esc(input)}</td><td class="num">${p.score.toFixed(1)}</td></tr>`;
    }).join('');
    how('meter-how', `<p><strong>This is a toy, not a forecast.</strong> It squeezes a few real measurements onto one 0–100 scale. The ends of the scale are arbitrary, so 100 does not mean "singularity reached". Every part uses the last real measurement, never a trend estimate, so it moves only when a new measurement arrives.</p>
      <p>It has two parts: METR's task length and Epoch AI's ability score. Until version 1.2 it also had a third, a forecasting site's chance of general AI before 2030; this site never got access to those numbers, so that part was removed (December 2026) and the meter averages the two parts it has.</p>
      <table class="mini"><thead><tr><th>Part</th><th class="num">Measured</th><th class="num">Score</th></tr></thead><tbody>${rows}</tbody>
      <tfoot><tr><td><strong>Meter (average)</strong></td><td></td><td class="num"><strong>${m.value.toFixed(1)}</strong></td></tr></tfoot></table>
      <div class="formula">task length score = 100 × ln(minutes) ÷ ln(${fmtInt(METER.horizonMaxMinutes)})   (1 minute = 0, 2,000 work hours = 100)
capability score  = 100 × (top score − ${METER.eciMin}) ÷ (${METER.eciMax} − ${METER.eciMin})
meter             = average of the two scores</div>`);
    markStale(cell, D.meter);
    trackValue('meter', Math.round(m.value * 10) / 10, null);
  } else $('counter-meter')?.remove();
  // The countdown.
  const cd = $('cd-value');
  if (doubling) {
    const range = metrDoublingRange(D.metr_horizon.data.fit);
    $('dd-days').textContent = String(Math.round(doubling.doublingDays));
    how('countdown-how', `<p>Last measured: AI agents finish, half the time, tasks that take a skilled person ${esc(plainMinutes(doubling.last.value))} (${esc(doubling.last.model)}, released ${esc(fmtDate(doubling.last.date))}; METR, ${esc(doubling.last.series)} tasks).
      METR's trend doubles that length every ${Math.round(doubling.doublingDays)} days${range ? ` (95% range ${Math.round(range.low)} to ${Math.round(range.high)} days)` : ''}. Counting whole doublings from that measurement, the next one falls on <span data-fill="doubling-date">${esc(fmtDate(new Date(doubling.at).toISOString()))}</span>, at about <span data-fill="doubling-len">${esc(plainMinutes(doubling.minutes))}</span>. When it passes, the countdown rolls to the next one. This is the trend continued, not a measurement.</p>`);
    markStale($('countdown'), D.metr_horizon);
  } else if (cd) cd.textContent = '–';
  const spans = () => { if (cd && cd.children.length !== 4) cd.innerHTML = '<span></span> <span></span> <span></span> <span></span>'; return cd ? [...cd.children] : []; };
  const val = (id) => $(`counter-${id}`)?.querySelector('.c-value');
  const chipBar = $('counter-chips')?.querySelector('.c-bar-fill');
  const paperBar = $('counter-papers')?.querySelector('.c-bar-fill');
  let next = doubling;
  // Write a number only when it changes, so the page lays out once a second or so, not every frame.
  const put = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
  const tick = () => {
    const t = Date.now();
    const v = counterValues({ chips, papers }, t, opened);
    if (chips) {
      put(val('chips'), int.format(Math.floor(v.chipsSinceOpen)));
      if (chipBar) chipBar.style.transform = `scaleX(${(v.chipsSinceOpen % 1).toFixed(4)})`;
    }
    if (papers) {
      put(val('papers'), int.format(Math.floor(v.papersToday)));
      if (paperBar) paperBar.style.transform = `scaleX(${(v.papersToday % 1).toFixed(4)})`;
    }
    if (next) {
      if (next.at <= t) { // the doubling date passed while the page was open: roll to the next one
        next = nextDoubling(D.metr_horizon.data, t);
        fill('doubling-date', fmtDate(new Date(next.at).toISOString()));
        fill('doubling-len', plainMinutes(next.minutes));
      }
      const parts = clockParts(next.at - t);
      spans().forEach((s, i) => put(s, parts[i]));
    }
  };
  tick();
  // Smooth when motion is welcome; once a second when the visitor prefers less motion.
  if (reducedMotion) setInterval(tick, 1000);
  else {
    const loop = () => { tick(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}

// ---------------------------------------------------------------- 01: feel the exponential (doubling squares)
function renderDoubling(D) {
  const d = D.metr_horizon.data;
  const steps = doublingSteps(d);
  if (!steps.length) return;
  const svg = $('double-svg');
  const max = steps[steps.length - 1].minutes;
  const S = 380;
  const side = (m) => Math.max(1.2, S * Math.sqrt(m / max));
  // Version 1.3 (F6): faint outlines of every square are drawn first, so the picture never starts as an empty box.
  const ghosts = steps.map((s) => { const w = side(s.minutes); return `<rect class="ghost" x="10" y="${(390 - w).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" rx="1.5"/>`; }).join('');
  svg.innerHTML = ghosts + steps.map((s, i) => {
    const w = side(s.minutes);
    return `<rect class="sq ${s.projected ? 'proj' : 'meas'}" data-i="${i}" x="10" y="${(390 - w).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" rx="1.5"/>`;
  }).join('');
  const rects = [...svg.querySelectorAll('rect.sq')];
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
  $('double-play').addEventListener('click', play);
  if (!reducedMotion && 'IntersectionObserver' in window) {
    show(0); // the first square and its date are there from the start
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); play(); } }, { threshold: 0.35 });
    io.observe($('double-svg'));
  } else show(steps.length - 1);
  const last = d.lastMeasured;
  how('double-how', `<p><strong>The squares.</strong> Each square's area is a task length: how long the task takes a skilled person, for tasks AI agents finish half the time. Squares are ${Math.round(d.fit.doublingDays)} days apart, METR's doubling time${metrDoublingRange(d.fit) ? ` (95% range ${Math.round(metrDoublingRange(d.fit).low)} to ${Math.round(metrDoublingRange(d.fit).high)} days)` : ''}. The faint outlines show where the picture is heading.</p>
    <p><strong>Solid squares are measurements:</strong> the longest task any frontier model in METR's ${esc(d.series.find((s) => s.id === d.primarySeries)?.label || '')} series had been measured at by that date (${steps.filter((s) => !s.projected).map((s) => `${esc(monthYear(s.date))}: ${esc(s.model)}, ${esc(plainMinutes(s.minutes))}`).join('; ')}). Real progress came in uneven jumps.</p>
    <p>The labels give the month a top model was first measured at that length: ${marks.filter((m) => !m.step.projected).map((m) => { const r = m.step.reached.find((x) => x.label === m.label); return r?.model ? `${esc(m.label)} (${esc(plainMinutes(m.minutes))}), ${esc(r.model)}, ${esc(monthYear(r.date))}` : ''; }).filter(Boolean).join('; ')}.</p>
    <p><strong>Dashed squares are not measured:</strong> each doubles the last measurement (${esc(plainMinutes(last.value))}, ${esc(last.model)}, ${esc(fmtDate(last.date))}) once more, if this pace continues. Work week = 40 hours, work month ≈ 167 hours, work year = 2,000 hours. METR's longest task today takes about ${fmtInt((d.series.find((s) => s.id === d.primarySeries)?.longestTaskMinutes || 0) / 60)} hours, so longer lengths could not be measured yet.</p>`);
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
// Version 1.3 (F6): the axis counts in multiples of GPT-3's training run (2020), so its labels are plain,
// distinct numbers ("1,000", "2,000") instead of repeated powers of ten.
function renderCompute(D) {
  const d = D.epoch_compute.data;
  const cs = computeComparisons(d);
  const base = computeComparisons(d, [2020])[0]?.base || cs[cs.length - 1]?.base;
  const unit = base.flop;
  const unitName = shortModel(base.model);
  if (cs.length) fill('compute-lead', `Counting from ${cs[0].year} instead: if that year's biggest AI took one second, today's would take ${cs[0].duration}.`);
  const start = '2010-01-01';
  const pts = d.models.filter((m) => m.date >= start);
  const fitEnd = new Date(NOW).toISOString().slice(0, 10);
  const fitLine = curve(d.fit, d.fit.from, fitEnd).map(([t, v]) => [t, v / unit]);
  const times = (v) => {
    if (v === 0) return '0';
    if (v >= 1) return `${fmtInt(v)}×`;
    const digits = Math.max(0, -Math.floor(Math.log10(v)));
    return `${v.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '')}×`;
  };
  const row = (m) => [ts(m.date), m.flop / unit, m.model, m.org, m.flop];
  const build = (s) => ({
    grid: { left: 8, right: 16, top: 54, bottom: 8, containLabel: true },
    legend: { ...LEGEND, data: ['Biggest at the time', 'Other models', 'Trend'] },
    xAxis: timeAxis(),
    yAxis: { type: s === 'log' ? 'log' : 'value', logBase: 10, ...(s === 'log' ? {} : { min: 0 }), ...axisCommon, ...yName(`Times ${unitName}`, s), axisLabel: { ...axisCommon.axisLabel, formatter: times } },
    tooltip: { ...tip, formatter: (p) => p.data?.[2] ? `<b>${esc(p.data[2])}</b><br>${esc(p.data[3] || '')}<br>${fmtDate(new Date(p.value[0]).toISOString())}<br>${times(p.data[1])} ${esc(unitName)}'s computing<br><span style="color:${C.dim}">${sci(p.data[4], 1)} calculations</span>` : p.seriesName },
    series: [
      { name: 'Other models', type: 'scatter', symbolSize: 5, itemStyle: { color: 'rgba(135,148,165,0.6)' }, data: pts.filter((m) => !m.frontier).map(row) },
      { name: 'Biggest at the time', type: 'scatter', symbolSize: 9, itemStyle: { color: C.cyan, shadowBlur: 8, shadowColor: C.cyan }, data: pts.filter((m) => m.frontier).map(row) },
      { name: 'Trend', type: 'line', showSymbol: false, silent: true, data: fitLine, lineStyle: { color: C.violet, width: 2, type: 'dashed' } },
    ],
  });
  scaledChart($('chart-compute'), build);
  how('compute-how', `<p>Training compute is the total number of calculations used to train a model, counted in FLOP (floating-point operations). The chart counts it in multiples of ${esc(base.model)} (${esc(fmtDate(base.date))}, ${esc(sci(base.flop, 2))} FLOP), the biggest training run of ${yearOf(base.date)}. For the biggest models it has grown about ${d.fit.growthPerYear.toFixed(1)}× a year since ${yearOf(d.fit.from)}. ${esc(rateSentence({ doublingDays: d.fit.doublingDays, range: d.fit.doublingDaysLow95 ? { low: d.fit.doublingDaysLow95, high: d.fit.doublingDaysHigh95 } : null, rangeSource: "Our fit's" }))} The fit is ours (least squares through ${d.fit.n} models that were among the largest when they came out); Epoch AI publishes no range for it.</p>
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
    xAxis: timeAxis(yearsOnly),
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

// ---------------------------------------------------------------- 04: AI chips, and the largest data centers
function renderCapacity(D) {
  const d = D.epoch_capacity.data;
  fill('capacity-lead', `All AI chips sold since 2022 grew ${aboutTimes(d.growthLastYear.factor)}× in just one year.`);
  const days = (ts(d.growthLastYear.to) - ts(d.growthLastYear.from)) / DAY_MS;
  const color = (i) => SERIES[i % SERIES.length];
  const build = (s) => ({
    grid: { left: 8, right: 16, top: 74, bottom: 8, containLabel: true },
    xAxis: timeAxis(),
    yAxis: { type: s === 'log' ? 'log' : 'value', logBase: 10, ...axisCommon, ...yName('Chips sold since 2022', s), axisLabel: { ...axisCommon.axisLabel, formatter: (v) => compactNumber(v) } },
    tooltip: { ...tip, trigger: 'axis', formatter: (ps) => `Through ${fmtDate(new Date(ps[0].value[0]).toISOString())}<br>${ps.filter((p) => p.value[1] > 0 && p.seriesName !== 'All chip makers').map((p) => `<span style="color:${p.color}">●</span> ${esc(p.seriesName)}: ${compactNumber(p.value[1])}`).join('<br>')}<br><b>Total: ${compactNumber(d.quarters.find((q) => ts(q.date) === ps[0].value[0])?.total || 0)} chips, counted in units of one top Nvidia chip</b>` },
    // Real size: stacked areas (the top edge is the total). Each step ×10: one line per chip maker plus the
    // total, unstacked (stacking on a log scale would distort the bands).
    series: s === 'log'
      ? [{ name: 'All chip makers', type: 'line', showSymbol: false, lineStyle: { width: 2.5, color: C.text }, itemStyle: { color: C.text }, data: d.quarters.map((q) => [ts(q.date), q.total]) },
        ...d.designers.map((name, i) => ({ name, type: 'line', showSymbol: false, lineStyle: { width: 1.5, color: color(i) }, itemStyle: { color: color(i) }, data: d.quarters.filter((q) => q.byDesigner[name] > 0).map((q) => [ts(q.date), q.byDesigner[name]]) }))]
      : d.designers.map((name, i) => ({ name, type: 'line', stack: 'total', areaStyle: { opacity: 0.35 }, showSymbol: false, lineStyle: { width: 1.5, color: color(i) }, itemStyle: { color: color(i) }, data: d.quarters.map((q) => [ts(q.date), q.byDesigner[name] || 0]) })),
  });
  scaledChart($('chart-capacity'), build);
  how('capacity-how', `<p>All AI chip computing power sold since 2022, by chip maker, from Epoch AI. Chips are counted in units of one Nvidia H100 ("H100-equivalents"), so a newer, faster chip counts as more than one. The total grew ${d.growthLastYear.factor.toFixed(2)}× from ${esc(fmtDate(d.growthLastYear.from))} to ${esc(fmtDate(d.growthLastYear.to))}. ${esc(growthSentence(d.growthLastYear.factor, days))}</p>
    ${SCALE_HOW}`);
  // Version 1.4 (G4): the largest data centers as bars (length = computing power); the full table is in "How we know".
  const dcs = d.dataCenters.slice(0, 6);
  const top = Math.max(...dcs.map((r) => r.h100e));
  $('dc').innerHTML = `<ol class="dc-list">${dcs.map((r) => `<li><span class="dc-name">${esc(r.name)}</span><span class="dc-num mono">${compactNumber(r.h100e)}</span><span class="dc-bar" aria-hidden="true"><span style="transform:scaleX(${(r.h100e / top).toFixed(3)})"></span></span></li>`).join('')}</ol><p class="dc-unit small">Computing power, in top Nvidia chips</p>`;
  const rows = dcs.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.owner)}</td><td class="num">${compactNumber(r.h100e)}</td><td class="num">${r.powerMW ? `${fmtInt(r.powerMW)} MW` : '–'}</td></tr>`).join('');
  $('dc-table').innerHTML = `<table class="dc-table"><thead><tr><th scope="col">Data center</th><th scope="col">Owner</th><th scope="col" class="num">Chips</th><th scope="col" class="num">Power</th></tr></thead><tbody>${rows}</tbody></table>`;
  trackValue('largestDC', d.dataCenters[0].name, $('card-dc'));
}

// ---------------------------------------------------------------- Arena
function renderArena(D) {
  const d = D.arena.data;
  const row = (r) => `<li><span class="rank">${r.rank}</span><span>${esc(r.model)} <span class="org">${esc(String(r.org || '').replace(/^./, (c) => c.toUpperCase()))}</span></span><span class="mono">${r.rating}</span></li>`;
  $('arena-list').innerHTML = d.top.slice(0, 5).map(row).join('');
  $('arena-more').innerHTML = d.top.slice(5).map(row).join('');
  trackValue('arenaTop', d.top[0].model, $('card-arena'));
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
  series.push({ type: 'line', data: [], markLine: { silent: true, symbol: 'none', label: { formatter: 'now', color: C.green, position: 'start' }, lineStyle: { color: C.green, type: 'solid', opacity: 0.6 }, data: [{ xAxis: year }] } });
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

// ---------------------------------------------------------------- 02: latest AI news, by time period (G3)
const PERIOD_KEY = 'ai-progress-visualized.newsPeriod.v1';
function readPeriod() {
  try { const v = window.localStorage.getItem(PERIOD_KEY); return PERIODS.some((p) => p.id === v) ? v : DEFAULT_PERIOD; } catch { return DEFAULT_PERIOD; }
}
function savePeriod(id) {
  try { window.localStorage.setItem(PERIOD_KEY, id); } catch { /* storage blocked: fine */ }
}
const LEFT_OUT_TEXT = { business: 'business', finance: 'money and markets', drama: 'drama or controversy', policy: 'policy, police and lawsuits', opinion: 'opinions and personal stories', marketing: 'marketing', old: 'old items posted again' };

function newsItem(i) {
  const isNew = prevVisit?.t && timeOf(i.at) > prevVisit.t;
  const real = isReal(i);
  const src = i.kind === 'lab' ? `<span class="src-lab">${esc(i.source)}</span>` : esc(i.source);
  const disc = i.hn ? `https://news.ycombinator.com/item?id=${i.hn}` : '';
  const pts = i.points && disc ? `<a href="${esc(disc)}" rel="noopener">${fmtInt(i.points)} points</a>` : '';
  const when = String(i.at).length === 10 ? fmtDate(i.at) : timeAgo(i.at, NOW);
  return `<li class="${isNew ? 'is-new' : ''}">${real ? `<span class="f-score mono" title="Real advance, impact score ${i.score} of 7">${i.score}</span>` : '<span class="f-dot" aria-hidden="true"></span>'}<div><a class="title" href="${esc(i.url)}" rel="noopener">${esc(i.title)}</a>${isNew ? ' <span class="badge new">new</span>' : ''}
    <div class="sub"><span>${src}</span><span>${esc(when)}</span>${pts}</div></div></li>`;
}

function renderNews(D) {
  const archive = D.news.data;
  const box = $('news-periods');
  box.innerHTML = PERIODS.map((p) => `<button type="button" class="period" data-period="${p.id}" aria-pressed="false">${esc(p.label)}</button>`).join('');
  const more = $('feed-more');
  const all = $('feed-all');
  const lists = { first: $('feed'), more: $('feed-more-list'), rest: $('feed-rest') };
  let state = { more: false, all: false, rest: [] };
  // Under an empty period the left-out stories are "other news", so the button does not contradict "Nothing new".
  const allLabel = () => (state.empty ? `Show other news (${fmtInt(state.rest.length)})` : `Show all news (${fmtInt(state.rest.length)} more)`);
  const draw = (id) => {
    const r = newsForPeriod(archive, id, NOW);
    for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.period === r.period.id));
    $('news-lead').textContent = r.period.order === 'newest'
      ? 'Newest first. Numbers mark real advances.'
      : 'Biggest events first, by impact score.';
    const note = $('news-note');
    note.hidden = !r.note;
    if (r.note) note.textContent = `Before ${fmtDate(r.note.before)}, only stories scoring 2 or more are kept.`;
    if (!r.top.length) {
      // An empty period says so plainly, and offers the next period that has news.
      const next = PERIODS.slice(PERIODS.indexOf(r.period) + 1).find((p) => newsForPeriod(archive, p.id, NOW).top.length);
      lists.first.innerHTML = `<li class="news-empty"><span>${esc(r.period.empty)}</span>${next ? ` <button type="button" class="pill" data-period-jump="${next.id}">Show ${esc(next.label.toLowerCase())}</button>` : ''}</li>`;
    } else lists.first.innerHTML = r.top.slice(0, NEWS_FIRST).map(newsItem).join('');
    lists.more.innerHTML = r.top.slice(NEWS_FIRST).map(newsItem).join('');
    // "Show all news" is filled when it is opened (a year holds more than a thousand stories).
    lists.rest.innerHTML = '';
    lists.more.hidden = true;
    lists.rest.hidden = true;
    state = { id: r.period.id, more: false, all: false, rest: r.rest, empty: !r.top.length };
    more.hidden = r.top.length <= NEWS_FIRST;
    more.textContent = 'Show more';
    more.setAttribute('aria-expanded', 'false');
    all.textContent = allLabel();
    all.setAttribute('aria-expanded', 'false');
    all.hidden = !r.rest.length || !more.hidden;
  };
  more.addEventListener('click', () => {
    state.more = !state.more;
    lists.more.hidden = !state.more;
    more.setAttribute('aria-expanded', String(state.more));
    more.textContent = state.more ? 'Show less' : 'Show more';
    all.hidden = !state.more || !state.rest.length;
  });
  all.addEventListener('click', () => {
    state.all = !state.all;
    if (state.all && !lists.rest.children.length) lists.rest.innerHTML = state.rest.map(newsItem).join('');
    lists.rest.hidden = !state.all;
    all.setAttribute('aria-expanded', String(state.all));
    all.textContent = state.all ? 'Show less' : allLabel();
  });
  const choose = (id) => { savePeriod(id); draw(id); };
  box.addEventListener('click', (e) => { const b = e.target.closest('button[data-period]'); if (b) choose(b.dataset.period); });
  lists.first.addEventListener('click', (e) => { const b = e.target.closest('button[data-period-jump]'); if (b) choose(b.dataset.periodJump); });
  draw(readPeriod());
  if (prevVisit?.t) changes.stories = newSince(archive, prevVisit.t, NOW);
  const hl = archive.headlinesFrom;
  how('feed-how', `<p>Popular AI stories on Hacker News (at least 100 points; a story appears once it is that popular, often hours after it was posted) and posts from official lab blogs, checked every hour. Titles link to the original; titles are the publishers' own words.</p>
    <p><strong>The periods.</strong> "Today" means the last 24 hours. Last hour, today and 7 days list the newest first; a number on the left marks a real advance (a new model, record or research result) and its impact score, 1 to 7 (see "The biggest advances this year"). 30 days, 3 months and a year list the biggest events first, by impact score and then date, one entry per event: a model's lab post and its Hacker News threads count once. The first ${NEWS_FIRST} show at once; "Show more" adds up to ${NEWS_DEFAULT}. Your choice of period is remembered in this browser.</p>
    <p><strong>How far back.</strong> Every headline is kept from ${esc(fmtDate(hl))} (about three months; a headline is kept while its score can still change). Before that, back to ${esc(fmtDate(archive.from))}, only stories and models that scored 2 or more are kept, so the year view lists the bigger events only. Older dates show the day only.</p>
    <p>Stories about ${NEWS_LEFT_OUT.map((id) => LEFT_OUT_TEXT[id]).join(', ')} are only under "Show all news". Sorting uses the same published word rules as the impact timeline, so it makes some mistakes.</p>`);
}

// ---------------------------------------------------------------- milestones (F4: more, and a time line that crowds)
function renderMilestones(D) {
  const items = D.milestones.data.items;
  const ol = $('timeline');
  const detail = $('milestone-detail');
  const key = (m) => `${m.date}|${m.title}`;
  const prev = prevVisit?.milestones ? new Set(prevVisit.milestones) : null;
  const isNew = (m) => prev && !prev.has(key(m));
  changes.milestones += items.filter(isNew).length;
  // Version 1.4: the newest turning points first; "N earlier" brings back the rest, back to 1950.
  const RECENT = 12;
  ol.innerHTML = timelineHtml(items, isNew, { recent: RECENT });
  $('density').innerHTML = densityHtml(items, NOW);
  $('density-years').innerHTML = densityYearsHtml(NOW);
  snapshot.milestones = items.map(key);
  let current = items.length - 1;
  const show = (i) => {
    const m = items[i];
    current = i;
    ol.querySelectorAll('button[data-i]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.i) === i)));
    $('density').querySelectorAll('.tick').forEach((t, n) => t.classList.toggle('on', n === i));
    detail.innerHTML = `<strong>${esc(fmtDate(m.date))}: ${esc(m.title)}.</strong> ${esc(m.text)} <a href="${esc(m.url)}" rel="noopener">Source</a>`;
  };
  ol.addEventListener('click', (e) => {
    if (e.target.closest('button[data-earlier]')) {
      const keep = ol.scrollWidth - ol.scrollLeft;
      ol.innerHTML = timelineHtml(items, isNew);
      ol.scrollLeft = ol.scrollWidth - keep;
      show(current);
      ol.querySelector('button[data-i]')?.focus({ preventScroll: true });
      return;
    }
    const b = e.target.closest('button[data-i]');
    if (b) show(Number(b.dataset.i));
  });
  show(items.length - 1);
  ol.scrollLeft = ol.scrollWidth;
}

// ---------------------------------------------------------------- 05: if this pace continues
function renderProjections(D) {
  const ys = nextYears({ metr: D.metr_horizon?.data, compute: D.epoch_compute?.data });
  const val = (p) => (p.id === 'compute100' ? `${sci(p.lastMeasured.value, 1)} FLOP` : fmtMinutes(p.lastMeasured.value));
  $('projections-list').innerHTML = yearsHtml(ys) || '<li class="small">Not enough data to project.</li>';
  how('projections-how', `<p>Each line asks one question: if a measured trend kept its rate, when would it reach this point? Trends can bend: growth can slow when computing power, energy or training data run short, or speed up with a new method.</p><ul>${ys.map((p) => `<li><strong>${esc(p.what)}:</strong> around ${p.year} (range ${esc(monthYear(p.early))} to ${esc(monthYear(p.late))}). Rests on: ${esc(p.basis)}. Last measurement: ${esc(p.lastMeasured.model)}, ${esc(val(p))}, ${esc(fmtDate(p.lastMeasured.date))}.${p.caveat ? ` ${esc(p.caveat)}` : ''}</li>`).join('')}</ul>`);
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
}

function renderArxivChart(D) {
  const hist = Object.entries(D.arxiv.data.history).sort();
  if (hist.length < 2) {
    $('chart-arxiv').outerHTML = '<p class="small">A daily chart appears after a few more days.</p>';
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

// ---------------------------------------------------------------- impact timeline (E6, F2)
const IMPACT_DEFAULT_MIN = 3;
function renderImpact(D) {
  const ds = D.impact;
  const d = ds.data;
  const items = d.items;
  const jitter = (id) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ((h % 1000) / 1000 - 0.5) * 0.5; };
  // Version 1.3 (F6): up to five of the highest totals carry their names on the chart. A name that would sit on
  // top of one already shown (close in time, same height; this depends on the chart's width) is left out.
  const shortName = (i) => (i.category === 'model' ? i.title.replace(/\s*\([^)]*\)\s*$/, '') : i.title.replace(/\s*\[pdf\]/i, '').split(/\s+/).slice(0, 4).join(' ') + (i.title.split(/\s+/).length > 4 ? '…' : ''));
  const named = new Set();
  {
    const width = $('chart-impact').clientWidth || 600;
    const span = Math.max(1, NOW - ts(d.showFrom));
    const px = (i) => ((ts(i.date) - ts(d.showFrom)) / span) * (width - 60);
    const halfWidth = (i) => shortName(i).length * 3.4 + 6;
    const shown = [];
    for (const i of [...items].sort((a, b) => b.raw - a.raw || (a.date < b.date ? 1 : -1))) {
      if (shown.length >= 5) break;
      if (shown.some((j) => Math.abs(i.score - j.score) < 0.8 && Math.abs(px(i) - px(j)) < halfWidth(i) + halfWidth(j))) continue;
      shown.push(i);
      named.add(i.id);
    }
  }
  const point = (i) => ({ value: [ts(i.date), i.score + jitter(i.id)], item: i, symbolSize: 4 + i.score * 2.6,
    itemStyle: i.final ? { color: i.category === 'research' ? C.green : C.cyan, opacity: 0.55 + i.score * 0.06 } : { color: 'transparent', borderColor: i.category === 'research' ? C.green : C.amber, borderWidth: 1.5 },
    ...(named.has(i.id) ? { label: { show: true, position: 'top', distance: 6, formatter: shortName(i), color: C.text, fontSize: 11, textBorderColor: '#05070b', textBorderWidth: 3 } } : {}) });
  const el = $('chart-impact');
  const option = (min) => ({
    grid: { left: 8, right: 24, top: 34, bottom: 8, containLabel: true },
    legend: { show: false },
    xAxis: timeAxis({ min: ts(d.showFrom), max: NOW }),
    yAxis: { type: 'value', min: Math.max(1, min - 1), max: 7, interval: 1, ...axisCommon, name: 'Impact score (1 to 7)', nameLocation: 'end', nameGap: 10, nameTextStyle: { color: C.muted, fontSize: 11, align: 'left' }, axisLabel: { ...axisCommon.axisLabel, color: C.muted, fontSize: 12, formatter: (v) => String(v) } },
    tooltip: { ...tip, formatter: (p) => p.data?.item ? `<b>${esc(p.data.item.title)}</b><br>${fmtDate(p.data.item.date)} · score ${p.data.item.score}${p.data.item.final ? '' : ' (may still change)'}<br><span style="color:${C.dim}">Select for details</span>` : '' },
    series: [{ type: 'scatter', labelLayout: { hideOverlap: true }, data: items.filter((i) => i.score >= min).map(point) }],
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
  how('impact-how', `<p><strong>What is on the chart.</strong> Only real advances since ${esc(fmtDate(d.showFrom))}: new AI models in Epoch AI's or METR's records (blue), new records on measures tracked on this page (they belong to a model), and research results (green). ${fmtInt(shownDefault)} items score ${IMPACT_DEFAULT_MIN} or more and are shown; "Show smaller advances" adds the ${fmtInt(items.length - shownDefault)} that score 2. Blue dots are models, green dots research results; solid dots are final, hollow ones may still change. The five highest totals are named on the chart; on a narrow screen a name that would cover another is left out.</p>
    <p><strong>Left out:</strong> ${fmtInt(total(d.excluded))} news items that are not advances (${Object.entries(d.excluded || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(exLabel(k))}: ${fmtInt(n)}`).join('; ')}), and ${fmtInt(d.minor || 0)} minor items that scored 1.</p>
    <p><strong>The rules</strong> (whole words, case ignored; exclusions are checked first): ${REAL_ADVANCE.exclude.map((g) => `<em>${esc(g.label)}</em>: ${g.words.map(esc).join(', ')}${g.paths ? `, and links under ${g.paths.map(esc).join(' or ')}` : ''}`).join('. ')}. A headline ending in a question mark, or an older item posted again ("(2021)"), is left out too. A <em>research result</em> is a title that states one (${REAL_ADVANCE.result.map(esc).join(', ')}), or a science or math topic (${REAL_ADVANCE.topic.map(esc).join(', ')}) from a lab's own pages or a paper, or a paper with at least ${REAL_ADVANCE.paperAttention} Hacker News points.</p>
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

// ---------------------------------------------------------------- G1: the sticky category bar
// Highlights the category in view: the last one whose top has passed a line just under the bar. On phones the
// bar scrolls sideways, so the highlighted label is kept in view.
function setupCatbar() {
  const bar = $('catbar');
  if (!bar) return;
  const links = [...bar.querySelectorAll('a[data-cat]')];
  const sections = links.map((a) => $(a.dataset.cat)).filter(Boolean);
  let current = null;
  const update = () => {
    const line = bar.getBoundingClientRect().bottom + Math.min(160, window.innerHeight * 0.25);
    let active = null;
    for (const s of sections) if (s.getBoundingClientRect().top <= line) active = s.id;
    if (active === current) return;
    current = active;
    for (const a of links) {
      const on = a.dataset.cat === active;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      if (on) {
        const inner = a.parentElement;
        const left = a.offsetLeft - (inner.clientWidth - a.offsetWidth) / 2;
        if (inner.scrollWidth > inner.clientWidth) inner.scrollTo({ left: Math.max(0, left), behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    }
    document.documentElement.dataset.cat = active || '';
  };
  let queued = false;
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
}

// ---------------------------------------------------------------- main
function sinceLastVisit() {
  const el = $('since-last-visit');
  if (!prevVisit?.t) return;
  const parts = [];
  if (changes.stories) parts.push(`${changes.stories} new ${changes.stories === 1 ? 'story' : 'stories'}`);
  if (changes.numbers) parts.push(`${changes.numbers} updated ${changes.numbers === 1 ? 'number' : 'numbers'}`);
  if (changes.milestones) parts.push(`${changes.milestones} new ${changes.milestones === 1 ? 'turning point' : 'turning points'}`);
  el.textContent = `Since your last visit ${timeAgo(new Date(prevVisit.t).toISOString(), NOW)}: ${parts.length ? parts.join(', ') : 'nothing new yet'}.`;
  el.hidden = false;
}

async function main() {
  const D = await loadAll();
  CHECKS = CHECK_FILES.map((n) => D[n]).filter((x) => x?.data);
  const card = (id) => $(id);
  const has = (n) => D[n] && D[n].data;
  safe('switches', null, setupSwitches);
  safe('then and now', null, () => renderThenNow(D));
  safe('live strip', null, () => renderStrip(D));
  if (has('metr_horizon')) safe('doubling', card('card-double'), () => renderDoubling(D));
  if (has('metr_horizon')) safe('METR', card('card-metr'), () => renderMetr(D));
  if (has('epoch_compute')) safe('compute', card('card-compute'), () => renderCompute(D));
  if (has('epoch_capacity')) safe('capacity', card('card-capacity'), () => renderCapacity(D));
  if (has('epoch_benchmarks')) safe('benchmarks', card('card-bench'), () => renderBench(D));
  if (has('arena')) safe('arena', card('card-arena'), () => renderArena(D));
  if (has('impact')) safe('impact', card('card-impact'), () => renderImpact(D));
  safe('projections', card('card-projections'), () => renderProjections(D));
  if (has('predictions')) safe('predictions', card('card-predictions'), () => renderPredictions(D));
  if (has('news')) safe('news', card('news'), () => renderNews(D));
  if (has('experts')) safe('experts', card('card-experts'), () => renderExperts(D));
  if (has('lab_releases')) safe('labs', card('card-labs'), () => renderLabs(D));
  if (has('arxiv')) safe('arxiv', card('card-arxiv'), () => renderArxiv(D));
  if (has('milestones')) safe('milestones', card('card-milestones'), () => renderMilestones(D));
  if (has('epoch_eci')) safe('ECI', card('card-eci'), () => renderEci(D));
  if (has('arxiv')) safe('arxiv chart', card('card-arxiv'), () => renderArxivChart(D));
  safe('category bar', null, setupCatbar);
  // Sources, dates and freshness, after the cards are drawn (the then-and-now cards are drawn by the code above).
  for (const el of document.querySelectorAll('[data-dataset]')) renderMeta(el, D[el.dataset.dataset]);
  sinceLastVisit();
  // Keep earlier numbers for keys this visit could not read, so a broken source does not erase them.
  saveVisit({
    ...snapshot,
    values: { ...(prevVisit?.values || {}), ...snapshot.values },
    milestones: snapshot.milestones.length ? snapshot.milestones : prevVisit?.milestones || [],
  });
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => charts.forEach((c) => c.resize()), 150); });
  document.documentElement.dataset.ready = 'true';
}

if (window.echarts) main();
else window.addEventListener('load', main, { once: true });
