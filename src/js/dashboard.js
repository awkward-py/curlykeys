import { sections, topicById } from './catalog.js';
import { renderKeymap } from './keymap.js';
import { levelFor } from './levels.js';
import { showMember } from './member.js';
import { weakestSymbols } from './prompts.js';
import { combine, hitRate, state, streak } from './store.js';
import { byId, escapeHtml, icon, plural, timeAgo } from './util.js';
import { COLOURS } from './wheel.js';

const RUNS_SHOWN = 6;
const DRILL_COLOURS = [
  '#ffecb0',
  '#ffcfdd',
  '#ecf6cf',
  '#d5ecff',
  '#e6defc',
  '#ffe0d8',
  '#ddf5cf',
  '#ffecb0',
];

export function renderDashboard() {
  showMember();
  const days = streak();
  byId('best-score').textContent = state.bestScore;
  byId('run-count').textContent = `/ ${state.runCount} ${plural(state.runCount, 'run')}`;
  byId('streak').textContent = days;
  byId('streak-unit').textContent = plural(days, 'day');
  byId('level').textContent = `Level ${levelFor(state.points).level}`;
  renderRecentRuns();
  renderDrillList();
  renderKeymap(byId('keymap-overview'));
}

function renderRecentRuns() {
  const runs = state.recent.filter((run) => topicById(run.topicId)).slice(0, RUNS_SHOWN);
  byId('recent-runs').innerHTML = runs.length
    ? runs
        .map(
          ({ topicId, score, accuracy, time }) => `
            <li>${icon('check')}
              <span>${escapeHtml(topicById(topicId).name)}<small>${timeAgo(time)}</small></span>
              <span class="tag learning">${Number(accuracy)}%</span><b>${Number(score)}</b>
            </li>`,
        )
        .join('')
    : '<li><span>No runs yet<small>Finish one and it lands here.</small></span></li>';
}

function renderDrillList() {
  byId('drill-list').innerHTML = weakestSymbols()
    .slice(0, 8)
    .map((group, index) => {
      const rate = hitRate(combine(group.keys));
      return `
        <button class="sketch-card" style="--c:${DRILL_COLOURS[index]}" data-label="${escapeHtml(group.label)}">
          <b>${index + 1}</b><code>${escapeHtml(group.label)}</code>
          <small>${rate === null ? 'New' : `${Math.round(rate * 100)}%`}</small>
        </button>`;
    })
    .join('');
}

function topicStatus({ best, accuracy }) {
  if (!best) return 'New';
  return accuracy >= 95 ? 'Strong' : 'Learning';
}

export function renderTopicList(section, selected) {
  byId('topic-list-title').textContent = `${section.name} topics`;
  byId('topic-list').innerHTML = section.topics
    .map((topic, index) => {
      const result = state.topics[topic.id] ?? { best: 0, accuracy: 0 };
      const status = topicStatus(result);
      const accuracy = Number(result.accuracy);
      return `
        <button class="topic-row ${index === selected ? 'selected' : ''}" data-topic="${topic.id}" aria-label="Start ${escapeHtml(topic.name)}">
          <span class="topic-name">
            <i style="background:${COLOURS[index]}">${icon(topic.icon)}</i>
            <span>${escapeHtml(topic.name)}<small>${escapeHtml(topic.summary)}</small></span>
          </span>
          <span class="go guest-only">${icon('play')}</span>
          <b class="member-only">${Number(result.best)}</b>
          <span class="member-only tag ${status.toLowerCase()}">${status}</span>
          <span class="member-only accuracy-bar"><i style="width:${accuracy}%"></i><em>${accuracy}%</em></span>
        </button>`;
    })
    .join('');
}
