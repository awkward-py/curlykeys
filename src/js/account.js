import { sections, topicById } from './catalog.js';
import { deleteAccount, loadRanks, signIn, signInOptions, signOut, startCloud } from './cloud.js';
import { levelFor } from './levels.js';
import { TIMES, UNITS } from './options.js';
import { weakestSymbols } from './prompts.js';
import {
  clearAll,
  combine,
  hitRate,
  LOWEST_ACCURACY,
  runKey,
  save,
  state,
  streak,
} from './store.js';
import { byId, escapeHtml, icon, plural, timeAgo } from './util.js';

const AVATARS = ['smile', 'wink', 'cool', 'sleepy', 'wow'];
const RANKED_SECONDS = [15, 60];
const RUNS_SHOWN = 8;
const RUNS_AVERAGED = 10;
const WEEKS_SHOWN = 53;
const ACTIVITY_STEPS = [1, 3, 6, 10]; // runs a day needs for each colour

const topics = sections.flatMap((section) => section.topics);
const art = (name) => `/assets/keycaps/${name}.webp`;
const avatarImage = (avatar) => {
  if (avatar === 'photo' && state.photo) return state.photo;
  return art(AVATARS.includes(avatar) ? avatar : AVATARS[0]);
};
const sectionOf = (topic) => sections.find((section) => section.id === topic.section);
const number = (value) => value.toLocaleString('en');
const term = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;

let joined = null;
let ranks = {};
let shownTopic = topicById('words');

function renderGreeting() {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  byId('greeting').textContent = `Good ${part}, ${state.name || 'coder'}!`;
  const last = state.recent.map((run) => topicById(run.topicId)).find(Boolean);
  byId('practise-link').href = `/#play-${(last ?? shownTopic).id}`;
  byId('practise-link').textContent = last ? `Practise ${last.name}` : 'Practise';
}

function clock(seconds) {
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return parts.map((part) => String(part).padStart(2, '0')).join(':');
}

function renderPlayer() {
  const name = state.name || 'coder';
  const { level, into, need } = levelFor(state.points);
  byId('profile-name').textContent = `Hi, ${name}!`;
  byId('profile-level').textContent = `Level ${level}`;
  byId('profile-avatar').src = avatarImage(state.avatar);
  byId('name-input').value = state.name;
  const choices = state.photo ? ['photo', ...AVATARS.slice(1)] : AVATARS;
  byId('avatar-choices').innerHTML = choices
    .map(
      (avatar) =>
        `<button type="button" data-avatar="${avatar}" aria-label="${avatar}" aria-pressed="${avatar === state.avatar}"><img src="${escapeHtml(avatarImage(avatar))}" alt="" width="36" height="36" referrerpolicy="no-referrer"></button>`,
    )
    .join('');

  byId('player-name').textContent = name;
  byId('player-avatar').src = avatarImage(state.avatar);
  byId('player-joined').textContent = joined
    ? `Joined ${new Date(joined).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`
    : '';
  byId('player-level').textContent = level;
  byId('level-bar').style.width = `${(into / need) * 100}%`;
  byId('level-xp').textContent = `${number(into)} / ${number(need)} XP`;
  byId('totals').innerHTML = [
    term('Tests started', number(state.runCount + state.abandoned)),
    term('Tests completed', number(state.runCount)),
    term('Time typing', clock(state.seconds)),
  ].join('');
}

const ENDINGS = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
const ordinalRule = new Intl.PluralRules('en', { type: 'ordinal' });
const ordinal = (value) => number(value) + ENDINGS[ordinalRule.select(value)];

function renderRanks() {
  byId('ranks-title').textContent = `All-time ${shownTopic.name} rank`;
  byId('rank-list').innerHTML = RANKED_SECONDS.map((seconds) => {
    const rank = ranks[runKey(shownTopic.id, 'time', seconds)];
    if (!rank) return term(`${seconds} seconds<small>No rank yet</small>`, '-');
    const { place, players } = rank;
    const share = Math.max(1, Math.round((place / players) * 100));
    const note = players > 1 ? `Top ${share}% of ${number(players)}` : 'First player here';
    return term(`${seconds} seconds<small>${note}</small>`, ordinal(place));
  }).join('');
}

function bestCard(mode, amounts, unit) {
  const cells = amounts.map((amount) => {
    const best = state.bests[runKey(shownTopic.id, mode, amount)];
    const date = best ? ` title="${new Date(best.time).toLocaleDateString('en-GB')}"` : '';
    return `
      <div${date}>
        <dt>${amount} ${unit}</dt>
        <dd>${best ? Number(best.speed) : '-'}<small>${best ? `${Number(best.accuracy)}%` : 'Not yet'}</small></dd>
      </div>`;
  });
  return `<dl class="panel">${cells.join('')}</dl>`;
}

