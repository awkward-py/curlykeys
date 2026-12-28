import { sections, topicById } from './catalog.js';
import { renderChart } from './chart.js';
import { renderKeymap } from './keymap.js';
import { amountFor, filterValues, renderOptions, setupOptions, UNITS } from './options.js';
import {
  codeSnippet,
  flowingText,
  mathsQuestion,
  weakestMaths,
  weakestSymbols,
} from './prompts.js';
import { showMember } from './member.js';
import { setupShare } from './share.js';
import { recordKey, recordMaths, saveRun, saveUnfinished, state } from './store.js';
import { byId, escapeHtml } from './util.js';

const CHARS_PER_WORD = 5;
const WORDS_PER_ANSWER = 2;
const SLOW_ANSWER_MS = 6000;
const WORDS_AT_ONCE = 60; // in a timed run, more text is added before these run out
const CHARS_LEFT_TO_ADD = 160;
const SKIPPED = '·'; // stands for letters jumped over with Space
const PAD_KEYS = ['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', 'Skip'];

const input = byId('typing-input');

let topic;
let focus; // symbol group being drilled, if any
let filters;
let current; // { text } or, for maths, { question, answer, working, mathsId }
let typed = '';
let run = null; // null until the first key
let timer;
let lastKeyAt = 0;
let promptShownAt = 0;
let finished = () => {}; // called after each run
let lastResult = null;
let challenge = 0; // points or WPM from a friend's link, 0 when there is none

const isMaths = () => topic.section === 'maths';
const isCode = () => topic.section === 'code';
const isTimed = () => state.mode === 'time';

export function startGame(
  nextTopic,
  { focusGroup = null, autofocus = true, toBeat = 0, wait = false } = {},
) {
  topic = nextTopic;
  focus = focusGroup;
  challenge = toBeat;
  filters = filterValues(topic);
  stopGame();
  byId('options').hidden = false;
  byId('run-view').hidden = false;
  byId('result-view').hidden = true;
  byId('number-pad').hidden = !isMaths();
  input.inputMode = isMaths() ? 'none' : 'text';

  renderOptions(topic);
  renderChallenge();
  renderTopicSwitch();
  current = createPrompt();
  renderPrompt(isMaths() ? 'Type the answer. Enter skips.' : startHint());
  renderStats();
  byId('start-cover').hidden = !wait;
  if (autofocus) focusInput();
}

const focusInput = () => input.focus({ preventScroll: true });

function uncover() {
  byId('start-cover').hidden = true;
  focusInput();
}

export function stopGame() {
  if (run) saveUnfinished(elapsedSeconds());
  endRun();
}

function endRun() {
  clearInterval(timer);
  run = null;
  typed = '';
  input.value = '';
  byId('game-window').classList.remove('running');
}

export const restartGame = (options) =>
  startGame(topic, { focusGroup: focus, toBeat: challenge, ...options });

const startHint = () =>
  focus ? `Drilling ${focus.label}. Start typing.` : 'Start typing. Tab restarts the run.';

function createPrompt() {
  if (isMaths()) return mathsQuestion(topic, filters);
  if (isCode()) return { text: codeSnippet(topic, filters, current?.text) };
  const count = isTimed() ? WORDS_AT_ONCE : amountFor(topic);
  return { text: flowingText(topic, count, filters, focus) };
}

function beginRun() {
  const now = performance.now();
  run = {
    startedAt: now,
    hits: 0,
    misses: 0,
    solved: 0,
    missed: 0,
    done: 0,
    mistakes: {},
    log: [],
  };
  lastKeyAt = now;
  promptShownAt = now;
  byId('game-window').classList.add('running');
  timer = setInterval(() => {
    renderStats();
    if (isTimed() && elapsedSeconds() >= state.duration) finishRun();
  }, 100);
}

const elapsedSeconds = () => (performance.now() - run.startedAt) / 1000;

/** Moves on to the next snippet or question. Returns false when that was the last one. */
function advance() {
  run.done++;
  if (!isTimed() && run.done >= amountFor(topic)) {
    finishRun();
    return false;
  }
  current = createPrompt();
  typed = '';
  input.value = '';
  lastKeyAt = promptShownAt = performance.now();
  return true;
}

function countMistake(label) {
  run.mistakes[label] = (run.mistakes[label] ?? 0) + 1;
}

// Typing

// Phone keyboards swap straight quotes and dashes for typographic ones.
const normalise = (value) =>
  value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/—/g, '--').replace(/–/g, '-');

/** Remembers when each key or answer came, for the chart. */
const logTry = (hit) => run.log.push({ at: elapsedSeconds(), hit });

