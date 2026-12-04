// AI progress, now: renders every card from the data files saved with the site.
// Each card is rendered on its own; one broken data file never breaks the others.
import { esc, fmtDate, fmtInt, timeAgo, daysAgoText, fmtMinutes, sci, pct, compactNumber } from './format.js';
import { fitValueAt, METER, DAY_MS, measurementAgeDays, MAX_TICKING_AGE_DAYS } from './trends.js';
import { tickerSpecs, tickerView } from './tickers.js';

const DATASETS = ['metr_horizon', 'epoch_eci', 'epoch_compute', 'epoch_benchmarks', 'epoch_capacity', 'arena', 'forecasts', 'agi_date',
  'predictions', 'feed', 'lab_releases', 'arxiv', 'milestones', 'meter'];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const NOW = Date.now();

const C = { cyan: '#4fe3ff', violet: '#b9a9ff', green: '#63f0a7', amber: '#ffbd59', red: '#ff7a8a', text: '#e8eef5', muted: '#a9b6c6', dim: '#8794a5', line: '#1c2838', pink: '#ff8fd0' };
const SERIES = [C.cyan, C.violet, C.amber, C.green, C.pink, C.red];
const charts = [];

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
  if (ds.status === 'needs-token') return false;
  if (!ds.fetchedAt) return true;
  return NOW - new Date(ds.fetchedAt).getTime() > (ds.staleAfterHours || 24) * 3.6e6;
}

// ---------------------------------------------------------------- "new since your last visit"
const VISIT_KEY = 'ai-progress-now.lastVisit.v1';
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

