// Version 1.3 (F6): "Updated" means the last successful check, not the last change of the data.
// Each scheduled job writes one small status file (data/checks_hourly.json, data/checks_daily.json) with,
// for every dataset it produced, when the job last checked it successfully. A source with nothing new is
// still "updated a few minutes ago"; a card turns stale only when its checks fail (status stale or error)
// or when no successful check happened within the dataset's own limit (staleAfterHours: the job stopped).
// Pure functions, shared by the page and the tests.

export const CHECK_FILES = ['checks_hourly', 'checks_daily'];

const ms = (s) => (s ? new Date(s).getTime() : NaN);

/** The newest successful check of a dataset across the jobs' status files (ISO string or null). */
export function lastGoodCheck(name, checkFiles = []) {
  let best = null;
  for (const f of checkFiles) {
    const at = f?.data?.datasets?.[name]?.lastOkAt;
    if (at && (!best || ms(at) > ms(best))) best = at;
  }
  return best;
}

/** When the card's data was last confirmed: the later of its own write time and its last good check. */
export function updatedAt(ds, checkFiles = []) {
  if (!ds) return null;
  const check = lastGoodCheck(ds.dataset, checkFiles);
  const own = ds.fetchedAt || null;
  if (!check) return own;
  if (!own) return check;
  return ms(check) > ms(own) ? check : own;
}

/** Stale only when the checks failed or the dataset is overdue (no good check within its limit). */
export function isStale(ds, checkFiles = [], nowMs = Date.now()) {
  if (!ds) return true;
  if (ds.status === 'stale' || ds.status === 'error') return true;
  const at = updatedAt(ds, checkFiles);
  if (!at) return true;
  return nowMs - ms(at) > (ds.staleAfterHours || 24) * 3.6e6;
}
