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

function symbolLine(focus) {
  const sorted = weakestSymbols();
  return repeat(6, () => pick((focus ?? favourWeak(sorted, 4)).drills)).join(' ');
}

function mathsPrompt(topic) {
  const id = topic.id === 'all' ? favourWeak(weakestMaths(), 3) : topic.id;
  const { question, answer, working } = questions[id]();
  return { question, answer: String(answer), working, mathsId: id };
}

function textFor(topic, focus) {
  switch (topic.id) {
    case 'symbols':
      return symbolLine(focus);
    case 'words':
      return repeat(7, () => pick(topic.lines)).join(' ');
    case 'numbers':
      return repeat(5, () => pick(topic.lines)).join(' ');
    default:
      return pick(topic.lines);
  }
}

/** Next thing to type. Has either `text`, or `question` and `answer` for maths. */
export function nextPrompt(topic, { focus, previous } = {}) {
  if (topic.section === 'maths') return mathsPrompt(topic);
  let text = textFor(topic, focus);
  for (let tries = 0; text === previous && tries < 9; tries++) text = textFor(topic, focus);
  return { text };
}