// ---------------------------------------------------------------- shared card footer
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
  if (ds && ds.status === 'needs-token') bits.push('<span class="badge token" title="This source needs an API token that has not been added yet">Needs token</span>');
  else if (ds && ds.status === 'error') bits.push('<span class="badge error">No data</span>');
  else if (isStale(ds)) bits.push(`<span class="badge stale" title="${esc(ds?.note || 'Older than expected')}">Stale</span>`);
  if (meta) meta.innerHTML = bits.join('');
  if (ds && ds.status !== 'needs-token' && isStale(ds)) {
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
function baseChart(el, option) {
  if (!window.echarts || !el) return null;
  const chart = window.echarts.init(el, null, { renderer: 'canvas' });
  // Legends wrap on narrow screens: leave more room above the plot there.
  const narrow = el.clientWidth < 560;
  if (option.grid && narrow && option.grid.top < 60) option.grid = { ...option.grid, top: option.grid.top + 26 };
  chart.setOption({
    animation: !reducedMotion,
    animationDuration: 700,
    textStyle: { fontFamily: getComputedStyle(document.body).fontFamily, color: C.muted },
    grid: { left: 8, right: 16, top: narrow ? 60 : 34, bottom: 8, containLabel: true },
    tooltip: { trigger: 'item', backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text, fontSize: 13 }, confine: true },
    legend: { top: 0, left: 0, textStyle: { color: C.muted, fontSize: 12 }, itemWidth: 12, itemHeight: 8, icon: 'circle' },
    ...option,
  });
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

// ---------------------------------------------------------------- tickers (F2)
function setupTickers(D) {
  const tick = [];
  const specs = tickerSpecs(D);
  // Measurement 90 days old or less: v1 behavior (the estimate ticks as the big number).
  // Older: the measured value is the big number and the estimate is one small "if the trend held" line.
  for (const key of ['horizon', 'compute', 'eci']) {
    const spec = specs[key];
    const card = document.querySelector(`[data-ticker="${key}"]`);
    if (!spec || !card) continue;
    const view = tickerView(spec, NOW);
    card.dataset.mode = view.mode;
    const value = card.querySelector('.t-value');
    const tag = card.querySelector('.t-tag');
    tag.textContent = view.tag;
    if (view.mode === 'held') tag.classList.add('t-real');
    card.querySelector('.t-measured').innerHTML = view.measuredHtml;
    if (view.estimateText) card.querySelector('.t-measured').insertAdjacentHTML('afterend', `<p class="t-estimate">${esc(view.estimateText)}</p>`);
    trackValue(key, spec.last.value, card);
    if (view.mode === 'ticking') tick.push(() => { value.textContent = view.value(Date.now()); });
    else value.textContent = view.value(NOW);
  }
  const a = D.arxiv;
  const arxivCard = document.querySelector('[data-ticker="arxiv"]');
  if (a?.data) {
    const la = a.data.latestAnnouncement;
    arxivCard.querySelector('.t-value').textContent = fmtInt(la.count);
    arxivCard.querySelector('.t-measured').innerHTML = `On ${esc(fmtDate(la.date))}. ${fmtInt(a.data.weekSubmitted.count)} submitted in the past 7 days.`;
    trackValue('arxivToday', la.count, arxivCard);
  }
  for (const card of document.querySelectorAll('.ticker[data-dataset]')) {
    const ds = D[card.dataset.dataset];
    if (ds && ds.status !== 'needs-token' && isStale(ds)) {
      card.classList.add('is-stale');
      card.querySelector('.t-tag')?.insertAdjacentHTML('afterend', `<span class="badge stale" title="${esc(ds.note || 'Older than expected')}">Stale</span>`);
    }
  }
  const run = () => tick.forEach((f) => f());
  run();
  // Smooth ticking; once a minute when the visitor prefers less motion.
  if (tick.length) setInterval(run, reducedMotion ? 60000 : 100);
}

// ---------------------------------------------------------------- meter (F5)
function renderMeter(D) {
  const ds = D.meter;
  const btn = document.getElementById('meter-card');
  const box = document.getElementById('meter-detail');
  if (!ds?.data) { btn.querySelector('.t-value').textContent = '–'; return; }
  const v = ds.data.value;
  btn.querySelector('.t-value').textContent = `${v.toFixed(1)} / 100`;
  requestAnimationFrame(() => { btn.querySelector('.gauge-fill').style.width = `${v}%`; });
  trackValue('meter', Math.round(v * 10) / 10, btn);
  const rows = ds.data.components.map((p) => {
    const input = p.id === 'horizon' ? fmtMinutes(p.input) : p.id === 'agi2030' ? pct(p.input) : p.input.toFixed(2);
    const age = p.measured ? measurementAgeDays(p.measured.date, NOW) : null;
    const when = p.measured ? `<br><span class="small">${esc(p.measured.model)}, ${esc(fmtDate(p.measured.date))}${age > MAX_TICKING_AGE_DAYS ? `, over ${MAX_TICKING_AGE_DAYS} days ago` : ''}</span>` : '';
    return `<tr><td>${esc(p.label)}${when}</td><td class="num">${esc(input)}</td><td class="num">${p.score.toFixed(1)}</td></tr>`;
  }).join('');
  const missing = ds.data.missing.length ? `<p>Not included right now: ${ds.data.missing.map(esc).join('; ')}.</p>` : '';
  box.innerHTML = `
    <p><strong>This is a toy, not a forecast.</strong> It squeezes a few real measurements onto one 0–100 scale for fun. The scale ends are arbitrary choices, so 100 does not mean "singularity reached". Every part uses the last real measurement, never a trend estimate.</p>
    <table><thead><tr><th>Part</th><th class="num">Measured</th><th class="num">Score</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td><strong>Meter (average of the parts)</strong></td><td></td><td class="num"><strong>${v.toFixed(1)}</strong></td></tr></tfoot></table>
    ${missing}
    <div class="formula">task length score = 100 × ln(minutes) ÷ ln(${fmtInt(METER.horizonMaxMinutes)})   (1 minute = 0, 2,000 work hours = 100)
capability score  = 100 × (top index − ${METER.eciMin}) ÷ (${METER.eciMax} − ${METER.eciMin})
odds score        = 100 × Metaculus chance of weakly general AI before 2030
meter             = average of the scores that are available</div>`;
  btn.addEventListener('click', () => {
    const open = box.hidden;
    box.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  });
}

// ---------------------------------------------------------------- D1 METR
function renderMetr(D) {
  const ds = D.metr_horizon;
  const d = ds.data;
  const primary = d.series.find((s) => s.id === d.primarySeries);
  const label = (id) => d.series.find((s) => s.id === id)?.label || id;
  document.querySelector('[data-fill="metr-doubling"]').textContent = `${Math.round(d.fit.doublingDays)} days (${(d.fit.doublingDays / 30.44).toFixed(1)} months)`;
  const has = (id) => d.models.some((m) => m.series === id);
  const parts = [
    `Trend line and ticker: METR's newest series, measured on its ${primary.label} task suites (published ${fmtDate(primary.published)}). The solid line is METR's own trend through its frontier models, ${fmtDate(d.fit.from)} to ${fmtDate(d.fit.to)}; the dashed part is a trend estimate, not a measurement.`,
    has('th11') ? `Hollow circles: METR's earlier ${label('th11')} results, measured on easier tasks only, so the same model gets a higher number there. They are a separate series and are not in the trend.` : '',
    has('th10') ? `Grey diamonds: ${d.models.filter((m) => m.series === 'th10').length} early models measured with METR's original method (${label('th10')}), also not in the trend.` : '',
    primary.longestTaskMinutes ? `The longest task in the newest suite takes a person about ${fmtInt(primary.longestTaskMinutes / 60)} hours, so lengths far above that cannot be measured yet.` : '',
  ];
  document.querySelector('[data-fill="metr-method"]').textContent = parts.filter(Boolean).join(' ');
  const pt = (m) => ({ value: [ts(m.date), m.p50Minutes], name: m.name, lo: m.p50Low, hi: m.p50High, suite: label(m.series) });
  const fitEnd = new Date(NOW).toISOString().slice(0, 10);
  const fitLine = [d.fit.from, d.fit.to].map((x) => [ts(x), fitValueAt(d.fit, x)]);
  const extLine = [d.fit.to, fitEnd].map((x) => [ts(x), fitValueAt(d.fit, x)]);
  const inSeries = (id, frontier) => d.models.filter((m) => m.series === id && (frontier === undefined || m.isSota === frontier)).map(pt);
  const legendIcon = (name) => (name.endsWith(label('th10')) ? { name, icon: 'diamond' } : name);
  baseChart(document.getElementById('chart-metr'), {
    grid: { left: 8, right: 16, top: 54, bottom: 8, containLabel: true },
    xAxis: timeAxis(),
    yAxis: { type: 'log', logBase: 10, ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: (v) => fmtMinutes(v) } },
    tooltip: { ...{ backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text } }, formatter: (p) => p.data?.name ? `<b>${esc(p.data.name)}</b><br>${fmtDate(new Date(p.value[0]).toISOString())}<br>${fmtMinutes(p.value[1])} at 50% success<br><span style="color:${C.dim}">Tasks: ${esc(p.data.suite)}</span>${p.data.lo ? `<br><span style="color:${C.dim}">95% range ${fmtMinutes(p.data.lo)}–${fmtMinutes(p.data.hi)}</span>` : ''}` : `${p.seriesName}` },
    series: [
      { name: `Frontier (${primary.label})`, type: 'scatter', symbolSize: 10, itemStyle: { color: C.cyan, shadowBlur: 10, shadowColor: C.cyan }, data: inSeries(primary.id, true) },
      { name: `Other (${primary.label})`, type: 'scatter', symbolSize: 7, itemStyle: { color: C.dim }, data: inSeries(primary.id, false) },
      ...(has('th11') ? [{ name: `Earlier: ${label('th11')}`, type: 'scatter', symbolSize: 8, itemStyle: { color: 'transparent', borderColor: C.violet, borderWidth: 1.5, opacity: 0.8 }, data: inSeries('th11') }] : []),
      ...(has('th10') ? [{ name: `Earlier: ${label('th10')}`, type: 'scatter', symbol: 'diamond', symbolSize: 9, itemStyle: { color: 'transparent', borderColor: C.muted, borderWidth: 1.5 }, data: inSeries('th10') }] : []),
      { name: 'Trend', type: 'line', showSymbol: false, data: fitLine, lineStyle: { color: C.cyan, width: 2 }, itemStyle: { color: C.cyan }, silent: true },
      { name: 'Trend estimate', type: 'line', showSymbol: false, data: extLine, lineStyle: { color: C.cyan, width: 2, type: 'dashed' }, itemStyle: { color: C.cyan }, silent: true },
    ],
  });
  const chart = charts[charts.length - 1];
  chart?.setOption({ legend: { data: chart.getOption().series.map((x) => legendIcon(x.name)) } });
}

