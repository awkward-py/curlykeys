import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dealRows, renderRows } from '../scripts/contributors.js';

const people = (count) =>
  Array.from({ length: count }, (_, i) => ({ login: `user${i}`, avatar: null }));
const wanted = Array.from({ length: 16 }, (_, i) => `Language ${i}`);

test('every contributor is shown once', () => {
  for (const count of [1, 7, 40]) {
    const shown = dealRows(people(count), wanted)
      .flat()
      .filter((item) => item.type === 'person');
    assert.equal(new Set(shown.map((item) => item.login)).size, count);
    assert.equal(shown.length, count);
  }
});

test('names from GitHub are escaped', () => {
  const html = renderRows(
    [[{ type: 'person', login: '<b>', avatar: null }]],
    'https://example.com',
  );
  assert.ok(!html.includes('<b>'));
});
