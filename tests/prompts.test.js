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
  prompts = await import('../build/js/prompts.js');
});

const flow = (id, count, filters) => prompts.flowingText(topic(id), count, filters);

test('a run by words has the number of words that was asked for', () => {
  for (const count of [10, 25, 50, 100]) {
    assert.equal(flow('words', count, {}).split(' ').length, count);
    assert.ok(flow('sentences', count, { punctuation: true }).split(' ').length >= count);
  }
});

test('punctuation and numbers appear only when they are on', () => {
  assert.match(flow('words', 200, {}), /^[a-z ]+$/i);
  assert.match(flow('words', 200, { punctuation: true }), /,.*[.?!]$/);
  assert.match(flow('words', 200, { numbers: true }), /\d/);
  assert.match(flow('sentences', 50, { punctuation: false }), /^[a-z0-9 ]+$/);
  assert.match(flow('numbers', 50, { style: 'whole' }), /^[\d ]+$/);
  assert.doesNotMatch(flow('symbols', 60, { style: 'bare' }), /[a-z0-9]/i);
});

test('a quote run has whole quotes and at least the words that were asked for', () => {
  const words = topic('words');
  const add = (filters, count) =>
    prompts.addQuotes(
      { text: '', quotes: [] },
      words,
      filters,
      (text) => prompts.countWords(text) >= count,
    );
  for (const count of [10, 25, 50, 100]) {
    const { text, quotes } = add({ quoteMarks: true }, count);
    assert.ok(text.split(' ').length >= count);
    assert.equal(text, quotes.map((quote) => quote.text).join(' '));
    for (const quote of quotes) assert.ok(text.startsWith(quote.text, quote.start));
  }
  assert.match(add({ quoteMarks: false }, 300).text, /^[a-z0-9]+( [a-z0-9]+)*$/);
  assert.match(add({ quoteMarks: true, numbers: true }, 10).text, / \d+$/);
});

test('no code word comes twice in a row, also when more text is added', () => {
  const entries = ['if', 'if else', 'useState'];
  const words = { id: 'words', lines: entries };
  let text = '';
  for (let i = 0; i < 300; i++) {
    text += ` ${prompts.flowingText(words, 10, {}, null, text)}`;
    assert.doesNotMatch(text, /useState useState|if if (?!else)|if else if else/);
  }
});

test('code words keep their capitals', () => {
  const words = { id: 'words', lines: ['useState', 'className'] };
  const text = prompts.flowingText(words, 60, { punctuation: true });
  assert.match(text.replace(/[^a-z ]/gi, ''), /^((useState|className) ?)+$/);
});

test('code can be limited to single lines or blocks', () => {
  for (const id of ['javascript', 'python', 'html-css', 'cpp']) {
    for (let i = 0; i < 40; i++) {
      assert.doesNotMatch(prompts.codeSnippet(topic(id), { length: 'line' }), /\n/);
      assert.match(prompts.codeSnippet(topic(id), { length: 'block' }), /\n/);
    }
  }
});
