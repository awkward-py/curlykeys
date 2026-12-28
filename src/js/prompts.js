import { symbols } from './catalog.js';
import { questions } from './maths.js';
import { combine, state, weakness } from './store.js';
import { pick, randomInt, repeat } from './util.js';

const byWeakness = (list, statsFor) =>
  [...list].sort((a, b) => weakness(statsFor(b)) - weakness(statsFor(a)));

export const weakestSymbols = () => byWeakness(symbols, (group) => combine(group.keys));
export const weakestMaths = () => byWeakness(Object.keys(questions), (id) => state.maths[id]);

// Half the time choose from the weakest few, otherwise from everything.
const favourWeak = (sorted, count) => pick(randomInt(2) ? sorted.slice(0, count) : sorted);

const chance = (percent) => randomInt(100) < percent;
const capitalise = (word) => word[0].toUpperCase() + word.slice(1);
const countWords = (text) => text.split(' ').length;

/** Adds capitals and punctuation so that a list of words reads like short sentences. */
export function punctuate(words) {
  let left = 0; // words until the sentence ends
  return words.map((word, index) => {
    const first = left === 0;
    if (first) left = 4 + randomInt(5);
    left--;
    let result = first ? capitalise(word) : word;
    if (chance(5)) result = `"${result}"`;
    else if (chance(4)) result = `(${result})`;
    if (left === 0 || index === words.length - 1) {
      left = 0;
      return result + pick(['.', '.', '.', '?', '!']);
    }
    return result + (chance(12) ? ',' : chance(4) ? ';' : '');
  });
}

function words(topic, count, filters) {
  const list = repeat(count, () =>
    filters.numbers && chance(15) ? String(randomInt(10 ** (1 + randomInt(4)))) : pick(topic.lines),
  );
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

/** Text that is typed in one go, with at least `count` words. */
export function flowingText(topic, count, filters, focus) {
  if (topic.id === 'words') return words(topic, count, filters);
  const pieces = [];
  while (countWords(pieces.join(' ')) < count || !pieces.length) {
    const next = piece(topic, filters, focus);
    if (next !== pieces.at(-1) || topic.id !== 'sentences') pieces.push(next);
  }
  return pieces.join(' ');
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
