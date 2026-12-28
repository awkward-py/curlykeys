import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', 'content');

const SECTIONS = [
  { id: 'typing', name: 'Typing', icon: 'keyboard', summary: 'Words, symbols and numbers' },
  { id: 'code', name: 'Code', icon: 'code', summary: 'Real lines from real languages' },
  { id: 'maths', name: 'Maths', icon: 'calculator', summary: 'Quick sums coders use' },
];

const read = (...path) => readFileSync(join(ROOT, ...path), 'utf8').replace(/\r\n/g, '\n');
const readLines = (file) => read(file).split('\n').filter(Boolean);
const readSnippets = (id) => read('snippets', `${id}.txt`).trimEnd().split('\n---\n');

function linesFor(topic) {
  if (topic.section === 'code') return readSnippets(topic.id);
  if (topic.id === 'words') return Object.values(JSON.parse(read('code-words.json'))).flat();
  if (['sentences', 'numbers'].includes(topic.id)) return readLines(`${topic.id}.txt`);
  return undefined;
}

/** Quotes for the Words topic. The source is for reviewers, so it stays out of the site. */
const loadQuotes = () =>
  JSON.parse(read('quotes.json')).map(({ id, text, author }) => ({ id, text, author }));

const artFor = (id) =>
  existsSync(join(ROOT, `../public/assets/keycaps/${id}.webp`)) ? id : 'symbols';

/** Everything in content/ as one object, with topics grouped by section. */
export function loadContent() {
  const topics = readdirSync(join(ROOT, 'topics'))
    .map((file) => ({ id: basename(file, '.json'), ...JSON.parse(read('topics', file)) }))
    .sort((a, b) => a.order - b.order)
    .map((topic) => ({ ...topic, lines: linesFor(topic), art: artFor(topic.id) }))
    .map((topic) => (topic.id === 'words' ? { ...topic, quotes: loadQuotes() } : topic));

  const sections = SECTIONS.map((section) => ({
    ...section,
    topics: topics.filter((topic) => topic.section === section.id),
  }));
  return { sections, symbols: JSON.parse(read('symbols.json')) };
}
