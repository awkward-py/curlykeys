import { sections } from './catalog.js';
import { setDuration } from './options.js';
import { clearAll, save, state } from './store.js';
import { byId, escapeHtml, timeAgo } from './util.js';

const WELCOME = [
  'Spin the wheel and tap Typing, Code or Maths.',
  'Or type a topic here, such as python 30.',
];

export function renderCoach() {
  const messages = state.messages.length
    ? state.messages
    : WELCOME.map((text) => ({ from: 'coach', text, time: Date.now() }));
  const log = byId('coach-log');
  log.innerHTML = messages
    .map(({ from, text, time, record }) => {
      const style = record ? 'record' : from === 'you' ? 'from-you' : '';
      return `<li class="${style}"><b>${from === 'you' ? 'You' : 'Coach'}</b><small>${timeAgo(time)}</small><p>${escapeHtml(text)}</p></li>`;
    })
    .join('');
  log.scrollTop = log.scrollHeight;
}

export function say(text, { from = 'coach', record = false } = {}) {
  state.messages = [...state.messages, { from, text, record, time: Date.now() }].slice(-20);
  save();
  renderCoach();
}

export function reportRun({ topic, score, accuracy, tries, worst, isBest }) {
  let advice = tries ? 'Clean run.' : 'Nothing typed.';
  if (worst.length) advice = `Watch ${worst.join(', ')}.`;
  const best = isBest ? ' New best!' : '';
  say(`${topic.name}: ${score} points at ${accuracy}% accuracy. ${advice}${best}`, {
    record: isBest,
  });
}

function findTopic(query) {
  const topics = sections.flatMap((section) => section.topics);
  const matches = (test) =>
    topics.find((topic) => [topic.name.toLowerCase(), topic.id].some((name) => test(name)));
  return matches((name) => name.startsWith(query)) ?? matches((name) => name.includes(query));
}

function reply(text) {
  say(text);
  return text;
}

/**
 * Runs what was typed in the coach or search box, such as "python 30" or "reset".
 * Returns the answer when there is something to tell and no topic was opened.
 */
export function runCommand(input, { openTopic, openSection, reset }) {
  const text = input.trim();
  if (!text) return undefined;
  say(text, { from: 'you' });
  let query = text.toLowerCase();

  if (query === 'reset') {
    clearAll();
    reset();
    return reply('Progress cleared. Fresh start.');
  }

  const time = query.match(/\b(15|30|60|120)s?\b/);
  if (time) {
    setDuration(Number(time[1]));
    query = query.replace(time[0], '').trim();
    if (!query) return reply(`Timer set to ${state.duration} seconds.`);
  }

  const sectionIndex = sections.findIndex((section) => section.id === query);
  if (sectionIndex >= 0) return void openSection(sectionIndex);

  const topic = findTopic(query);
  if (!topic) return reply(`No topic called "${text}". Try symbols, python, terminal or binary.`);
  say(`Starting ${topic.name}.`);
  openTopic(topic);
  return undefined;
}
