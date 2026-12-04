// Small formatting helpers for the page. Plain English, US formats.

const dateFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', timeZone: 'UTC' });
const intFmt = new Intl.NumberFormat('en-US');

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Accepts YYYY, YYYY-MM, YYYY-MM-DD or a full ISO time. */
export function fmtDate(d) {
  if (!d) return 'unknown';
  const s = String(d);
  if (/^\d{4}$/.test(s)) return s;
  if (/^\d{4}-\d{2}$/.test(s)) return monthFmt.format(new Date(`${s}-01T00:00:00Z`));
  const t = new Date(s.length === 10 ? `${s}T00:00:00Z` : s);
  return Number.isNaN(t.getTime()) ? s : dateFmt.format(t);
}

export function fmtInt(n) {
  return n === null || n === undefined ? '–' : intFmt.format(Math.round(n));
}

export function timeAgo(iso, now = Date.now()) {
  if (!iso) return 'never';
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 90) return 'just now';
  const m = s / 60;
  if (m < 90) return `${Math.round(m)} minutes ago`;
  const h = m / 60;
  if (h < 36) return `${Math.round(h)} hour${Math.round(h) === 1 ? '' : 's'} ago`;
  const d = h / 24;
  if (d < 60) return `${Math.round(d)} days ago`;
  return `${Math.round(d / 30)} months ago`;
}

export function daysAgoText(days) {
  if (days === 0) return 'today';
  if (days === 1) return '1 day ago';
  return `${fmtInt(days)} days ago`;
}

/** Task length in minutes, short form for axes and labels. */
export function fmtMinutes(m) {
  if (m < 1) return `${Math.round(m * 60)} s`;
  if (m < 60) return `${m < 10 ? m.toFixed(1).replace(/\.0$/, '') : Math.round(m)} min`;
  const h = m / 60;
  if (h < 48) return `${h < 10 ? h.toFixed(1).replace(/\.0$/, '') : Math.round(h)} h`;
  const days = h / 24;
  return `${days.toFixed(1)} days`;
}

/** Task length with seconds, for the ticking number. */
export function fmtMinutesPrecise(m) {
  const totalSec = m * 60;
  const h = Math.floor(totalSec / 3600);
  const min = Math.floor((totalSec - h * 3600) / 60);
  const sec = totalSec - h * 3600 - min * 60;
  return `${h} h ${String(min).padStart(2, '0')} min ${sec.toFixed(3).padStart(6, '0')} s`;
}

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export function sci(n, digits = 2) {
  if (!Number.isFinite(n) || n <= 0) return '–';
  const e = Math.floor(Math.log10(n));
  const mant = n / 10 ** e;
  return `${mant.toFixed(digits)} × 10${String(e).split('').map((c) => SUP[c]).join('')}`;
}

export function pct(x, digits = 0) {
  return x === null || x === undefined ? '–' : `${(x * 100).toFixed(digits)}%`;
}

export function compactNumber(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}k`;
  return String(Math.round(n));
}

/** Task length rounded for "about … today" lines: minutes below an hour, whole hours above. */
export function fmtHoursAbout(m) {
  if (m < 60) return `${Math.round(m)} minutes`;
  return `${fmtInt(m / 60)} hours`;
}
