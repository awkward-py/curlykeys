import { symbols } from './catalog.js';
import { questions } from './maths.js';
import { nextQuote } from './quotes.js';
import { combine, state, weakness } from './store.js';
import { pick, randomInt } from './util.js';

const byWeakness = (list, statsFor) =>
  [...list].sort((a, b) => weakness(statsFor(b)) - weakness(statsFor(a)));

export const weakestSymbols = () => byWeakness(symbols, (group) => combine(group.keys));
export const weakestMaths = () => byWeakness(Object.keys(questions), (id) => state.maths[id]);

// Half the time choose from the weakest few, otherwise from everything.
const favourWeak = (sorted, count) => pick(randomInt(2) ? sorted.slice(0, count) : sorted);

const chance = (percent) => randomInt(100) < percent;
export const countWords = (text) => text.split(' ').length;

/** Adds punctuation, in the rhythm of short sentences. Capitals stay as they are in code. */
export function punctuate(words) {
  let left = 0; // words until the sentence ends
  return words.map((word, index) => {
    if (left === 0) left = 4 + randomInt(5);
    left--;
    let result = word;
    if (chance(5)) result = `"${result}"`;
    else if (chance(4)) result = `(${result})`;
    if (left === 0 || index === words.length - 1) {
      left = 0;
      return result + pick(['.', '.', '.', '?', '!']);
    }
    return result + (chance(12) ? ',' : chance(4) ? ';' : '');
  });
}

/** `count` words made of random entries, never the same entry twice in a row. */
function codeWords(entries, count, filters, before) {
  const list = [];
  const endsWith = (entry) => ` ${before.replace(/[^\w ]/g, '')}`.endsWith(` ${entry}`);
  for (let left = count; left > 0; left -= countWords(list.at(-1))) {
    if (filters.numbers && chance(15)) {
      list.push(String(randomInt(10 ** (1 + randomInt(4)))));
      continue;
    }
    const fits = entries.filter(
      (entry) =>
        countWords(entry) <= left && (list.length ? entry !== list.at(-1) : !endsWith(entry)),
    );
    list.push(pick(fits));
  }
  return (filters.punctuation ? punctuate(list) : list).join(' ');
}

const stripPunctuation = (text) => text.toLowerCase().replace(/[^a-z0-9 ]/g, '');

const BARE = /^[^a-z0-9]+$/i;

function symbolDrill(filters, focus) {
  const { drills } = focus ?? favourWeak(weakestSymbols(), 4);
  return pick(filters.style === 'bare' ? drills.filter((drill) => BARE.test(drill)) : drills);
}

/** One piece of a running text: a word, a sentence, a symbol or a value. */
function piece(topic, filters, focus) {
  if (topic.id === 'symbols') return symbolDrill(filters, focus);
  if (topic.id === 'numbers') {
    const whole = topic.lines.filter((line) => /^\d+$/.test(line));
    return pick(filters.style === 'whole' ? whole : topic.lines);
  }
  const sentence = pick(topic.lines);
  return filters.punctuation ? sentence : stripPunctuation(sentence);
}

/** Text that is typed in one go, with at least `count` words. `before` is the text it follows. */
export function flowingText(topic, count, filters, focus, before = '') {
  if (topic.id === 'words') return codeWords(topic.lines, count, filters, before);
  const pieces = [];
  while (countWords(pieces.join(' ')) < count || !pieces.length) {
    const next = piece(topic, filters, focus);
    if (next !== pieces.at(-1) || topic.id !== 'sentences') pieces.push(next);
  }
  return pieces.join(' ');
}

const plainQuote = (text) => stripPunctuation(text.replaceAll('-', ' ')).replace(/ +/g, ' ');

/**
 * Adds whole quotes to a run until `isEnough` accepts the new text.
 * Every quote keeps its `start` in the text, so the result can show the ones that were reached.
 */
export function addQuotes({ text, quotes }, topic, filters, isEnough) {
  const run = { text, quotes: [...quotes] };
  do {
    const quote = nextQuote(topic.quotes);
    if (run.text) run.text += ' ';
    run.quotes.push({ ...quote, start: run.text.length });
    run.text += filters.quoteMarks ? quote.text : plainQuote(quote.text);
    if (filters.numbers) run.text += ` ${randomInt(10 ** (1 + randomInt(4)))}`;
  } while (!isEnough(run.text));
  return run;
}

export function codeSnippet(topic, filters, previous) {
  const isBlock = (snippet) => snippet.includes('\n');
  const matching = topic.lines.filter(
    (snippet) =>
      !filters.length ||
      filters.length === 'any' ||
      isBlock(snippet) === (filters.length === 'block'),
  );
  const fresh = matching.filter((snippet) => snippet !== previous);
  return pick(fresh.length ? fresh : matching);
}

export function mathsQuestion(topic, filters) {
  const id = topic.id === 'all' ? favourWeak(weakestMaths(), 3) : topic.id;
  const { question, answer, working } = questions[id](filters.level);
  return { question, answer: String(answer), working, mathsId: id };
}
