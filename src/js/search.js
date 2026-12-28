import { sections } from './catalog.js';
import { setDuration } from './options.js';

function findTopic(query) {
  const topics = sections.flatMap((section) => section.topics);
  const matches = (test) =>
    topics.find((topic) => [topic.name.toLowerCase(), topic.id].some((name) => test(name)));
  return matches((name) => name.startsWith(query)) ?? matches((name) => name.includes(query));
}

/**
 * Runs what was typed in the search box, such as "python 30".
 * Returns a message when no topic was opened.
 */
export function runCommand(input, { openTopic, openSection }) {
  const text = input.trim();
  let query = text.toLowerCase();
  const time = query.match(/\b(15|30|60|120)s?\b/);
  if (time) {
    setDuration(Number(time[1]));
    query = query.replace(time[0], '').trim();
    if (!query) return `Timer set to ${time[1]} seconds.`;
  }
  if (!query) return '';

  const sectionIndex = sections.findIndex((section) => section.id === query);
  const topic = findTopic(query);
  if (sectionIndex >= 0) openSection(sectionIndex);
  else if (topic) openTopic(topic);
  else return `No topic called "${text}". Try symbols, python, terminal or binary.`;
  return '';
}