// ---------------------------------------------------------------- D2 ECI
function renderEci(D) {
  const d = D.epoch_eci.data;
  document.querySelector('[data-fill="eci-rate"]').textContent = d.fit ? d.fit.perYear.toFixed(0) : '…';
  const lastDate = d.models[d.models.length - 1].date;
  const recordLine = [...d.records.map((r) => [ts(r.date), r.value, r.model]), [ts(lastDate), d.top.value, d.top.model]];
  baseChart(document.getElementById('chart-eci'), {
    grid: { left: 8, right: 48, top: 34, bottom: 8, containLabel: true },
    xAxis: timeAxis(),
    yAxis: { type: 'value', scale: true, ...axisCommon },
    tooltip: { backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text }, formatter: (p) => `<b>${esc(p.data[2] || p.data.name)}</b><br>${fmtDate(new Date(p.value[0]).toISOString())}<br>Index: ${Number(p.value[1]).toFixed(1)}` },
    series: [
      { name: 'Models', type: 'scatter', symbolSize: 6, itemStyle: { color: 'rgba(185,169,255,0.55)' }, data: d.models.map((m) => [ts(m.date), m.value, m.model]) },
      { name: 'Best so far', type: 'line', step: 'end', showSymbol: true, symbolSize: 6, data: recordLine, lineStyle: { color: C.cyan, width: 2.5, shadowBlur: 8, shadowColor: C.cyan }, itemStyle: { color: C.cyan },
        endLabel: { show: true, color: C.cyan, fontFamily: 'monospace', formatter: () => d.top.value.toFixed(1) } },
    ],
  });
  const card = document.getElementById('card-eci');
  trackValue('eciTopModel', d.top.model, card);
}

