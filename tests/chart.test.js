import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chartParts, keyScale, keyStacks } from '../src/js/chart.js';

const keys = (count, seconds) =>
  Array.from({ length: count }, (_, index) => ({ at: (index / count) * seconds, hit: true }));

test('a steady run gives equal stacks', () => {
  const parts = chartParts(keys(280, 56), 56);
  assert.equal(parts.length, 14);
  assert.ok(parts.every(({ value }) => value === 60));
});

test('wrong keys are counted where they happened and late keys go in the last part', () => {
  const log = [
    { at: 0.5, hit: false },
    { at: 15.2, hit: false },
  ];
  const parts = chartParts(log, 15);
  assert.equal(parts[0].misses, 1);
  assert.equal(parts.at(-1).misses, 1);
});

test('maths counts answers solved so far', () => {
  assert.equal(chartParts(keys(10, 20), 20, true).at(-1).value, 10);
});

test('the scale always reaches the highest value', () => {
  for (const highest of [0, 1, 7, 43, 99, 180, 1500, 20000]) {
    const { step, rows } = keyScale(highest);
    assert.ok(step * rows >= highest && rows >= 3 && rows <= 9);
  }
});

test('stacks stay inside their box and grow with the value', () => {
  const parts = chartParts(keys(50, 10), 10).map((part, index) => ({ ...part, value: index * 17 }));
  const { stacks } = keyStacks(parts, { left: 40, top: 30, width: 300, height: 200 });
  assert.equal(stacks[0].keys.length, 0);
  let last = 231;
  for (const { keys: stack, x, width } of stacks.slice(1)) {
    assert.ok(stack.at(-1).y >= 26 && stack.at(-1).y < last && x >= 40 && x + width <= 340);
    last = stack.at(-1).y;
  }
});
