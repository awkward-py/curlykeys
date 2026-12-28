import { save, state } from './store.js';
import { byId } from './util.js';

const CHOICES = [30, 60, 120];

export function renderDuration() {
  byId('duration').innerHTML = CHOICES.map(
    (seconds) =>
      `<button data-seconds="${seconds}" aria-pressed="${state.duration === seconds}">${seconds}s</button>`,
  ).join('');
}

export function setDuration(seconds) {
  state.duration = seconds;
  save();
  renderDuration();
}

export function setupDuration(onChange = () => {}) {
  renderDuration();
  byId('duration').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    setDuration(Number(button.dataset.seconds));
    onChange();
  });
}
