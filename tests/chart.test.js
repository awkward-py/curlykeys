import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axisTop, chartPoints, plotLines } from '../src/js/chart.js';

const keys = (count, seconds) =>
  Array.from({ length: count }, (_, index) => ({ at: (index / count) * seconds, hit: true }));

test('a steady run starts at zero and then stays level', () => {
  const [start, ...points] = chartPoints(keys(300, 60), 60);
  assert.deepEqual([start.time, start.first, start.second], [0, 0, 0]);
  assert.equal(points.length, 15);
  assert.ok(points.every(({ first, second }) => first === 60 && second === 60));
});

test('wrong keys are counted where they happened and late keys go in the last part', () => {
  const log = [
    { at: 0.5, hit: false },
    { at: 15.2, hit: false },
  ];
  const points = chartPoints(log, 15);
  assert.equal(points[1].misses, 1);
  assert.equal(points.at(-1).misses, 1);
});

test('maths counts answers solved and missed so far', () => {
  const last = chartPoints([...keys(10, 20), { at: 3, hit: false }], 20, true).at(-1);
  assert.deepEqual([last.first, last.second], [10, 1]);
});

test('the axis always reaches the highest value', () => {
  for (const highest of [0, 1, 7, 43, 99, 180, 1500, 20000]) {
    assert.ok(axisTop(highest) >= highest && axisTop(highest) > 0);
  }
});

test('lines stay inside their box', () => {
  const points = chartPoints(keys(50, 10), 10);
  const { toX, toY } = plotLines(points, { left: 40, top: 30, width: 300, height: 200 });
  for (const { time, first } of points) {
    assert.ok(toX(time) >= 40 && toX(time) <= 340 && toY(first) >= 30 && toY(first) <= 230);
  }
});
