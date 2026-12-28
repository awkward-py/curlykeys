import { byId, escapeHtml } from './util.js';

const LINES = ['arr.map((x) => x * 2)', 'git commit -m "done"', '0b1101 === 13', '<p class="hi">'];
const PAUSE = 14; // steps to wait on a finished line

let line = 0;
let length = 0;

function draw() {
  const text = LINES[line];
  byId('hero-demo').innerHTML =
    `<b>${escapeHtml(text.slice(0, length))}</b><i></i>${escapeHtml(text.slice(length))}`;
}

function step() {
  const { top, bottom } = byId('hero-demo').getBoundingClientRect();
  if (bottom < 0 || top > innerHeight) return;
  draw();
  if (++length > LINES[line].length + PAUSE) {
    length = 0;
    line = (line + 1) % LINES.length;
  }
}

export function setupHero() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    length = 12;
    draw();
  } else {
    setInterval(step, 130);
  }
}