// ---------------------------------------------------------------- D3 compute
function renderCompute(D) {
  const d = D.epoch_compute.data;
  document.querySelector('[data-fill="compute-rate"]').textContent = d.fit.growthPerYear.toFixed(1);
  const start = '2010-01-01';
  const pts = d.models.filter((m) => m.date >= start);
  const fitLine = [d.fit.from, new Date(NOW).toISOString().slice(0, 10)].map((x) => [ts(x), fitValueAt(d.fit, x)]);
  baseChart(document.getElementById('chart-compute'), {
    xAxis: timeAxis(),
    yAxis: { type: 'log', logBase: 10, ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: (v) => sci(v, 0).replace('1 × ', '') } },
    tooltip: { backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text }, formatter: (p) => p.data?.[2] ? `<b>${esc(p.data[2])}</b><br>${esc(p.data[3] || '')}<br>${fmtDate(new Date(p.value[0]).toISOString())}<br>${sci(p.value[1], 1)} FLOP` : p.seriesName },
    series: [
      { name: 'Other notable models', type: 'scatter', symbolSize: 5, itemStyle: { color: 'rgba(135,148,165,0.6)' }, data: pts.filter((m) => !m.frontier).map((m) => [ts(m.date), m.flop, m.model, m.org]) },
      { name: 'Largest at release', type: 'scatter', symbolSize: 8, itemStyle: { color: C.cyan }, data: pts.filter((m) => m.frontier).map((m) => [ts(m.date), m.flop, m.model, m.org]) },
      { name: `Trend (${d.fit.growthPerYear.toFixed(1)}× a year)`, type: 'line', showSymbol: false, silent: true, data: fitLine, lineStyle: { color: C.violet, width: 2, type: 'dashed' } },
    ],
  });
}

// ---------------------------------------------------------------- D4 benchmarks
function renderBench(D) {
  const d = D.epoch_benchmarks.data;
  const series = d.benchmarks.map((b, i) => {
    const pts = b.records.map((r) => [ts(r.date), +(r.value * 100).toFixed(1), r.model]);
    pts.push([ts(b.lastDate), +(b.best.value * 100).toFixed(1), b.best.model]);
    return { name: b.label, type: 'line', step: 'end', data: pts, showSymbol: false, lineStyle: { width: 2.5, color: SERIES[i] }, itemStyle: { color: SERIES[i] },
      endLabel: { show: true, color: SERIES[i], fontFamily: 'monospace', formatter: () => `${(b.best.value * 100).toFixed(0)}%${b.saturated ? ' (saturated)' : ''}` } };
  });
  baseChart(document.getElementById('chart-bench'), {
    grid: { left: 8, right: 110, top: 54, bottom: 8, containLabel: true },
    xAxis: timeAxis(),
    yAxis: { type: 'value', min: 0, max: 100, ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: '{value}%' } },
    tooltip: { trigger: 'axis', backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text },
      formatter: (ps) => `${fmtDate(new Date(ps[0].value[0]).toISOString())}<br>${ps.map((p) => `<span style="color:${p.color}">●</span> ${esc(p.seriesName)}: ${p.value[1]}% <span style="color:${C.dim}">(${esc(p.value[2])})</span>`).join('<br>')}` },
    series,
  });
  document.getElementById('bench-list').innerHTML = d.benchmarks.map((b, i) => `<li><span class="swatch" style="background:${SERIES[i]}"></span><strong>${esc(b.label)}</strong>
    <span class="mono">${(b.best.value * 100).toFixed(1)}%</span> <span class="small">by ${esc(b.best.model)}, ${esc(fmtDate(b.best.date))}</span>
    ${b.saturated ? `<span class="badge stale" title="Best score is within ${Math.round(d.saturationMargin * 100)} points of the highest score Epoch thinks is possible (${Math.round(b.ceiling * 100)}%)">Saturated</span>` : ''}
    <span class="small">${esc(b.about)}</span></li>`).join('');
  d.benchmarks.forEach((b) => trackValue(`bench-${b.id}`, Math.round(b.best.value * 1000) / 1000));
}

