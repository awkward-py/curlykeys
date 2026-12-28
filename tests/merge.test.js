import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeProgress } from '../src/js/merge.js';

const progress = (changes = {}) => ({
  points: 0,
  runCount: 0,
  bestScore: 0,
  keys: {},
  maths: {},
  topics: {},
  name: '',
  avatar: 'fox',
  days: [],
  today: { date: '', runs: 0 },
  recent: [],
  ...changes,
});
const MONDAY = 'Mon Dec 28 2026';
const TUESDAY = 'Tue Dec 29 2026';

test('guest progress is added to an existing account', () => {
  const cloud = progress({ points: 100, runCount: 4, days: [MONDAY], name: 'Asha' });
  const guest = progress({ points: 30, runCount: 1, days: [TUESDAY] });
  const merged = mergeProgress(cloud, guest);
  assert.equal(merged.points, 130);
  assert.equal(merged.runCount, 5);
  assert.deepEqual(merged.days, [MONDAY, TUESDAY]);
  assert.equal(merged.name, 'Asha');
});

test('syncing again without a new run changes nothing', () => {
  const saved = progress({
    points: 50,
    runCount: 2,
    bestScore: 30,
    keys: { '{': { hits: 5, misses: 1, time: 900 } },
    topics: { python: { best: 30, accuracy: 90, points: 50 } },
    days: [MONDAY],
    today: { date: MONDAY, runs: 2 },
    recent: [{ topicId: 'python', score: 30, accuracy: 90, time: 1 }],
  });
  const merged = mergeProgress(saved, structuredClone(saved), structuredClone(saved));
  for (const field of Object.keys(saved)) assert.deepEqual(merged[field], saved[field], field);
});

test('runs from two devices are both counted once', () => {
  const base = progress({ points: 10, keys: { ';': { hits: 2, misses: 0, time: 100 } } });
  const phone = progress({ points: 25, keys: { ';': { hits: 5, misses: 1, time: 400 } } });
  const laptop = progress({ points: 40, keys: { ';': { hits: 3, misses: 0, time: 200 } } });
  const cloud = mergeProgress(base, phone, base);
  const merged = mergeProgress(cloud, laptop, base);
  assert.equal(merged.points, 55);
  assert.deepEqual(merged.keys[';'], { hits: 6, misses: 1, time: 500 });
});

test('the newest name wins and the latest accuracy is kept', () => {
  const base = progress({ name: 'Old', topics: { hex: { best: 5, accuracy: 60, points: 5 } } });
  const cloud = progress({ name: 'Old', topics: { hex: { best: 9, accuracy: 80, points: 14 } } });
  const local = progress({ name: 'New', topics: { hex: { best: 5, accuracy: 60, points: 5 } } });
  const merged = mergeProgress(cloud, local, base);
  assert.equal(merged.name, 'New');
  assert.deepEqual(merged.topics.hex, { best: 9, accuracy: 80, points: 14 });
});
