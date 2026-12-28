import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axisTop, chartPoints } from '../src/js/chart.js';

const keys = (count, seconds) =>
  Array.from({ length: count }, (_, index) => ({ at: (index / count) * seconds, hit: true }));

test('a steady run gives a flat line that ends on the right average', () => {
  const points = chartPoints(keys(300, 60), 60);
  assert.equal(points.length, 30);
  assert.ok(points.every(({ value, average }) => value === 60 && average === 60));
});

test('wrong keys are counted where they happened and late keys go in the last part', () => {
  const log = [
    { at: 0.5, hit: false },
    { at: 15.2, hit: false },
  ];
  const points = chartPoints(log, 15);
  assert.equal(points[0].misses, 1);
  assert.equal(points.at(-1).misses, 1);
});

test('maths counts answers solved so far', () => {
  const points = chartPoints(keys(10, 20), 20, true);
  assert.equal(points.at(-1).value, 10);
});

test('the axis always reaches the highest value', () => {
  for (const highest of [0, 1, 7, 43, 99, 180, 1500]) {
    const { step, top } = axisTop(highest);
    assert.ok(top >= highest && top > 0 && top % step === 0);
  }
});
