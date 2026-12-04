// Tiny local web server for previewing dist/:  node scripts/serve.mjs [port] [dir]
// For local checks only; the real site is served by GitHub Pages.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT } from './lib/util.mjs';

const port = Number(process.argv[2] || 4173);
const root = path.resolve(ROOT, process.argv[3] || 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.png': 'image/png' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let p = path.join(root, decodeURIComponent(url.pathname));
  if (!p.startsWith(root)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.writeHead(404).end('not found'); return; }
  const body = fs.readFileSync(p);
  const headers = { 'Content-Type': types[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-cache' };
  // Compress like GitHub Pages does, so page-weight checks are realistic.
  if (/gzip/.test(req.headers['accept-encoding'] || '') && /text|json|javascript|svg/.test(headers['Content-Type'])) {
    res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip' }).end(zlib.gzipSync(body));
  } else res.writeHead(200, headers).end(body);
}).listen(port, () => console.log(`Serving ${path.relative(ROOT, root)}/ at http://localhost:${port}/`));