function recordChar(expected, correct, time) {
  logTry(correct);
  recordKey(expected, correct, time);
  if (correct) {
    run.hits++;
  } else {
    run.misses++;
    countMistake(expected);
  }
}

/**
 * Adds one character to a running text and returns what is typed so far.
 * A missed or extra letter must not push the words after it out of place.
 */
function addToFlow(value, char, time) {
  const { text } = current;
  const expected = text[value.length];
  if (char === '\n' || expected === undefined) return value;

  if (char === ' ' && expected !== ' ') {
    if (!value || text[value.length - 1] === ' ') return value; // no letter of this word yet
    recordChar(expected, false);
    const wordEnd = text.indexOf(' ', value.length);
    const end = wordEnd < 0 ? text.length : wordEnd;
    return value + SKIPPED.repeat(end - value.length) + (wordEnd < 0 ? '' : ' ');
  }
  recordChar(expected, char === expected, time);
  return char !== ' ' && expected === ' ' ? value : value + char;
}

/** Adds one character to a code snippet. Wrong ones stay marked, but do not hold anyone up. */
function addToCode(value, char, time) {
  const { text } = current;
  const expected = text[value.length];
  if (expected === undefined || (char === '\n' && expected !== '\n')) return value;
  recordChar(expected, char === expected, time);
  if (expected === '\n' && char !== '\n') return value; // only Enter ends a line
  let result = value + char;
  // Fill in the indent after a line break, like an editor does.
  if (char === '\n') while (text[result.length] === ' ') result += ' ';
  return result;
}

function handleText(value) {
  if (value.length <= typed.length) {
    typed = typed.slice(0, value.length);
  } else {
    if (!run) beginRun();
    const now = performance.now();
    const add = isCode() ? addToCode : addToFlow;
    for (const char of value.slice(typed.length)) typed = add(typed, char, now - lastKeyAt);
    lastKeyAt = now;
  }

  const atEnd = typed.length === current.text.length;
  if (isCode() && atEnd) {
    if (!advance()) return;
  } else if (!isCode() && atEnd && !isTimed()) {
    return finishRun();
  } else if (!isCode() && isTimed() && current.text.length - typed.length < CHARS_LEFT_TO_ADD) {
    current.text += ` ${flowingText(topic, WORDS_AT_ONCE, filters, focus, current.text)}`;
  }

  if (input.value !== typed) input.value = typed;
  renderPrompt(typingHint());
}

function typingHint() {
  if (!run) return startHint();
  const next = current.text[typed.length];
  return next === '\n' ? 'Press Enter' : '';
}

// Maths

function handleAnswer(value) {
  typed = value.replace(/\D/g, '').slice(0, current.answer.length);
  input.value = typed;
  if (typed && !run) beginRun();

  let hint = '';
  if (run && typed.length === current.answer.length) {
    if (typed !== current.answer) return missAnswer();
    const time = performance.now() - promptShownAt;
    run.solved++;
    logTry(true);
    recordMaths(current.mathsId, true, time);
    if (time > SLOW_ANSWER_MS) hint = `Faster way: ${current.working}`;
    if (!advance()) return;
  }
  renderPrompt(hint);
}

function missAnswer() {
  if (!run) beginRun();
  const { question, answer, working, mathsId } = current;
  run.missed++;
  logTry(false);
  recordMaths(mathsId, false);
  countMistake(topicById(mathsId).name);
  if (!advance()) return;
  renderPrompt(`${question} = ${answer}.  ${working}`);
  renderStats();
}

// Finish

export function scoreRun({ hits, misses, solved, missed }, seconds) {
  const minutes = seconds / 60;
  const tries = hits + misses + solved + missed;
  const accuracy = tries ? (hits + solved) / tries : 0;
  const words = hits / CHARS_PER_WORD + solved * WORDS_PER_ANSWER;
  return {
    tries,
    accuracy: Math.round(accuracy * 100),
    wpm: Math.round(hits / CHARS_PER_WORD / minutes),
    score: Math.round((words / minutes) * accuracy),
  };
}

const keyName = (label) => ({ ' ': 'Space', '\n': 'Enter' })[label] ?? label;

