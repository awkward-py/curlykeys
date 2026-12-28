import { topicById } from './catalog.js';
import { fingerFor, isSymbol } from './keyboard.js';
import { renderKeymap } from './keymap.js';
import { nextPrompt, weakestMaths, weakestSymbols } from './prompts.js';
import { recordKey, recordMaths, saveRun, state } from './store.js';
import { byId, escapeHtml } from './util.js';

const CHARS_PER_WORD = 5;
const WORDS_PER_ANSWER = 2;
const SLOW_ANSWER_MS = 6000;
const PAD_KEYS = ['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', 'Skip'];

const input = byId('typing-input');

let topic;
let focus; // symbol group being drilled, if any
let current;
let upcoming;
let typed = '';
let run = null; // null until the first key
let timer;
let lastKeyAt = 0;
let promptShownAt = 0;
let onFinish = () => {};

const isMaths = () => topic.section === 'maths';

export function startGame(nextTopic, { focusGroup = null, autofocus = true } = {}) {
  topic = nextTopic;
  focus = focusGroup;
  stopGame();
  byId('run-view').hidden = false;
  byId('result-view').hidden = true;
  byId('number-pad').hidden = !isMaths();
  input.inputMode = isMaths() ? 'none' : 'text';

  const title = byId('game-title');
  if (title) title.textContent = focus ? `${topic.name}  ${focus.label}` : topic.name;

  current = nextPrompt(topic, { focus });
  upcoming = nextPrompt(topic, { focus, previous: current.text });
  renderPrompt(isMaths() ? 'Type the answer. Enter skips.' : 'Start typing. Tab restarts the run.');
  renderStats();
  if (autofocus) input.focus({ preventScroll: true });
}

export function stopGame() {
  clearInterval(timer);
  run = null;
  typed = '';
  input.value = '';
}

export const restartGame = () => startGame(topic, { focusGroup: focus });

function beginRun() {
  const now = performance.now();
  run = { startedAt: now, hits: 0, misses: 0, solved: 0, missed: 0, mistakes: {} };
  lastKeyAt = now;
  promptShownAt = now;
  timer = setInterval(() => {
    renderStats();
    if (performance.now() - run.startedAt >= state.duration * 1000) finishRun();
  }, 100);
}

function advance() {
  current = upcoming;
  upcoming = nextPrompt(topic, { focus, previous: current.text });
  typed = '';
  input.value = '';
  lastKeyAt = promptShownAt = performance.now();
}

function countMistake(label) {
  run.mistakes[label] = (run.mistakes[label] ?? 0) + 1;
}

// Typing

// Phone keyboards swap straight quotes and dashes for typographic ones.
const normalise = (value) =>
  value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/—/g, '--').replace(/–/g, '-');

function handleText(value) {
  const { text } = current;
  const now = performance.now();

  if (value.length > typed.length) {
    if (!run) beginRun();
    // Ignore Enter where the line does not break.
    if (value.endsWith('\n') && text[value.length - 1] !== '\n') value = value.slice(0, -1);
    value = value.slice(0, text.length);

    for (let i = typed.length; i < value.length; i++) {
      const correct = value[i] === text[i];
      recordKey(text[i], correct, now - lastKeyAt);
      if (correct) {
        run.hits++;
      } else {
        run.misses++;
        countMistake(text[i]);
      }
    }
    // Fill in the indent after a line break, like an editor does.
    if (value.endsWith('\n')) while (text[value.length] === ' ') value += ' ';
    lastKeyAt = now;
  }

  if (input.value !== value) input.value = value;
  typed = value;
  if (typed === text) advance();
  renderPrompt(typingHint());
}

function typingHint() {
  if (!run) return '';
  const next = current.text[typed.length];
  if (next === undefined) return 'Fix the marked letters to go on.';
  if (next === '\n') return 'Press Enter';
  if (!isSymbol(next)) return '';
  const { finger, shift } = fingerFor(next);
  return shift ? `${finger} + ${shift}` : finger;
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
    recordMaths(current.mathsId, true, time);
    if (time > SLOW_ANSWER_MS) hint = `Faster way: ${current.working}`;
    advance();
  }
  renderPrompt(hint);
}

