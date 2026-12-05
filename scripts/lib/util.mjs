// Shared helpers for the data scripts: paths, arguments, HTTP fetching, fixtures.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FIXTURES = path.join(ROOT, 'tests', 'fixtures');

// A plain, honest user agent. No personal data.
export const USER_AGENT = 'ai-progress-visualized/1.1 (static open-source dashboard; data fetcher)';

export function parseArgs(argv = process.argv.slice(2)) {
  const args = { fixtures: false, out: null, dryRun: false, stubModel: false, rest: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--fixtures') args.fixtures = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--stub-model') args.stubModel = true;
    else if (a === '--catchup') args.catchup = true; // milestone bot: one-time catch-up (version 1.2)
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--break') args.break = argv[++i]; // failure drill: make this source fail on purpose
    else args.rest.push(a);
  }
  // Fixture runs never overwrite the real data folder unless --out says so.
  args.out = path.resolve(ROOT, args.out || process.env.DATA_DIR || (args.fixtures ? 'tmp/fixture-data' : 'data'));
  return args;
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * GET a URL. Retries once on network errors and 5xx. Never logs headers
 * (they may contain a token).
 * as: 'text' | 'json' | 'buffer'
 */
export async function httpGet(url, { headers = {}, as = 'text', timeoutMs = 45000, retries = 1 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, ...headers },
        signal: ctrl.signal,
        redirect: 'follow',
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} from ${new URL(url).host}`);
        err.status = res.status;
        // Do not retry client errors (4xx): they will not fix themselves.
        if (res.status < 500) throw Object.assign(err, { noRetry: true });
        throw err;
      }
      if (as === 'json') return await res.json();
      if (as === 'buffer') return new Uint8Array(await res.arrayBuffer());
      return await res.text();
    } catch (e) {
      lastErr = e.name === 'AbortError' ? new Error(`Timeout after ${timeoutMs} ms from ${new URL(url).host}`) : e;
      if (e.noRetry || attempt === retries) break;
      await sleep(3000);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

export function readFixture(rel, as = 'text') {
  const p = path.join(FIXTURES, rel);
  if (as === 'buffer') return new Uint8Array(fs.readFileSync(p));
  const text = fs.readFileSync(p, 'utf8');
  return as === 'json' ? JSON.parse(text) : text;
}

export function readYaml(rel) {
  return YAML.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

export function readJsonIfExists(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

export function isoDate(d) {
  return new Date(d).toISOString().slice(0, 10);
}

export function toNumber(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(/,/g, '');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Strip tracking parameters and fragments so duplicates can be found.
export function normalizeUrl(u) {
  try {
    const url = new URL(u);
    url.hash = '';
    for (const k of [...url.searchParams.keys()]) {
      if (/^(utm_|ref$|source$|fbclid|gclid)/i.test(k)) url.searchParams.delete(k);
    }
    url.hostname = url.hostname.replace(/^www\./, '');
    let s = url.toString();
    if (s.endsWith('/')) s = s.slice(0, -1);
    return s.replace(/^http:/, 'https:');
  } catch {
    return String(u || '');
  }
}
