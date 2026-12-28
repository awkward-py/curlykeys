import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { before, test } from 'node:test';
import { loadContent } from '../scripts/content.js';

const topics = loadContent().sections.flatMap((section) => section.topics);
const topic = (id) => topics.find((item) => item.id === id);
let prompts;

before(async () => {
  // prompts.js reads the content file that the build writes next to it.
  spawnSync(process.execPath, ['scripts/build.js']);
  const { readdirSync } = await import('node:fs');
  const folder = readdirSync('dist/assets').find((name) => name.startsWith('js-'));
  prompts = await import(`../dist/assets/${folder}/prompts.js`);
});

const flow = (id, count, filters) => prompts.flowingText(topic(id), count, filters);

test('a run by words has the number of words that was asked for', () => {
  for (const count of [10, 25, 50, 100]) {
    assert.equal(flow('words', count, {}).split(' ').length, count);
    assert.ok(flow('sentences', count, { punctuation: true }).split(' ').length >= count);
  }
});

test('punctuation and numbers appear only when they are on', () => {
  assert.match(flow('words', 200, {}), /^[a-z ]+$/);
  assert.match(flow('words', 200, { punctuation: true }), /^[A-Z"(].*[.?!]$/);
  assert.match(flow('words', 200, { numbers: true }), /\d/);
  assert.match(flow('sentences', 50, { punctuation: false }), /^[a-z0-9 ]+$/);
  assert.match(flow('numbers', 50, { style: 'whole' }), /^[\d ]+$/);
  assert.doesNotMatch(flow('symbols', 60, { style: 'bare' }), /[a-z0-9]/i);
});

test('code can be limited to single lines or blocks', () => {
  for (const id of ['javascript', 'python', 'html-css', 'cpp']) {
    for (let i = 0; i < 40; i++) {
      assert.doesNotMatch(prompts.codeSnippet(topic(id), { length: 'line' }), /\n/);
      assert.match(prompts.codeSnippet(topic(id), { length: 'block' }), /\n/);
    }
  }
});