function renderBests() {
  const { name, amounts } = UNITS[shownTopic.section];
  byId('bests').innerHTML = bestCard('time', TIMES, 'seconds') + bestCard('count', amounts, name);
  const speed = shownTopic.section === 'maths' ? 'answers a minute' : 'words a minute';
  byId('bests-note').textContent =
    `Speed is in ${speed}. Runs under ${LOWEST_ACCURACY}% accuracy do not count.`;
}

function renderTopicChoice() {
  byId('best-topic').innerHTML = sections
    .map(({ name, topics: choices }) => {
      const options = choices.map((topic) => `<option value="${topic.id}">${topic.name}</option>`);
      return `<optgroup label="${name}">${options.join('')}</optgroup>`;
    })
    .join('');
  byId('best-topic').value = shownTopic.id;
}

/** One square for each day of the last year, a column for each week. */
function renderActivity() {
  const today = new Date();
  const first = new Date(today);
  first.setDate(today.getDate() - today.getDay() - (WEEKS_SHOWN - 1) * 7);

  let total = 0;
  let html = '';
  for (let week = 0; week < WEEKS_SHOWN; week++) {
    const days = [];
    let month = '';
    for (let weekday = 0; weekday < 7; weekday++) {
      const day = new Date(first);
      day.setDate(first.getDate() + week * 7 + weekday);
      if (day > today) break;
      if (day.getDate() === 1) month = day.toLocaleDateString('en', { month: 'short' });
      const date = day.toDateString();
      const runs = state.perDay[date] ?? Number(state.days.includes(date));
      total += runs;
      const level = ACTIVITY_STEPS.filter((step) => runs >= step).length;
      days.push(`<i data-level="${level}" title="${date}: ${runs} ${plural(runs, 'run')}"></i>`);
    }
    html += `<div><small>${month}</small>${days.join('')}</div>`;
  }
  const text = `${number(total)} ${plural(total, 'run')} in the last year`;
  const element = byId('activity');
  element.innerHTML = html;
  element.setAttribute('aria-label', text);
  element.scrollLeft = element.scrollWidth; // the newest weeks are at the end
  byId('activity-total').textContent = text;
}

function runName({ mode, amount, topicId }) {
  if (!mode) return '';
  return mode === 'time'
    ? `${amount} seconds`
    : `${amount} ${UNITS[topicById(topicId).section].name}`;
}

function renderRuns() {
  const runs = state.recent.filter((run) => topicById(run.topicId));
  const measured = runs.filter((run) => run.speed && topicById(run.topicId).section !== 'maths');
  const last = measured.slice(0, RUNS_AVERAGED);
  const average = (field) =>
    Math.round(last.reduce((sum, run) => sum + run[field], 0) / last.length);
  byId('recent-average').textContent = last.length
    ? `Average ${average('speed')} WPM at ${average('accuracy')}%`
    : '';

  const rows = runs.slice(0, RUNS_SHOWN).map((run) => {
    const topic = topicById(run.topicId);
    return `
      <tr>
        <td><div><img src="${art(topic.art)}" alt="" width="34" height="34"><span>${escapeHtml(topic.name)}<small>${runName(run)}</small></span></div></td>
        <td>${run.speed ?? '-'}</td>
        <td>${Number(run.accuracy)}%</td>
        <td>${timeAgo(run.time)}</td>
      </tr>`;
  });
  byId('runs').innerHTML = rows.length
    ? `<table><thead><tr><th scope="col">Test</th><th scope="col">Speed</th><th scope="col">Accuracy</th><th scope="col">When</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
    : '<p>Finish a run and it shows up here.</p>';
}

function renderWeek() {
  const today = new Date();
  byId('week').innerHTML = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() - today.getDay() + index);
    const done = state.days.includes(day.toDateString());
    const name = day.toLocaleDateString('en', { weekday: 'long' });
    const style = [done && 'done', index === today.getDay() && 'today'].filter(Boolean).join(' ');
    const mark = done
      ? '<svg class="icon" aria-hidden="true"><use href="#i-lightning"/></svg>'
      : name[0];
    return `<li class="${style}" aria-label="${name}${done ? ', practised' : ''}">${mark}</li>`;
  }).join('');
}

function renderStreak() {
  const days = streak();
  byId('streak-count').textContent = days;
  byId('streak-title').innerHTML = days
    ? `You're on a<br>${days}-day streak`
    : 'Finish a run to<br>start a streak';
  renderWeek();

  const ranked = topics
    .map((topic) => ({ topic, points: Number(state.topics[topic.id]?.points ?? 0) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, 4);
  byId('top-topics').innerHTML = ranked.length
    ? ranked
        .map(
          ({ topic, points }) =>
            `<li><b>${escapeHtml(topic.name)}</b><span class="bar"><i style="width:${(points / ranked[0].points) * 100}%"></i></span><small>${number(points)} XP</small></li>`,
        )
        .join('')
    : '<li class="empty">Your top topics show up here.</li>';

  const weak = weakestSymbols()
    .filter((group) => (hitRate(combine(group.keys)) ?? 1) < 0.95)
    .slice(0, 3);
  byId('weak-keys').innerHTML = weak.length
    ? `Your weak keys: ${weak.map((group) => `<code>${escapeHtml(group.label)}</code>`).join(' ')} <a href="/#drill">Drill them</a>`
    : '<a href="/#drill">Drill symbols</a> now and then. They slow most people down';
}

export function renderAccount() {
  renderGreeting();
  renderPlayer();
  renderRanks();
  renderBests();
  renderActivity();
  renderRuns();
  renderStreak();
}

byId('best-topic').addEventListener('change', (event) => {
  shownTopic = topicById(event.target.value);
  renderRanks();
  renderBests();
});
byId('avatar-choices').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  state.avatar = button.dataset.avatar;
  state.name = byId('name-input').value.trim();
  save();
  renderAccount();
});
byId('profile-form').addEventListener('submit', (event) => {
  event.preventDefault();
  state.name = byId('name-input').value.trim();
  save();
  byId('profile').open = false;
  renderAccount();
});

