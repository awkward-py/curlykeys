import assert from 'node:assert/strict';
import { test } from 'node:test';
import { levelFor, xpFor } from '../src/js/levels.js';

test('each level needs more XP than the one before', () => {
  assert.deepEqual(levelFor(0), { level: 1, into: 0, need: 100 });
  assert.deepEqual(levelFor(99), { level: 1, into: 99, need: 100 });
  assert.deepEqual(levelFor(100), { level: 2, into: 0, need: 140 });
  assert.deepEqual(levelFor(250), { level: 3, into: 10, need: 180 });
});

test('longer, cleaner runs and a streak earn more', () => {
  const run = { seconds: 60, tries: 300, misses: 15, maths: false, streak: 1 };
  const xp = xpFor(run);
  assert.ok(xpFor({ ...run, seconds: 120, tries: 600, misses: 30 }) > xp);
  assert.ok(xpFor({ ...run, misses: 0 }) > xp);
  assert.ok(xpFor({ ...run, streak: 5 }) > xp);
  assert.equal(xpFor({ ...run, streak: 10 }), xpFor({ ...run, streak: 100 }));
});

test('waiting or pressing random keys earns next to nothing', () => {
  const idle = { seconds: 3600, tries: 1, misses: 0, maths: false, streak: 0 };
  assert.ok(xpFor(idle) < 10);
  assert.equal(xpFor({ ...idle, tries: 300, misses: 200 }), 0);
  assert.equal(xpFor({ ...idle, tries: 0 }), 0);
});
