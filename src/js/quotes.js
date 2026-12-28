import { readLocal, writeLocal } from './local.js';
import { pick } from './util.js';

const SEEN_KEY = 'curlykeys-quotes'; // { quote id: when it was last shown }
const REST_MS = 7 * 24 * 60 * 60 * 1000;

let seen = {}; // also works when the browser refuses storage
let lastId = null;

/** Keeps only quotes shown in the last seven days. A clock that was set back must not block one. */
export const recentlySeen = (times, now) =>
  Object.fromEntries(Object.entries(times).filter(([, time]) => Math.abs(now - time) < REST_MS));

/** A random quote that has rested for seven days, or else the one shown longest ago. */
export function chooseQuote(quotes, times, now, previousId = null) {
  const recent = recentlySeen(times, now);
  const others = quotes.filter(({ id }) => id !== previousId);
  const candidates = others.length ? others : quotes;
  const rested = candidates.filter(({ id }) => !(id in recent));
  if (rested.length) return pick(rested);
  return candidates.reduce((oldest, quote) =>
    recent[quote.id] < recent[oldest.id] ? quote : oldest,
  );
}

/** Picks the next quote and remembers that it was shown. */
export function nextQuote(quotes, now = Date.now()) {
  seen = recentlySeen({ ...seen, ...readLocal(SEEN_KEY) }, now);
  const quote = chooseQuote(quotes, seen, now, lastId);
  lastId = quote.id;
  seen[quote.id] = now;
  writeLocal(SEEN_KEY, seen);
  return quote;
}