renderTopicChoice();
renderAccount();

// Sign-in

const showMessage = (text) => {
  byId('sync-message').textContent = text;
};

const showView = (view) => {
  byId('account').dataset.view = view;
};

/** Asks people to sign in. Without any sign-in option the dashboard stays open to everyone. */
async function showSignIn() {
  const options = await signInOptions();
  byId('sign-in-buttons').innerHTML = options
    .map(
      ([id, name]) =>
        `<button data-provider="${id}">${icon(`${id}-logo`)}Continue with ${name}</button>`,
    )
    .join('');
  showView(options.length ? 'sign-in' : 'open');
}

function showSignedIn({ email, joined: date }) {
  joined = date;
  byId('account-actions').hidden = false;
  byId('account-email').textContent = email ? `Signed in as ${email}` : 'Signed in';
  renderAccount();
  showView('open');
  renderActivity(); // scrolls to the newest week, which needs a visible page
}

function showSignedOut() {
  joined = null;
  ranks = {};
  byId('account-actions').hidden = true;
  byId('delete-confirm').hidden = true;
  byId('reset-confirm').hidden = true;
  byId('profile').open = false;
  renderAccount();
  return showSignIn();
}

/** Runs one account action with the button locked and a message if it fails. */
async function attempt(button, action, failure) {
  button.disabled = true;
  showMessage('');
  try {
    await action();
  } catch {
    showMessage(failure);
  }
  button.disabled = false;
}

byId('sign-in-buttons').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  attempt(
    button,
    () => signIn(button.dataset.provider),
    'Sign-in did not start. Please try again.',
  );
});
byId('sign-out').addEventListener('click', (event) =>
  attempt(
    event.target,
    () => signOut().then(showSignedOut),
    'Your last runs are not saved yet, so you are still signed in. Check your connection and try again.',
  ),
);
byId('reset').addEventListener('click', () => {
  byId('reset-confirm').hidden = false;
});
byId('reset-cancel').addEventListener('click', () => {
  byId('reset-confirm').hidden = true;
});
byId('reset-yes').addEventListener('click', () => {
  clearAll();
  byId('reset-confirm').hidden = true;
  byId('profile').open = false;
  renderAccount();
});
byId('delete-account').addEventListener('click', () => {
  byId('delete-confirm').hidden = false;
});
byId('delete-cancel').addEventListener('click', () => {
  byId('delete-confirm').hidden = true;
});
byId('delete-yes').addEventListener('click', (event) =>
  attempt(
    event.target,
    () => deleteAccount().then(showSignedOut),
    'The account was not deleted. Please try again.',
  ),
);

const signInFailed = new URLSearchParams(location.search).has('error');
if (signInFailed) {
  showMessage('Sign-in was cancelled or did not work. Please try again.');
  history.replaceState(null, '', location.pathname);
}

/** Ranks change with every save, so they are read again after each one. */
async function refresh() {
  renderAccount();
  try {
    ranks = await loadRanks();
    renderRanks();
  } catch {
    // The rest of the page does not need them.
  }
}

const profile = await startCloud({
  onChange: refresh,
  onError: () =>
    showMessage('Could not reach your account. Progress is kept here and saved later.'),
});
if (profile) showSignedIn(profile);
else await showSignIn();
