import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { chooseQuote, nextQuote, recentlySeen } from '../src/js/quotes.js';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2027, 0, 15);
const quotes = ['a', 'b', 'c'].map((id) => ({ id }));
const daysAgo = (days) => NOW - days * DAY;
const picks = (times) =>
  new Set(Array.from({ length: 200 }, () => chooseQuote(quotes, times, NOW).id));

afterEach(() => {
  delete globalThis.localStorage;
});

test('a quote seen 6 days ago is not picked, one seen 8 days ago can be', () => {
  assert.deepEqual([...picks({ a: daysAgo(6), b: daysAgo(8) })].sort(), ['b', 'c']);
});

test('when all were seen recently, the oldest one is picked', () => {
  assert.deepEqual([...picks({ a: daysAgo(2), b: daysAgo(5), c: daysAgo(1) })], ['b']);
});

test('entries older than 7 days are removed', () => {
  assert.deepEqual(recentlySeen({ a: daysAgo(6), b: daysAgo(8), c: 'broken' }, NOW), {
    a: daysAgo(6),
  });
});

test('a shown quote is saved with its time', () => {
  const saved = { 'curlykeys-quotes': JSON.stringify({ a: daysAgo(6), b: daysAgo(8) }) };
  globalThis.localStorage = {
    getItem: (key) => saved[key] ?? null,
    setItem: (key, value) => (saved[key] = value),
  };
  const { id } = nextQuote(quotes, NOW);
  assert.notEqual(id, 'a');
  assert.deepEqual(JSON.parse(saved['curlykeys-quotes']), { a: daysAgo(6), [id]: NOW });
});

test('without storage it still works and never repeats a quote', () => {
  globalThis.localStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  let last;
  for (let i = 0; i < 100; i++) {
    const { id } = nextQuote(quotes, NOW + i);
    assert.notEqual(id, last);
    last = id;
  }
});