function finishRun() {
  const { mistakes, solved, log } = run;
  const seconds = isTimed() ? state.duration : Math.max(elapsedSeconds(), 1);
  const result = scoreRun(run, seconds);
  const worst = Object.entries(mistakes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([label]) => keyName(label));

  const misses = run.misses + run.missed;
  const speed = isMaths() ? Math.round(solved / (seconds / 60)) : result.wpm;

  endRun();
  const { xp, isBest } = saveRun({
    topicId: topic.id,
    ...result,
    speed,
    seconds,
    misses,
    maths: isMaths(),
    mode: focus ? undefined : state.mode,
    amount: isTimed() ? state.duration : amountFor(topic),
  });
  byId('result-xp').textContent = isBest ? `+${xp} XP, new personal best!` : `+${xp} XP`;
  renderResult({ ...result, solved, seconds, worst });
  renderChart({ log, seconds, maths: isMaths(), wpm: result.wpm });
  lastResult = { ...result, topic, solved, seconds, log, maths: isMaths() };
  renderChallenge(lastResult);
  finished();
}

// Rendering

function charStyle(char, index) {
  if (index > typed.length) return '';
  if (index === typed.length) return 'current';
  return typed[index] === char ? 'right' : 'wrong';
}

/** Neighbours with the same style share one element, which keeps long texts quick to draw. */
function renderText(text) {
  let html = '';
  for (let start = 0, end = 0; start < text.length; start = end) {
    const style = charStyle(text[start], start);
    while (end < text.length && charStyle(text[end], end) === style) end++;
    let part = text.slice(start, end).replaceAll('\n', '↵\n');
    if (style === 'wrong') part = part.replaceAll(' ', '·');
    html += style ? `<span class="${style}">${escapeHtml(part)}</span>` : escapeHtml(part);
  }
  return html;
}

function renderPrompt(hint) {
  const element = byId('prompt-text');
  byId('hint').textContent = hint;
  if (isMaths()) {
    element.className = 'maths';
    element.innerHTML = `<span>${escapeHtml(current.question)} = <span class="answer">${typed || '?'}</span></span>`;
    return;
  }
  element.className = isCode() ? 'code' : '';
  element.innerHTML = renderText(current.text);
  // Keep the line being typed second from the top.
  const cursor = element.querySelector('.current');
  if (cursor)
    element.scrollTop = cursor.offsetTop - parseFloat(getComputedStyle(element).lineHeight);
}

function renderTopicSwitch() {
  byId('topic-switch').innerHTML = sections
    .find((section) => section.id === topic.section)
    .topics.map(
      ({ id, name }) =>
        `<button data-topic="${id}" aria-pressed="${id === topic.id}">${escapeHtml(name)}</button>`,
    )
    .join('');
}

function progressText() {
  if (isTimed()) return Math.max(0, Math.ceil(state.duration - (run ? elapsedSeconds() : 0)));
  if (isMaths() || isCode()) return `${run?.done ?? 0}/${amountFor(topic)}`;
  const count = (text) => text.split(' ').length - 1;
  return `${count(typed)}/${count(current.text) + 1}`;
}

function renderStats() {
  const stats = run && scoreRun(run, Math.max(elapsedSeconds(), 1));
  byId('time').textContent = progressText();
  byId('time-label').textContent = isTimed() ? 'seconds' : UNITS[topic.section].name;
  byId('wpm-label').textContent = isMaths() ? 'solved' : 'WPM';
  byId('wpm').textContent = isMaths() ? (run?.solved ?? 0) : (stats?.wpm ?? 0);
  byId('accuracy').textContent = `${stats?.tries ? stats.accuracy : 100}%`;
}

/** Shows the friend's result to beat, and after a run whether it was beaten. */
function renderChallenge(result) {
  const element = byId('challenge');
  element.hidden = !challenge;
  if (!challenge) return;
  const target = isMaths() ? `${challenge} points` : `${challenge} WPM`;
  if (!result) {
    element.textContent = `Your friend got ${target}. Can you beat it?`;
    return;
  }
  const mine = isMaths() ? result.score : result.wpm;
  if (mine > challenge) element.textContent = `You beat your friend's ${target}!`;
  else if (mine === challenge) element.textContent = `A tie! Your friend also got ${target}.`;
  else element.textContent = `Your friend is still ahead with ${target}. Go again?`;
}

function renderResult({ tries, accuracy, wpm, score, solved, seconds, worst }) {
  const maths = isMaths();
  const cards = [
    [score, 'Score'],
    maths ? [solved, 'Solved'] : [wpm, 'WPM'],
    [`${accuracy}%`, 'Accuracy'],
    [`${Math.round(seconds)}s`, 'Time'],
  ];
  byId('result-cards').innerHTML = cards
    .map(([value, label]) => `<div><b>${value}</b><small>${label}</small></div>`)
    .join('');

  let note = tries ? 'No mistakes.' : 'Nothing typed this time.';
  if (worst.length) note = `${maths ? 'Missed topics' : 'Missed keys'}: ${worst.join('   ')}`;
  byId('result-note').textContent = note;

  byId('share-button').hidden = !tries;
  byId('drill-button').textContent = maths ? 'Drill weakest topic' : 'Drill weakest keys';
  byId('keymap-result').hidden = maths;
  renderKeymap(byId('keymap-result'));
  byId('options').hidden = true; // nothing to choose until the next run
  byId('run-view').hidden = true;
  byId('result-view').hidden = false;
  // Wait a moment so that the last key press does not start a new run.
  setTimeout(() => {
    if (!byId('result-view').hidden) byId('run-again').focus({ preventScroll: true });
  }, 900);
}

