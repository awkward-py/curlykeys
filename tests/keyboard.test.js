import assert from 'node:assert/strict';
import { test } from 'node:test';
import { baseKey, charsOnKey, fingerFor } from '../src/js/keyboard.js';

test('shifted symbols map to the key they share', () => {
  assert.equal(baseKey('{'), '[');
  assert.equal(baseKey('_'), '-');
  assert.equal(baseKey('A'), 'a');
  assert.equal(charsOnKey('['), '[{');
});

test('the opposite hand holds Shift', () => {
  assert.deepEqual(fingerFor('{'), {
    key: '[',
    finger: 'Right little finger',
    shift: 'left Shift',
  });
  assert.deepEqual(fingerFor('$'), { key: '4', finger: 'Left index finger', shift: 'right Shift' });
  assert.equal(fingerFor(';').shift, null);
});
