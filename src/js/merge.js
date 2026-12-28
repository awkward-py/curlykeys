const COUNTERS = ['points', 'runCount', 'abandoned', 'seconds'];
const RECENT_RUNS = 50;

const newestFirst = (a, b) => b.time - a.time;
const byDate = (a, b) => new Date(a) - new Date(b);

/** Counts from both sides: what is in the account, plus what changed here since the last sync. */
const add = (cloud = 0, local = 0, base = 0) => Math.max(0, cloud + local - base);

function mergeTable(cloud = {}, local = {}, base = {}) {
  const merged = {};
  for (const id of new Set([...Object.keys(cloud), ...Object.keys(local)])) {
    merged[id] = {};
    for (const field of ['hits', 'misses', 'time']) {
      merged[id][field] = add(cloud[id]?.[field], local[id]?.[field], base[id]?.[field]);
    }
  }
  return merged;
}

function mergeTopics(cloud = {}, local = {}, base = {}) {
  const merged = {};
  for (const id of new Set([...Object.keys(cloud), ...Object.keys(local)])) {
    const points = add(cloud[id]?.points, local[id]?.points, base[id]?.points);
    const playedHere = (local[id]?.points ?? 0) !== (base[id]?.points ?? 0) || !cloud[id];
    merged[id] = {
      best: Math.max(cloud[id]?.best ?? 0, local[id]?.best ?? 0),
      accuracy: (playedHere ? local[id] : cloud[id])?.accuracy ?? 0,
      points,
    };
  }
  return merged;
}

const mergeRecent = (cloud = [], local = []) =>
  [...new Map([...cloud, ...local].map((run) => [run.time, run])).values()]
    .sort(newestFirst)
    .slice(0, RECENT_RUNS);

const mergeBests = (cloud = {}, local = {}) =>
  Object.entries(local).reduce(
    (merged, [key, best]) =>
      best.speed > (merged[key]?.speed ?? 0) ? { ...merged, [key]: best } : merged,
    { ...cloud },
  );

/** Finished runs for each of the last 400 days with one. */
function mergeDays(cloud = {}, local = {}, base = {}) {
  const dates = [...new Set([...Object.keys(cloud), ...Object.keys(local)])].sort(byDate);
  return Object.fromEntries(
    dates.slice(-400).map((date) => [date, add(cloud[date], local[date], base[date])]),
  );
}

/**
 * Joins the progress in the account with the progress in this browser.
 * `base` is a copy of what both sides had after the last sync, so nothing counts twice.
 */
export function mergeProgress(cloud = {}, local, base = {}) {
  const merged = {
    bestScore: Math.max(cloud.bestScore ?? 0, local.bestScore),
    keys: mergeTable(cloud.keys, local.keys, base.keys),
    maths: mergeTable(cloud.maths, local.maths, base.maths),
    topics: mergeTopics(cloud.topics, local.topics, base.topics),
    days: [...new Set([...(cloud.days ?? []), ...local.days])].sort(byDate).slice(-400),
    perDay: mergeDays(cloud.perDay, local.perDay, base.perDay),
    bests: mergeBests(cloud.bests, local.bests),
    recent: mergeRecent(cloud.recent, local.recent),
  };
  for (const field of COUNTERS) merged[field] = add(cloud[field], local[field], base[field]);
  for (const field of ['name', 'avatar']) {
    const changedHere = local[field] !== base[field];
    merged[field] = changedHere && local[field] ? local[field] : (cloud[field] ?? local[field]);
  }
  return merged;
}
