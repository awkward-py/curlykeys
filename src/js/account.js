import { sections, topicById } from './catalog.js';
import { deleteAccount, signIn, signInOptions, signOut, startCloud } from './cloud.js';
import { weakestSymbols } from './prompts.js';
import { combine, hitRate, runsToday, save, state, streak } from './store.js';
import { byId, escapeHtml, icon, pick, plural } from './util.js';

const DAILY_GOAL = 3;
const POINTS_PER_LEVEL = 250;
const CARDS_SHOWN = 4;
const AVATARS = ['fox', 'panda', 'tiger', 'ninja', 'penguin'];

const topics = sections.flatMap((section) => section.topics);
const art = (name) => `/assets/icons-3d/${name}.webp`;
const avatarImage = (avatar) =>
  avatar === 'photo' && state.photo ? state.photo : art(avatar === 'photo' ? 'fox' : avatar);
const playLink = (topic) => `/#play-${topic.id}`;
const sectionName = (topic) => sections.find((section) => section.id === topic.section).name;
const resultOf = (topic) => ({ best: 0, accuracy: 0, points: 0, ...state.topics[topic.id] });

let filter = 'all';
let showAll = false;

function renderProfile() {
  const name = state.name || 'coder';
  const hour = new Date().getHours();
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const left = Math.max(DAILY_GOAL - runsToday(), 0);

  byId('greeting').textContent = `Good ${part}, ${name}!`;
  byId('goal').textContent = left
    ? `${left} more ${plural(left, 'run')} to reach today's goal.`
    : "Today's goal is done. Nice work.";
  byId('profile-name').textContent = `Hi, ${name}!`;
  byId('profile-level').textContent = `Level ${1 + Math.floor(state.points / POINTS_PER_LEVEL)}`;
  byId('profile-avatar').src = avatarImage(state.avatar);
  byId('name-input').value = state.name;
  const choices = state.photo ? ['photo', ...AVATARS.slice(1)] : AVATARS;
  byId('avatar-choices').innerHTML = choices
    .map(
      (avatar) =>
        `<button type="button" data-avatar="${avatar}" aria-label="${avatar}" aria-pressed="${avatar === state.avatar}"><img src="${escapeHtml(avatarImage(avatar))}" alt="" width="36" height="36" referrerpolicy="no-referrer"></button>`,
    )
    .join('');
}

function renderTotals() {
  const tried = Object.keys(state.topics).filter(topicById).length;
  byId('totals').innerHTML = [
    ['coin', state.points, 'Points'],
    ['target', state.runCount, plural(state.runCount, 'Run')],
    ['trophy', state.bestScore, 'Best score'],
    ['symbols', `${tried}/${topics.length}`, 'Topics'],
  ]
    .map(
      ([image, value, label]) =>
        `<li><img src="${art(image)}" alt="" width="34" height="34"><span><b>${value}</b>${label}</span></li>`,
    )
    .join('');
}

function renderContinue() {
  const last = state.recent.map((run) => topicById(run.topicId)).find(Boolean);
  const topic = last ?? topicById('symbols');
  const { best, accuracy } = resultOf(topic);
  byId('continue-art').src = art(topic.art);
  byId('continue-section').textContent = sectionName(topic);
  byId('continue-name').textContent = topic.name;
  byId('continue-note').textContent = last
    ? `${accuracy}% accuracy last time, best score ${best}`
    : 'A good place to start';
  byId('continue-bar').style.width = `${accuracy}%`;
  byId('continue-link').textContent = last ? 'Practise again' : 'Start run';
  byId('continue-link').href = playLink(topic);
  byId('random-link').href = playLink(pick(topics));
}

function level({ best, accuracy }) {
  if (!best) return 'New';
  return accuracy >= 95 ? 'Strong' : 'Learning';
}

/** Topics that need work first, then new ones, then the strong ones. */
function byNeed(a, b) {
  const rank = { Learning: 0, New: 1, Strong: 2 };
  const [first, second] = [resultOf(a), resultOf(b)];
  return rank[level(first)] - rank[level(second)] || first.accuracy - second.accuracy;
}

