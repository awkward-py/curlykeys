import { save, state } from './store.js';
import { byId, escapeHtml, icon } from './util.js';

export const TIMES = [15, 30, 60, 120];

/** What a run without a clock counts, and how many of them it can have. */
export const UNITS = {
  typing: { name: 'words', amounts: [10, 25, 50, 100] },
  code: { name: 'snippets', amounts: [3, 5, 10, 20] },
  maths: { name: 'questions', amounts: [10, 25, 50, 100] },
};

const LENGTH = {
  name: 'length',
  choices: { any: 'Any length', line: 'One line', block: 'Blocks' },
};
const LEVEL = {
  name: 'level',
  choices: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
  start: 'medium',
};

/**
 * Filters for a topic, by topic id or else by section id.
 * A filter with `choices` picks one of them. Any other filter is on or off.
 * The chosen values reach src/js/prompts.js under the filter's name.
 */
const FILTERS = {
  words: [
    { name: 'punctuation', label: 'Punctuation', icon: 'at' },
    { name: 'numbers', label: 'Numbers', icon: 'hash' },
  ],
  sentences: [{ name: 'punctuation', label: 'Punctuation', icon: 'at', start: true }],
  symbols: [{ name: 'style', choices: { code: 'In code', bare: 'Symbols only' } }],
  numbers: [{ name: 'style', choices: { mixed: 'Mixed', whole: 'Digits only' } }],
  terminal: [],
  code: [LENGTH],
  maths: [LEVEL],
};

const filtersFor = (topic) => FILTERS[topic.id] ?? FILTERS[topic.section] ?? [];

const startValue = ({ choices, start }) => start ?? (choices ? Object.keys(choices)[0] : false);

/** The value of every filter for this topic, such as { punctuation: true, numbers: false }. */
export function filterValues(topic) {
  const saved = state.filters[topic.id] ?? {};
  return Object.fromEntries(
    filtersFor(topic).map((filter) => [filter.name, saved[filter.name] ?? startValue(filter)]),
  );
}

export const amountFor = (topic) => state.amounts[topic.section];

const button = (kind, value, label, pressed, symbol) =>
  `<button data-kind="${kind}" data-value="${value}" aria-pressed="${pressed}">${symbol ? icon(symbol) : ''}${escapeHtml(label)}</button>`;

const group = (label, buttons) =>
  `<div role="group" aria-label="${label}">${buttons.join('')}</div>`;

export function renderOptions(topic) {
  const unit = UNITS[topic.section];
  const values = filterValues(topic);
  const filters = filtersFor(topic);
  const timed = state.mode === 'time';

  const toggles = filters
    .filter((filter) => !filter.choices)
    .map(({ name, label, icon: symbol }) =>
      button(name, !values[name], label, values[name], symbol),
    );
  const groups = toggles.length ? [group('Include', toggles)] : [];
  for (const { name, choices } of filters.filter((filter) => filter.choices)) {
    groups.push(
      group(
        name,
        Object.entries(choices).map(([id, label]) => button(name, id, label, values[name] === id)),
      ),
    );
  }
  groups.push(
    group('Run by', [
      button('mode', 'time', 'Time', timed, 'timer'),
      button(
        'mode',
        'count',
        unit.name[0].toUpperCase() + unit.name.slice(1),
        !timed,
        'list-numbers',
      ),
    ]),
    group(
      timed ? 'Seconds' : unit.name,
      timed
        ? TIMES.map((seconds) => button('duration', seconds, seconds, state.duration === seconds))
        : unit.amounts.map((amount) =>
            button('amount', amount, amount, amountFor(topic) === amount),
          ),
    ),
  );
  byId('options').innerHTML = groups.join('');
}

function choose(topic, kind, value) {
  if (kind === 'mode') state.mode = value;
  else if (kind === 'duration') state.duration = Number(value);
  else if (kind === 'amount') state.amounts[topic.section] = Number(value);
  else {
    const parsed = { true: true, false: false }[value] ?? value;
    state.filters[topic.id] = { ...state.filters[topic.id], [kind]: parsed };
  }
  save({ quiet: true });
}

export function setDuration(seconds) {
  state.mode = 'time';
  state.duration = seconds;
  save({ quiet: true });
}

export function setupOptions(getTopic, onChange) {
  byId('options').addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    choose(getTopic(), target.dataset.kind, target.dataset.value);
    onChange();
  });
}