// Events

function pressPad(key) {
  if (key === 'Skip') return missAnswer();
  handleAnswer(key === '⌫' ? typed.slice(0, -1) : typed + key);
  if (run) renderStats();
}

const PASSIVE_KEYS = /^(Shift|Control|Alt|AltGraph|Meta|CapsLock|Escape|F\d+)$/;

/** The key that takes the cover away only starts the game. It is never typed or counted. */
function startWithKey(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || PASSIVE_KEYS.test(event.key)) return;
  if (event.key === 'Tab' && event.shiftKey) return;
  event.preventDefault();
  uncover();
}

/** Typing works from anywhere on the page while the text is in view, without a click. */
function typeWithoutClick(event) {
  const { target, key } = event;
  const covered = !byId('start-cover').hidden;
  const isEnter = covered && key === 'Enter' && target === document.body;
  if ((key.length !== 1 && !isEnter) || event.ctrlKey || event.metaKey || event.altKey) return;
  // Space presses a focused button and scrolls a topic page, unless a run is going on.
  const isPage = document.body.classList.contains('topic-page');
  if (key === ' ' && !run && (isPage || target !== document.body)) return;
  if (target.closest?.('input, textarea, select, dialog') || byId('run-view').hidden) return;
  if (!inView(byId('game-window'))) return;
  if (covered) startWithKey(event);
  else focusInput(); // the key then lands in the input
}

function inView(element) {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > innerHeight * 0.3 && top < innerHeight * 0.7;
}

/** `onSwitch` opens another topic. Topic pages leave it out and the game just changes over. */
export function setupGame({ onSwitch = startGame, onFinish = () => {} } = {}) {
  finished = onFinish;
  showMember();
  setupOptions(
    () => topic,
    () => restartGame(),
  );
  setupShare(() => lastResult);

  input.addEventListener('input', () => {
    // Phone keyboards and input methods skip keydown, so their first letter ends up here.
    if (!byId('start-cover').hidden) {
      input.value = '';
      uncover();
      return;
    }
    if (isMaths()) handleAnswer(input.value);
    else handleText(normalise(input.value));
    if (run) renderStats();
  });
  input.addEventListener('keydown', (event) => {
    if (!byId('start-cover').hidden) {
      startWithKey(event);
    } else if (event.repeat && !run) {
      event.preventDefault(); // the starting key is still held down
    } else if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      restartGame();
    } else if (event.key === 'Enter' && isMaths()) {
      event.preventDefault();
      if (run) missAnswer();
    }
  });
  // Keep the caret at the end, since the visible text is drawn separately.
  input.addEventListener('click', () => {
    input.setSelectionRange(input.value.length, input.value.length);
  });
  for (const type of ['paste', 'drop']) {
    input.addEventListener(type, (event) => event.preventDefault());
  }

  const cover = byId('start-cover');
  cover.firstElementChild.textContent = matchMedia('(pointer: coarse)').matches
    ? 'Tap here to start'
    : 'Press any key to start';
  cover.addEventListener('click', uncover);
  addEventListener('keydown', typeWithoutClick, { capture: true });
  // Below the game, keys belong to the rest of the page.
  addEventListener(
    'scroll',
    () => {
      if (document.activeElement === input && !inView(byId('game-window'))) input.blur();
    },
    { passive: true },
  );

  const pad = byId('number-pad');
  pad.innerHTML = PAD_KEYS.map((key) => `<button data-key="${key}">${key}</button>`).join('');
  pad.addEventListener('click', (event) => {
    byId('start-cover').hidden = true;
    if (event.target.dataset.key) pressPad(event.target.dataset.key);
  });

  byId('topic-switch').addEventListener('click', (event) => {
    if (event.target.dataset.topic) onSwitch(topicById(event.target.dataset.topic));
  });
  byId('restart').addEventListener('click', () => restartGame());
  byId('run-again').addEventListener('click', () => restartGame());
  byId('drill-button').addEventListener('click', () => {
    if (isMaths()) onSwitch(topicById(weakestMaths()[0]));
    else onSwitch(topicById('symbols'), { focusGroup: weakestSymbols()[0] });
  });
}