function renderRecommended() {
  const choices = [{ id: 'all', name: 'All' }, ...sections];
  byId('filters').innerHTML = choices
    .map(
      ({ id, name }) =>
        `<button data-filter="${id}" aria-pressed="${id === filter}">${name}</button>`,
    )
    .join('');

  const matching = topics.filter((topic) => filter === 'all' || topic.section === filter);
  const shown = [...matching].sort(byNeed).slice(0, showAll ? undefined : CARDS_SHOWN);
  byId('recommended').innerHTML = shown
    .map((topic) => {
      const result = resultOf(topic);
      const tag = level(result);
      return `
        <a class="topic-card" href="${playLink(topic)}">
          <span>${sectionName(topic)}</span>
          <b>${escapeHtml(topic.name)}</b>
          <small><i class="${tag.toLowerCase()}">${tag}</i>${result.best ? `Best ${Number(result.best)}` : escapeHtml(topic.summary)}</small>
          <img src="${art(topic.art)}" alt="" width="84" height="84">
        </a>`;
    })
    .join('');

  const button = byId('see-all');
  button.hidden = matching.length <= CARDS_SHOWN;
  button.textContent = showAll ? 'Show fewer' : `See all ${matching.length} topics`;
  button.setAttribute('aria-expanded', showAll);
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
    .map((topic) => ({ topic, points: Number(resultOf(topic).points) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points)
    .slice(0, 4);
  byId('top-topics').innerHTML = ranked.length
    ? ranked
        .map(
          ({ topic, points }) =>
            `<li><b>${escapeHtml(topic.name)}</b><span class="bar"><i style="width:${(points / ranked[0].points) * 100}%"></i></span><small>${points} pts</small></li>`,
        )
        .join('')
    : '<li class="empty">Your top topics show up here.</li>';

  const weak = weakestSymbols()
    .filter((group) => (hitRate(combine(group.keys)) ?? 1) < 0.95)
    .slice(0, 3);
  byId('weak-keys').innerHTML = weak.length
    ? `Weak keys: ${weak.map((group) => `<code>${escapeHtml(group.label)}</code>`).join(' ')} <a href="/#drill">Drill them</a>`
    : '<a href="/#drill">Drill symbols</a>';
}

export function renderAccount() {
  renderProfile();
  renderTotals();
  renderContinue();
  renderRecommended();
  renderStreak();
}

byId('filters').addEventListener('click', (event) => {
  if (!event.target.dataset.filter) return;
  filter = event.target.dataset.filter;
  showAll = false;
  renderRecommended();
});
byId('see-all').addEventListener('click', () => {
  showAll = !showAll;
  renderRecommended();
});
byId('avatar-choices').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  state.avatar = button.dataset.avatar;
  state.name = byId('name-input').value.trim();
  save();
  renderProfile();
});
byId('profile-form').addEventListener('submit', (event) => {
  event.preventDefault();
  state.name = byId('name-input').value.trim();
  save();
  byId('profile').open = false;
  renderProfile();
});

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
  byId('sign-in-note').textContent = state.points
    ? `Your ${state.points} ${plural(state.points, 'point')} from this browser will be added to your account.`
    : 'See your points, streak, accuracy and weak keys on every device.';
  byId('sign-in-buttons').innerHTML = options
    .map(
      ([id, name]) =>
        `<button data-provider="${id}">${icon(`${id}-logo`)}Sign in with ${name}</button>`,
    )
    .join('');
  showView(options.length ? 'sign-in' : 'open');
}

function showSignedIn({ email }) {
  byId('account-actions').hidden = false;
  byId('account-email').textContent = email ? `Signed in as ${email}` : 'Signed in';
  showView('open');
}

function showSignedOut() {
  byId('account-actions').hidden = true;
  byId('delete-confirm').hidden = true;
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
  showMessage('Sign-in was cancelled or did not work. Your progress here is safe.');
  history.replaceState(null, '', location.pathname);
}

const profile = await startCloud({
  onChange: renderAccount,
  onError: () =>
    showMessage('Could not reach your account. Progress is kept here and saved later.'),
});
if (profile) showSignedIn(profile);
else await showSignIn();
