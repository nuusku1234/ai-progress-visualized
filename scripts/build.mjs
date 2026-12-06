// Builds the static site into dist/:  node scripts/build.mjs [--data <dir>] [--out <dir>]
// Copies site/, the chart library and the data files; fills in the title from config/site.yaml.
// Version 1.3 (F5, F7): also writes the key numbers and sentences into the HTML itself (from the same
// story.js the page uses), the link-preview and search tags, structured data, robots.txt and sitemap.xml,
// all from the one base address in config/site.yaml.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT, readYaml } from './lib/util.mjs';
import { validateDataset } from './lib/dataset.mjs';
import { staticParts } from './lib/static-page.mjs';

function arg(name, def) {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : def;
}

const dataDir = path.resolve(ROOT, arg('--data', 'data'));
const outDir = path.resolve(ROOT, arg('--out', 'dist'));

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

if (!outDir.startsWith(ROOT)) throw new Error('Refusing to build outside the project folder');
fs.rmSync(outDir, { recursive: true, force: true });
copyDir(path.join(ROOT, 'site'), outDir);

const site = readYaml('config/site.yaml');
const indexPath = path.join(outDir, 'index.html');
const parts = staticParts(dataDir, site);
let html = fs.readFileSync(indexPath, 'utf8');
for (const [k, v] of Object.entries(parts.html)) html = html.replaceAll(`{{${k}}}`, v);
const left = html.match(/\{\{[A-Z_]+\}\}/g);
if (left) throw new Error(`Placeholders left in index.html: ${[...new Set(left)].join(', ')}`);
fs.writeFileSync(indexPath, html);
for (const [f, text] of Object.entries(parts.files)) fs.writeFileSync(path.join(outDir, f), text);
for (const w of parts.warnings) console.warn(`Warning: ${w}`);

// Chart library (Apache-2.0): ship its license and notice with it.
const vendor = path.join(outDir, 'vendor');
fs.mkdirSync(vendor, { recursive: true });
// Found the way Node finds packages, so a copy of the project inside another folder still builds.
let ec = path.dirname(createRequire(import.meta.url).resolve('echarts'));
while (path.basename(ec) !== 'echarts' && path.dirname(ec) !== ec) ec = path.dirname(ec);
fs.copyFileSync(path.join(ec, 'dist', 'echarts.common.min.js'), path.join(vendor, 'echarts.common.min.js'));
for (const f of ['LICENSE', 'NOTICE']) if (fs.existsSync(path.join(ec, f))) fs.copyFileSync(path.join(ec, f), path.join(vendor, `echarts-${f}.txt`));

// Data files: checked against the schema; a bad file is reported but does not stop the build.
const outData = path.join(outDir, 'data');
fs.mkdirSync(outData, { recursive: true });
let n = 0;
const problems = [];
for (const f of fs.existsSync(dataDir) ? fs.readdirSync(dataDir).filter((x) => x.endsWith('.json')) : []) {
  const text = fs.readFileSync(path.join(dataDir, f), 'utf8');
  try {
    validateDataset(JSON.parse(text));
  } catch (e) {
    problems.push(`${f}: ${e.message}`);
  }
  fs.writeFileSync(path.join(outData, f), JSON.stringify(JSON.parse(text)));
  n++;
}
fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

let bytes = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : (bytes += fs.statSync(path.join(d, e.name)).size)));
walk(outDir);
console.log(`Built ${path.relative(ROOT, outDir)}/ with ${n} data files from ${path.relative(ROOT, dataDir) || '.'}/ (${(bytes / 1024).toFixed(0)} KB before compression).`);
if (problems.length) {
  console.warn(`Data files with problems:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
}