// ---------------------------------------------------------------- D5 capacity
function renderCapacity(D) {
  const d = D.epoch_capacity.data;
  document.querySelector('[data-fill="capacity-growth"]').textContent = d.growthLastYear.factor.toFixed(1);
  const series = d.designers.map((name, i) => ({
    name, type: 'line', stack: 'total', areaStyle: { opacity: 0.35 }, showSymbol: false, lineStyle: { width: 1.5, color: SERIES[i % SERIES.length] }, itemStyle: { color: SERIES[i % SERIES.length] },
    data: d.quarters.map((q) => [ts(q.date), q.byDesigner[name] || 0]),
  }));
  baseChart(document.getElementById('chart-capacity'), {
    grid: { left: 8, right: 16, top: 54, bottom: 8, containLabel: true },
    xAxis: timeAxis(),
    yAxis: { type: 'value', ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: (v) => compactNumber(v) } },
    tooltip: { trigger: 'axis', backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text },
      formatter: (ps) => `Through ${fmtDate(new Date(ps[0].value[0]).toISOString())}<br>${ps.filter((p) => p.value[1] > 0).map((p) => `<span style="color:${p.color}">●</span> ${esc(p.seriesName)}: ${compactNumber(p.value[1])}`).join('<br>')}<br><b>Total: ${compactNumber(ps.reduce((s, p) => s + p.value[1], 0))} H100-equivalents</b>` },
    series,
  });
  document.querySelector('#dc-table tbody').innerHTML = d.dataCenters.slice(0, 6).map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.owner)}</td><td class="num">${compactNumber(r.h100e)}</td><td class="num">${r.powerMW ? `${fmtInt(r.powerMW)} MW` : '–'}</td></tr>`).join('');
  trackValue('largestDC', d.dataCenters[0].name, document.getElementById('card-capacity'));
}

// ---------------------------------------------------------------- D6 arena
function renderArena(D) {
  const d = D.arena.data;
  document.getElementById('arena-list').innerHTML = d.top.map((r) => `<li><span class="rank">${r.rank}</span><span>${esc(r.model)} <span class="org">${esc(String(r.org || '').replace(/^./, (c) => c.toUpperCase()))}</span></span><span class="mono">${r.rating}</span></li>`).join('');
  trackValue('arenaTop', d.top[0].model, document.getElementById('card-arena'));
}

// ---------------------------------------------------------------- F1 forecast odds
function renderOdds(D) {
  const ds = D.forecasts;
  const box = document.getElementById('odds');
  if (ds.status === 'needs-token' || !ds.data?.questions?.some((q) => q.value !== undefined)) {
    const qs = (ds.data?.questions || []).map((q) => `<li><a href="${esc(q.url)}" rel="noopener">${esc(q.label)}</a></li>`).join('');
    box.innerHTML = `<div class="token-box"><strong>Forecast numbers are not connected yet.</strong> Metaculus only shares its community forecasts with a free API token, and none has been added to this site. The questions it will show:<ul>${qs}</ul></div>`;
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
      // Earlier date = expected sooner.
      return `<span class="${q.change7d < 0 ? 'up' : 'down'}">${Math.abs(q.change7d)} days ${q.change7d < 0 ? 'sooner' : 'later'}</span>`;
    }
    return `<span>${q.change7d > 0 ? '+' : ''}${q.change7d.toFixed(1)}</span>`;
  };
  box.innerHTML = `<table class="odds"><thead><tr><th>Question</th><th class="num">Forecast</th><th class="num">7 days</th></tr></thead><tbody>${ds.data.questions.map((q) => `
    <tr data-q="${q.id}"><td><a href="${esc(q.url)}" rel="noopener">${esc(q.label)}</a><div class="small">${q.kind === 'date' ? 'median date' : q.kind === 'binary' ? 'chance of yes' : 'median'} · ${esc(ds.data.platform)}${q.forecasters ? ` · ${fmtInt(q.forecasters)} forecasters` : ''}</div></td>
    <td class="num mono val">${esc(fmtVal(q))}</td><td class="num">${fmtChange(q)}</td></tr>`).join('')}</tbody></table>`;
  for (const q of ds.data.questions) trackValue(`fc-${q.id}`, q.value, box.querySelector(`tr[data-q="${q.id}"]`));
}

// ---------------------------------------------------------------- F3 AGI date over time
function renderAgi(D) {
  const ds = D.agi_date;
  const el = document.getElementById('chart-agi');
  if (ds.status === 'needs-token' || !ds.data?.questions?.some((q) => q.series.length)) {
    el.outerHTML = `<div class="token-box">This chart needs the same free Metaculus API token as the forecast odds. Until it is added, see the questions on Metaculus: ${(ds.data?.questions || []).map((q) => `<a href="${esc(q.url)}" rel="noopener">${esc(q.label)}</a>`).join(' · ')}</div>`;
    return;
  }
  baseChart(el, {
    xAxis: timeAxis(),
    yAxis: { type: 'time', ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: (v) => new Date(v).getUTCFullYear() } },
    tooltip: { trigger: 'axis', backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text }, formatter: (ps) => `${fmtDate(new Date(ps[0].value[0]).toISOString())}<br>${ps.map((p) => `<span style="color:${p.color}">●</span> ${esc(p.seriesName)}: ${fmtDate(new Date(p.value[1]).toISOString())}`).join('<br>')}` },
    series: ds.data.questions.map((q, i) => ({ name: q.label, type: 'line', showSymbol: false, lineStyle: { width: 2.5, color: SERIES[i] }, itemStyle: { color: SERIES[i] }, data: q.series.map((p) => [ts(p.date), ts(p.median)]) })),
  });
}

// ---------------------------------------------------------------- F4 famous predictions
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
  baseChart(document.getElementById('chart-predictions'), {
    grid: { left: 8, right: 24, top: 16, bottom: 8, containLabel: true },
    legend: { show: false },
    xAxis: { type: 'value', min: minYear, max: maxYear, ...axisCommon, axisLabel: { ...axisCommon.axisLabel, formatter: (v) => String(v) } },
    yAxis: { type: 'category', data: labels, inverse: true, ...axisCommon, axisLabel: { color: C.muted, fontSize: 11 }, splitLine: { show: false } },
    tooltip: { backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text }, formatter: (prm) => { const p = prm.data?.p; return p ? `<b>${esc(p.person)}</b>, ${p.saidYear}<br>${esc(p.predicts)}<br>Points to: ${p.targetYear}${p.targetYearHigh ? `–${p.targetYearHigh}` : ''}${p.approx ? ' (our reading)' : ''}` : ''; } },
    series,
  });
  document.getElementById('pred-list').innerHTML = items.map((p) => `<li><span class="who">${esc(p.person)}</span>, ${p.saidYear}: ${esc(p.predicts)} <span class="yr">→ ${p.targetYear}${p.targetYearHigh ? `–${p.targetYearHigh}` : ''}</span>${p.note ? ` <span class="small">${esc(p.note)}</span>` : ''} <a class="small" href="${esc(p.url)}" rel="noopener">source</a></li>`).join('');
}

// ---------------------------------------------------------------- N1 feed
function renderFeed(D) {
  const items = D.feed.data.items;
  const prevIds = prevVisit?.feedIds ? new Set(prevVisit.feedIds) : null;
  document.getElementById('feed').innerHTML = items.map((i) => {
    const isNew = prevIds && !prevIds.has(i.id);
    if (isNew) changes.stories++;
    const sub = i.kind === 'hn'
      ? `<span>${esc(i.site)}</span><span>${fmtInt(i.points)} points</span><a href="${esc(i.discussionUrl)}" rel="noopener">${fmtInt(i.comments)} comments on Hacker News</a>`
      : `<span class="src-lab">${esc(i.source)} (official)</span>`;
    return `<li class="${isNew ? 'is-new' : ''}"><a class="title" href="${esc(i.url)}" rel="noopener">${esc(i.title)}</a>${isNew ? ' <span class="badge new">new</span>' : ''}
      <div class="sub">${sub}<span>${esc(timeAgo(i.publishedAt, NOW))}</span></div></li>`;
  }).join('') || '<li class="small">No stories right now.</li>';
  snapshot.feedIds = items.map((i) => i.id);
}

// ---------------------------------------------------------------- N2 lab releases
function renderLabs(D) {
  const labs = D.lab_releases.data.labs;
  document.getElementById('labs').innerHTML = labs.map((l) => {
    const m = l.latestModel;
    return `<li><div><a class="lab" href="${esc(l.site)}" rel="noopener">${esc(l.lab)}</a><div class="model">${m ? `${esc(m.model)}, ${esc(fmtDate(m.date))}` : 'No model on record'}</div>
      ${m ? `<div class="dated">Dated by <a href="${esc(m.datedByUrl)}" rel="noopener">${esc(m.datedBy)}</a></div>` : ''}</div>
      <div class="days">${m ? esc(daysAgoText(Math.floor((NOW - ts(m.date)) / DAY_MS))) : '–'}</div></li>`;
  }).join('');
}

// ---------------------------------------------------------------- N3 arXiv
function renderArxiv(D) {
  const d = D.arxiv.data;
  document.getElementById('arxiv').innerHTML = `
    <div><div class="big">${fmtInt(d.latestAnnouncement.count)}</div><div class="lbl">announced ${esc(fmtDate(d.latestAnnouncement.date))}</div></div>
    <div><div class="big">${fmtInt(d.weekSubmitted.count)}</div><div class="lbl">submitted in the past 7 days</div></div>`;
  const hist = Object.entries(d.history).sort();
  if (hist.length < 2) {
    document.getElementById('chart-arxiv').outerHTML = '<p class="small">A day-by-day chart appears here once a few announcement days have been recorded.</p>';
    return;
  }
  baseChart(document.getElementById('chart-arxiv'), {
    grid: { left: 4, right: 4, top: 8, bottom: 4, containLabel: true },
    legend: { show: false },
    xAxis: { type: 'category', data: hist.map(([k]) => k.slice(5)), ...axisCommon },
    yAxis: { type: 'value', ...axisCommon, splitNumber: 2 },
    tooltip: { trigger: 'axis', backgroundColor: '#0b1119', borderColor: C.line, textStyle: { color: C.text } },
    series: [{ type: 'bar', data: hist.map(([, v]) => v), itemStyle: { color: C.cyan, borderRadius: [2, 2, 0, 0] } }],
  });
}

// ---------------------------------------------------------------- N4 milestones
function renderMilestones(D) {
  const items = D.milestones.data.items;
  const ol = document.getElementById('timeline');
  const detail = document.getElementById('milestone-detail');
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

// ---------------------------------------------------------------- main
function sinceLastVisit() {
  const el = document.getElementById('since-last-visit');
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
  const card = (id) => document.getElementById(id);
  for (const el of document.querySelectorAll('article[data-dataset]')) renderMeta(el, D[el.dataset.dataset]);
  const has = (n) => D[n] && D[n].data;
  safe('tickers', null, () => setupTickers(D));
  safe('meter', null, () => renderMeter(D));
  if (has('metr_horizon')) safe('METR', card('card-metr'), () => renderMetr(D));
  if (has('epoch_eci')) safe('ECI', card('card-eci'), () => renderEci(D));
  if (has('epoch_compute')) safe('compute', card('card-compute'), () => renderCompute(D));
  if (has('epoch_benchmarks')) safe('benchmarks', card('card-bench'), () => renderBench(D));
  if (has('epoch_capacity')) safe('capacity', card('card-capacity'), () => renderCapacity(D));
  if (has('arena')) safe('arena', card('card-arena'), () => renderArena(D));
  if (D.forecasts) safe('odds', card('card-odds'), () => renderOdds(D));
  if (D.agi_date) safe('agi', card('card-agi'), () => renderAgi(D));
  if (has('predictions')) safe('predictions', card('card-predictions'), () => renderPredictions(D));
  if (has('feed')) safe('feed', card('card-feed'), () => renderFeed(D));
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
