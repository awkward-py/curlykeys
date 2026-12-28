import { cloud } from './content.js';
import { xpFor } from './levels.js';

const STORAGE_KEY = 'curlykeys';
const FASTEST = 300; // nobody types faster, so it must be a mistake
const LONGEST_UNFINISHED = 600; // seconds, for a run that was left open
const RECENT_RUNS = 50;

const emptyState = () => ({
  mode: 'time', // or 'count', for a number of words, snippets or questions
  duration: 60,
  amounts: { typing: 25, code: 5, maths: 10 },
  filters: {}, // topic id -> { filter name: value }
  points: 0, // XP, see levels.js
  runCount: 0, // finished runs
  abandoned: 0, // runs that were left before the end
  seconds: 0, // time spent in runs
  bestScore: 0,
  keys: {}, // character -> { hits, misses, time }
  maths: {}, // maths topic id -> { hits, misses, time }
  topics: {}, // topic id -> { best, accuracy, points }
  name: '',
  avatar: 'smile',
  photo: '', // from GitHub or Google
  sync: null, // { userId, base, replace } once signed in
  days: [], // dates with at least one finished run
  perDay: {}, // date -> finished runs
  bests: {}, // run key -> { speed, accuracy, time }
  recent: [], // newest first
  lastTopic: {}, // section id -> topic index
  lastSection: 0,
});

/** Parts that follow the person to another device. The rest belongs to this browser. */
const SYNCED = [
  'points',
  'runCount',
  'abandoned',
  'seconds',
  'bestScore',
  'keys',
  'maths',
  'topics',
  'name',
  'avatar',
  'days',
  'perDay',
  'bests',
  'recent',
];

/**
 * Progress is kept for people with an account. Everyone else starts fresh on each visit.
 * A site without sign-in keeps it in the browser.
 */
const isKept = ({ sync }) => !cloud.url || Boolean(sync);

export const state = Object.assign(emptyState(), read());

export const keepsProgress = () => isKept(state);

Object.defineProperty(state, 'reset', {
  enumerable: false,
  value: () => Object.assign(state, emptyState()),
});

export const progress = () => Object.fromEntries(SYNCED.map((field) => [field, state[field]]));

let saveListener = () => {};

/** Calls the listener each time progress is saved. */
export const onSave = (listener) => {
  saveListener = listener;
};

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return isKept(saved) ? saved : {};
  } catch {
    return {};
  }
}

export function save({ quiet = false } = {}) {
  try {
    if (keepsProgress()) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private windows can refuse storage. The game still works without it.
  }
  if (!quiet) saveListener();
}

export function clearAll() {
  const { name, avatar, photo, sync, mode, duration, amounts, filters } = state;
  state.reset();
  Object.assign(state, { name, avatar, photo, mode, duration, amounts, filters });
  // Tells the next sync to overwrite the account instead of merging the old progress back.
  if (sync) state.sync = { ...sync, replace: true };
  save();
}

function record(table, key, correct, milliseconds) {
  const entry = (table[key] ??= { hits: 0, misses: 0, time: 0 });
  if (correct) {
    entry.hits++;
    entry.time += Math.min(milliseconds, 4000); // a long pause is a break, not a slow key
  } else {
    entry.misses++;
  }
}

export const recordKey = (char, correct, ms) => record(state.keys, char, correct, ms);
export const recordMaths = (id, correct, ms) => record(state.maths, id, correct, ms);

export function combine(chars) {
  const total = { hits: 0, misses: 0, time: 0 };
  for (const char of chars) {
    const entry = state.keys[char];
    if (!entry) continue;
    total.hits += entry.hits;
    total.misses += entry.misses;
    total.time += entry.time;
  }
  return total;
}

/** Share of correct tries, or null until there are enough tries to judge. */
export function hitRate(entry) {
  const tries = entry ? entry.hits + entry.misses : 0;
  return tries < 3 ? null : entry.hits / tries;
}

/** Higher means weaker. Untried entries sit in the middle so they still come up. */
export function weakness(entry) {
  const rate = hitRate(entry);
  if (rate === null) return 0.12;
  const averageTime = entry.hits ? entry.time / entry.hits : 0;
  return 1 - rate + Math.min(averageTime, 3000) / 20000;
}

/** Runs with less accuracy than this do not count as a personal best. */
export const LOWEST_ACCURACY = 75;

/** Name of a kind of run, such as "words:time:60" or "python:count:5". */
export const runKey = (topicId, mode, amount) => `${topicId}:${mode}:${amount}`;

/**
 * Adds a finished run. `speed` is WPM, or answers per minute in maths.
 * Leave `mode` out for a run that cannot be a personal best, such as a symbol drill.
 */
export function saveRun({ topicId, score, accuracy, speed, seconds, mode, amount, ...run }) {
  const date = new Date().toDateString();
  if (!state.days.includes(date)) state.days = [...state.days, date].slice(-400);
  state.perDay[date] = (state.perDay[date] ?? 0) + 1;

  const xp = xpFor({ ...run, seconds, streak: streak() });
  const { best = 0, points = 0 } = state.topics[topicId] ?? {};
  state.topics[topicId] = { best: Math.max(best, score), accuracy, points: points + xp };
  state.bestScore = Math.max(state.bestScore, score);
  state.points += xp;
  state.runCount++;
  state.seconds += Math.round(seconds);

  const time = Date.now();
  const key = runKey(topicId, mode, amount);
  const isBest =
    Boolean(mode) &&
    speed > (state.bests[key]?.speed ?? 0) &&
    accuracy >= LOWEST_ACCURACY &&
    speed <= FASTEST;
  if (isBest) state.bests[key] = { speed, accuracy, time };
  state.recent = [{ topicId, score, accuracy, speed, mode, amount, time }, ...state.recent].slice(
    0,
    RECENT_RUNS,
  );
  save();
  return { xp, isBest };
}

/** Counts a run that was started but left before the end. */
export function saveUnfinished(seconds) {
  state.abandoned++;
  state.seconds += Math.round(Math.min(seconds, LONGEST_UNFINISHED));
  save();
}

export function streak() {
  const day = new Date();
  // Today only counts once a run is finished, but it does not break the streak before that.
  if (!state.days.includes(day.toDateString())) day.setDate(day.getDate() - 1);
  let count = 0;
  while (state.days.includes(day.toDateString())) {
    count++;
    day.setDate(day.getDate() - 1);
  }
  return count;
}