function missAnswer() {
  if (!run) beginRun();
  const { question, answer, working, mathsId } = current;
  run.missed++;
  recordMaths(mathsId, false);
  countMistake(topicById(mathsId).name);
  advance();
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
  const { mistakes, solved } = run;
  const result = scoreRun(run, state.duration);
  const worst = Object.entries(mistakes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([label]) => keyName(label));

  stopGame();
  const isBest = saveRun({ topicId: topic.id, ...result });
  renderResult(result, solved, worst);
  onFinish({ topic, ...result, worst, isBest });
}

// Rendering

function renderPrompt(hint) {
  const element = byId('prompt-text');
  element.className = current.text ? '' : 'maths';
  element.innerHTML = current.text
    ? [...current.text].map(renderChar).join('')
    : `${escapeHtml(current.question)} = <span class="answer">${typed || '?'}</span>`;
  byId('hint').textContent = hint;
}

function renderChar(char, index) {
  const shown = char === '\n' ? '↵\n' : char;
  if (index > typed.length) return escapeHtml(shown);
  if (index === typed.length) return `<span class="current">${escapeHtml(shown)}</span>`;
  if (typed[index] === char) return `<span class="right">${escapeHtml(shown)}</span>`;
  return `<span class="wrong">${escapeHtml(char === ' ' ? '·' : shown)}</span>`;
}

function renderStats() {
  const elapsed = run ? (performance.now() - run.startedAt) / 1000 : 0;
  const stats = run && scoreRun(run, Math.max(elapsed, 1));
  byId('time').textContent = Math.max(0, Math.ceil(state.duration - elapsed));
  byId('wpm-label').textContent = isMaths() ? 'Solved' : 'WPM';
  byId('wpm').textContent = isMaths() ? (run?.solved ?? 0) : (stats?.wpm ?? 0);
  byId('accuracy').textContent = `${stats?.tries ? stats.accuracy : 100}%`;
}

function renderResult({ tries, accuracy, wpm, score }, solved, worst) {
  const maths = isMaths();
  const cards = [
    [score, 'Score'],
    maths ? [solved, 'Solved'] : [wpm, 'WPM'],
    [`${accuracy}%`, 'Accuracy'],
  ];
  byId('result-cards').innerHTML = cards
    .map(([value, label]) => `<div><b>${value}</b><small>${label}</small></div>`)
    .join('');

  let note = tries ? 'No mistakes.' : 'Nothing typed this time.';
  if (worst.length) note = `${maths ? 'Missed topics' : 'Missed keys'}: ${worst.join('   ')}`;
  byId('result-note').textContent = note;

  byId('drill-button').textContent = maths ? 'Drill weakest topic' : 'Drill weakest keys';
  byId('keymap-result').hidden = maths;
  renderKeymap(byId('keymap-result'));
  byId('run-view').hidden = true;
  byId('number-pad').hidden = true;
  byId('result-view').hidden = false;
  // Wait a moment so that the last key press does not start a new run.
  setTimeout(() => {
    if (!byId('result-view').hidden) byId('run-again').focus({ preventScroll: true });
  }, 900);
}

// Events

function drillWeakest() {
  if (isMaths()) startGame(topicById(weakestMaths()[0]));
  else startGame(topicById('symbols'), { focusGroup: weakestSymbols()[0] });
}

function pressPad(key) {
  if (key === 'Skip') return missAnswer();
  handleAnswer(key === '⌫' ? typed.slice(0, -1) : typed + key);
  renderStats();
}

export function setupGame(options = {}) {
  onFinish = options.onFinish ?? onFinish;

  input.addEventListener('input', () => {
    if (isMaths()) handleAnswer(input.value);
    else handleText(normalise(input.value));
    renderStats();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Tab' && !event.shiftKey) {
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

  const pad = byId('number-pad');
  pad.innerHTML = PAD_KEYS.map((key) => `<button data-key="${key}">${key}</button>`).join('');
  pad.addEventListener('click', (event) => {
    if (event.target.dataset.key) pressPad(event.target.dataset.key);
  });

  byId('run-again').addEventListener('click', restartGame);
  byId('drill-button').addEventListener('click', drillWeakest);
}
