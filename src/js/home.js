import { locate, sections, symbols, topicById } from './catalog.js';
import { startCloud } from './cloud.js';
import { renderCoach, reportRun, runCommand } from './coach.js';
import { renderDashboard, renderTopicList } from './dashboard.js';
import { setupGame, startGame, stopGame } from './game.js';
import { weakestSymbols } from './prompts.js';
import { setupHero } from './hero.js';
import { save, state } from './store.js';
import { readChallenge } from './share.js';
import { byId, escapeHtml } from './util.js';
import { selectedIndex, setupWheel, showWheel, turnBy } from './wheel.js';

const home = byId('home-view');
const game = byId('game');

let openSection = null; // null while the wheel shows the sections themselves

const lastTopicIndex = (sectionIndex) => state.lastTopic[sections[sectionIndex].id] ?? 0;

function showSections() {
  openSection = null;
  byId('wheel-back').hidden = true;
  showWheel(sections, state.lastSection);
}

function showSection(index) {
  openSection = index;
  state.lastSection = index;
  save();
  byId('wheel-back').hidden = false;
  showWheel(sections[index].topics, lastTopicIndex(index));
}

function goToPlayground(sectionIndex) {
  if (sectionIndex >= 0) showSection(sectionIndex);
  else showSections();
  byId('playground').scrollIntoView();
}

function play(topic, options) {
  const { sectionIndex, topicIndex } = locate(topic.id);
  openSection = sectionIndex;
  state.lastSection = sectionIndex;
  state.lastTopic[topic.section] = topicIndex;
  save();
  home.hidden = true;
  game.hidden = false;
  scrollTo(0, 0);
  startGame(topic, options);
}

function leaveGame() {
  stopGame();
  game.hidden = true;
  home.hidden = false;
  renderDashboard();
  goToPlayground(openSection);
}

function select(index) {
  const item = (openSection === null ? sections : sections[openSection].topics)[index];
  byId('hub-title').textContent = item.name;
  byId('hub-summary').textContent = item.summary;
  renderTopicList(sections[openSection ?? index], openSection === null ? -1 : index);
}

function open(index) {
  if (openSection === null) showSection(index);
  else play(sections[openSection].topics[index]);
}

function quickRun() {
  const index = openSection ?? selectedIndex();
  play(sections[index].topics[lastTopicIndex(index)]);
}

function setupCommands() {
  const actions = {
    openTopic: play,
    openSection: goToPlayground,
    reset() {
      renderDashboard();
      showSections();
    },
  };
  for (const id of ['search-form', 'coach-form']) {
    byId(id).addEventListener('submit', (event) => {
      event.preventDefault();
      const field = event.target.querySelector('input');
      const text = field.value;
      field.value = '';
      byId('search-note').textContent = runCommand(text, actions) ?? '';
    });
  }
  byId('topic-options').innerHTML = sections
    .flatMap((section) => section.topics)
    .map((topic) => `<option value="${escapeHtml(topic.name)}">`)
    .join('');
}

function setupKeys() {
  addEventListener('keydown', (event) => {
    if (document.querySelector('dialog[open]')) return; // it closes itself on Escape
    if (event.key === 'Escape') {
      if (!game.hidden) leaveGame();
      else if (openSection !== null) showSections();
      return;
    }
    const typing = event.target.tagName === 'INPUT';
    if (typing || home.hidden || scrollY < 200) return;
    if (event.key === 'ArrowRight') turnBy(1);
    else if (event.key === 'ArrowLeft') turnBy(-1);
    else if (event.key === 'Enter' && event.target === document.body) {
      event.preventDefault();
      open(selectedIndex());
    }
  });
}

function setupButtons() {
  byId('hero-start').addEventListener('click', quickRun);
  byId('topic-list').addEventListener('click', (event) => {
    const row = event.target.closest('.topic-row');
    if (row) play(topicById(row.dataset.topic));
  });
  byId('drill-list').addEventListener('click', (event) => {
    const label = event.target.closest('button')?.dataset.label;
    const focusGroup = symbols.find((group) => group.label === label);
    if (focusGroup) play(topicById('symbols'), { focusGroup });
  });
  byId('quick-run').addEventListener('click', quickRun);
  byId('wheel-back').addEventListener('click', showSections);
  byId('game-back').addEventListener('click', leaveGame);
}

/** Opens what a link asks for: #code, #play-python, #drill or a friend's #python-62. */
function followHash() {
  const target = location.hash.slice(1);
  const sectionIndex = sections.findIndex((section) => section.id === target);
  const topic = target.startsWith('play-') && topicById(target.slice(5));
  const challenge = readChallenge(target);
  const sharedTopic = challenge && topicById(challenge.topicId);
  if (sectionIndex >= 0) goToPlayground(sectionIndex);
  else if (topic) play(topic);
  else if (sharedTopic) play(sharedTopic, { toBeat: challenge.points });
  else if (target === 'drill') play(topicById('symbols'), { focusGroup: weakestSymbols()[0] });
  else return;
  // Clear it, so that the same link works again.
  history.replaceState(null, '', location.pathname);
}

setupGame({ onFinish: reportRun, onSwitch: play });
setupWheel({ onSelect: select, onOpen: open });
setupCommands();
setupButtons();
setupKeys();
setupHero();
renderDashboard();
renderCoach();
showSections();
followHash();
addEventListener('hashchange', followHash);
startCloud({ onChange: renderDashboard });
