// Version 1.3 (F5, F7): the parts of the page written at build time, so the key numbers and sentences
// are in the HTML itself (for search engines, link previews and visitors without JavaScript). Computed by
// the same story.js the page uses; the page's JavaScript then redraws and animates the same content.
import fs from 'node:fs';
import path from 'node:path';
import { esc } from '../../site/js/format.js';
import {
  thenNow, thenNowHtml, nextYears, yearsHtml, countdownText, previewLine, faq, faqHtml, summaryText, jsonLd,
  densityHtml, densityYearsHtml, timelineHtml,
} from '../../site/js/story.js';
import { ROOT, readJsonIfExists } from './util.mjs';

export const OG_IMAGE_FILE = 'og.png';
export const OG_INFO_FILE = 'og.json';

/** "https://example.org/x" -> "https://example.org/x/" (the base address always ends in "/"). */
export const withSlash = (u) => (String(u).endsWith('/') ? String(u) : `${u}/`);

export function staticParts(dataDir, site, now = new Date()) {
  const load = (n) => readJsonIfExists(path.join(dataDir, `${n}.json`))?.data || null;
  const metr = load('metr_horizon');
  const compute = load('epoch_compute');
  const bench = load('epoch_benchmarks');
  const milestones = load('milestones');
  const base = withSlash(site.baseUrl);
  const warnings = [];
  const line = metr ? previewLine(metr) : '';

  // The preview image is made on the owner's computer (npm run og) and committed; warn when its line is old.
  const ogInfo = readJsonIfExists(path.join(ROOT, 'site', OG_INFO_FILE));
  if (!fs.existsSync(path.join(ROOT, 'site', OG_IMAGE_FILE))) warnings.push(`site/${OG_IMAGE_FILE} is missing: run "npm run og".`);
  else if (ogInfo && line && ogInfo.line !== line) warnings.push(`The link-preview image says "${ogInfo.line}" but the data now says "${line}": run "npm run og" and commit site/${OG_IMAGE_FILE}.`);
  const imageLine = ogInfo?.line || line;

  const faqItems = faq({ metr, compute });
  const cd = metr ? countdownText(metr, now.getTime()) : null;
  const items = milestones?.items || [];
  const ld = jsonLd({ title: site.title, description: site.description, baseUrl: base, faqItems });

  const html = {
    TITLE: esc(site.title),
    PAGE_TITLE: esc(site.pageTitle || site.title),
    TAGLINE: esc(site.tagline),
    DESCRIPTION: esc(site.description || site.tagline),
    KEYWORDS: esc(site.keywords || ''),
    BASE_URL: esc(base),
    OG_IMAGE: esc(`${base}${OG_IMAGE_FILE}`),
    OG_ALT: esc(`${site.title}: ${imageLine} A rising curve on a dark circuit-board background.`),
    VERIFY: site.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(site.googleSiteVerification)}">` : '',
    // "<" is written as <, so no text inside can end the script element.
    JSONLD: JSON.stringify(ld).replace(/</g, '\\u003c'),
    NOSCRIPT: esc(`${summaryText({ metr, compute })} Turn on JavaScript to see the charts.`),
    THEN_NOW: thenNowHtml(thenNow({ metr, compute, bench })),
    COUNTDOWN: cd ? cd.parts.map((p) => `<span>${esc(p)}</span>`).join(' ') : '–',
    DOUBLING_DAYS: metr?.fit ? String(Math.round(metr.fit.doublingDays)) : '–',
    YEARS: yearsHtml(nextYears({ metr, compute })),
    DENSITY: densityHtml(items, now.getTime()),
    DENSITY_YEARS: densityYearsHtml(now.getTime()),
    TIMELINE: timelineHtml(items),
    FAQ: faqHtml(faqItems),
  };

  const files = {
    // robots.txt works only at the root of a domain. With the custom domain (config/site.yaml baseUrl) the site
    // is that root, so search engines read this file.
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${esc(base)}</loc>\n    <lastmod>${now.toISOString().slice(0, 10)}</lastmod>\n    <changefreq>hourly</changefreq>\n  </url>\n</urlset>\n`,
  };
  return { html, files, warnings, faqItems, jsonLd: ld, line };
}
