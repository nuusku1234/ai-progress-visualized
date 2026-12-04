// Runs one source module: fetch raw data (live or fixture), parse it, write each dataset.
// A source module exports: name, datasets (meta list), getRaw(args), parse(raw, ctx).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from './util.mjs';
import { runDataset } from './dataset.mjs';

export async function runSource(src, args, { log = console.log, now = new Date() } = {}) {
  log(`[${src.name}] ${args.fixtures ? 'fixtures' : 'live'} -> ${args.out}`);
  let parsed = null;
  let err = null;
  try {
    const raw = await src.getRaw(args);
    parsed = await src.parse(raw, { now, args });
  } catch (e) {
    err = e;
  }
  const results = [];
  for (const meta of src.datasets) {
    results.push(
      await runDataset(
        args.out,
        meta,
        async () => {
          if (err) throw err;
          const r = parsed[meta.dataset];
          if (!r) throw new Error('parser returned no result for this dataset');
          return r;
        },
        { log, now },
      ),
    );
  }
  return results;
}

/** Lets each source file run on its own: node scripts/sources/<name>.mjs [--fixtures] [--out dir] */
export function runIfMain(src, importMetaUrl) {
  if (!process.argv[1]) return;
  if (pathToFileURL(path.resolve(process.argv[1])).href !== importMetaUrl) return;
  const args = parseArgs();
  runSource(src, args).then((rs) => {
    process.exitCode = rs.every((r) => r.ok) ? 0 : 1;
  });
}
