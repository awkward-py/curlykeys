import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadContent } from '../scripts/content.js';
import { questions } from '../src/js/maths.js';

const { sections, symbols } = loadContent();
const topics = sections.flatMap((section) => section.topics);
const pages = topics.filter((topic) => topic.page).map((topic) => topic.page);

test('every line can be typed on a US keyboard', () => {
  const lines = [
    ...topics.flatMap((topic) => topic.lines ?? []),
    ...symbols.flatMap((s) => s.drills),
  ];
  for (const line of lines) {
    assert.match(line, /^[\x20-\x7e\n]+$/, `Special character in: ${line}`);
    assert.doesNotMatch(line, / (\n|$)/, `Space at the end of a line in: ${line}`);
  }
});

const readContent = (file) =>
  JSON.parse(readFileSync(new URL(`../content/${file}`, import.meta.url), 'utf8'));

test('quotes are complete, unique and typeable', () => {
  const quotes = readContent('quotes.json');
  for (const quote of quotes) {
    for (const field of ['id', 'text', 'author', 'source']) {
      assert.ok(quote[field]?.trim(), `${quote.id ?? quote.text}: ${field} is missing`);
    }
    assert.match(quote.id, /^[a-z0-9-]+$/);
    assert.match(quote.text, /^[\x21-\x7e]+( [\x21-\x7e]+)*$/, `Special character in ${quote.id}`);
    const words = quote.text.split(' ').length;
    assert.ok(words >= 4 && words <= 25, `${quote.id} has ${words} words`);
    assert.doesNotMatch(quote.author, /unknown|anonymous/i);
  }
  for (const field of ['id', 'text']) {
    assert.equal(new Set(quotes.map((quote) => quote[field])).size, quotes.length, field);
  }
});

test('the source of a quote stays out of the site', () => {
  const { quotes } = topics.find((topic) => topic.id === 'words');
  for (const quote of quotes) assert.deepEqual(Object.keys(quote), ['id', 'text', 'author']);
});

test('code words are unique and typeable', () => {
  const words = Object.values(readContent('code-words.json')).flat();
  const repeated = words.filter((word, index) => words.indexOf(word) !== index);
  assert.deepEqual(repeated, []);
  for (const word of words) assert.match(word, /^[\x21-\x7e]+( [\x21-\x7e]+)*$/);
});

test('code snippets stay short enough for a timed run', () => {
  for (const topic of topics.filter((item) => item.section === 'code')) {
    assert.ok(topic.lines.length >= 5, `${topic.id} needs at least 5 snippets`);
    for (const snippet of topic.lines) {
      assert.ok(snippet.length <= 160, `Too long in ${topic.id}: ${snippet}`);
    }
  }
});

test('every topic has an icon and every maths topic has questions', () => {
  for (const topic of topics) {
    const icon = new URL(`../src/icons/${topic.icon}.svg`, import.meta.url);
    assert.ok(existsSync(icon), `${topic.id}: src/icons/${topic.icon}.svg is missing`);
    if (topic.section === 'maths' && topic.id !== 'all') assert.ok(questions[topic.id], topic.id);
  }
});

test('page titles and descriptions fit in search results', () => {
  for (const { slug, title, description } of pages) {
    assert.match(slug, /^[a-z0-9-]+$/);
    assert.ok(title.length <= 60, `Title of ${slug} has ${title.length} characters`);
    assert.ok(
      description.length >= 110 && description.length <= 160,
      `Description of ${slug} has ${description.length} characters`,
    );
  }
  for (const field of ['slug', 'title', 'description']) {
    assert.equal(new Set(pages.map((page) => page[field])).size, pages.length, `Repeated ${field}`);
  }
});
