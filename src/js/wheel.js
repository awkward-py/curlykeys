import { byId, escapeHtml } from './util.js';

export const COLOURS = [
  '#8fa5ef',
  '#f3f23a',
  '#24a093',
  '#ff7452',
  '#ffcfdd',
  '#c8f25a',
  '#d5ecff',
  '#e6defc',
  '#ffecb0',
];

const CENTRE = 400;
const OUTER = 378;
const INNER = 212;
const GAP = 7;
const DRAG_START = 6; // pixels before a press counts as a drag
const FLICK_MS = 380; // how long a flick keeps its speed
const MAX_FLICK = 900; // degrees

const ring = byId('wheel-ring');

let items = [];
let angle = 0;
let position = 0; // grows past the item count so the wheel keeps turning the same way
let onSelect = () => {};
let onOpen = () => {};

const wrap = (value) => ((value % items.length) + items.length) % items.length;

export const selectedIndex = () => wrap(position);

function point(radius, angle) {
  const x = CENTRE + radius * Math.sin(angle);
  const y = CENTRE - radius * Math.cos(angle);
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
}

function segmentPath(count) {
  const half = Math.PI / count;
  const outer = half - GAP / OUTER;
  const inner = half - GAP / INNER;
  const large = half * 2 > Math.PI ? 1 : 0;
  return [
    `M${point(OUTER, -outer)}`,
    `A${OUTER} ${OUTER} 0 ${large} 1 ${point(OUTER, outer)}`,
    `L${point(INNER, inner)}`,
    `A${INNER} ${INNER} 0 ${large} 0 ${point(INNER, -inner)}Z`,
  ].join('');
}

function segment(item, index) {
  const turn = index * step();
  const small = items.length > 6;
  const size = small ? 48 : 64;
  const fontSize = item.name.length > 7 ? 27 : 32;
  return `
    <g class="segment" data-index="${index}" transform="rotate(${turn} ${CENTRE} ${CENTRE})">
      <path class="segment-shape" d="${segmentPath(items.length)}" fill="${COLOURS[index]}"/>
      <g class="segment-label" style="--j:${turn}deg">
        <svg x="${CENTRE - size / 2}" y="${small ? 64 : 52}" width="${size}" height="${size}">
          <use href="#i-${item.icon}"/>
        </svg>
        <text x="${CENTRE}" y="${small ? 140 : 150}" style="font-size:${fontSize}px">${escapeHtml(item.name)}</text>
      </g>
    </g>`;
}

export function showWheel(newItems, index) {
  items = newItems;
  ring.classList.add('no-motion');
  ring.innerHTML = items.map(segment).join('');
  position = null;
  turnTo(index);
  ring.getBoundingClientRect(); // apply the new angle before motion is back on
  ring.classList.remove('no-motion');
}

const step = () => 360 / items.length;

function setAngle(value) {
  angle = value;
  ring.style.transform = `rotate(${angle}deg)`;
  ring.style.setProperty('--s', `${angle}deg`); // keeps the labels upright
  mark(Math.round(-angle / step()));
}

/** Highlights the segment at the top. */
function mark(newPosition) {
  if (newPosition === position) return;
  position = newPosition;
  const selected = selectedIndex();
  for (const element of ring.querySelectorAll('.segment')) {
    element.classList.toggle('active', Number(element.dataset.index) === selected);
  }
  onSelect(selected);
}

function turnTo(newPosition, seconds = 0.5) {
  ring.style.setProperty('--spin', `${seconds}s`);
  setAngle(-newPosition * step());
}

export const turnBy = (steps) => turnTo(position + steps);

/** The angle on screen right now, also in the middle of a spin. */
function visibleAngle() {
  const { a, b } = new DOMMatrix(getComputedStyle(ring).transform);
  const shown = (Math.atan2(b, a) * 180) / Math.PI;
  return shown + Math.round((angle - shown) / 360) * 360;
}

function setupDrag() {
  const stage = byId('wheel-stage');
  let drag = null;
  let dragged = false;

  const pointerAngle = ({ clientX, clientY }) => {
    const { left, top, width, height } = stage.getBoundingClientRect();
    const x = clientX - left - width / 2;
    const y = clientY - top - height / 2;
    // A finger can only move sideways here, because up and down scrolls the page.
    if (drag?.touch) return ((drag.upper ? x : -x) / (width / 2)) * 70;
    return (Math.atan2(y, x) * 180) / Math.PI;
  };

  stage.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    const { top, height } = stage.getBoundingClientRect();
    dragged = false;
    drag = { touch: event.pointerType === 'touch', upper: event.clientY < top + height / 2 };
    Object.assign(drag, { x: event.clientX, y: event.clientY, speed: 0, time: event.timeStamp });
    drag.last = pointerAngle(event);
  });

  addEventListener('pointermove', (event) => {
    if (!drag) return;
    if (!dragged) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_START) return;
      dragged = true;
      const from = visibleAngle();
      ring.classList.add('no-motion');
      stage.classList.add('dragging');
      setAngle(from);
    }
    const now = pointerAngle(event);
    let change = now - drag.last;
    if (change > 180) change -= 360;
    if (change < -180) change += 360;
    const time = Math.max(event.timeStamp - drag.time, 1);
    drag.speed = 0.6 * (change / time) + 0.4 * drag.speed;
    drag.last = now;
    drag.time = event.timeStamp;
    setAngle(angle + change);
  });

  const release = (event) => {
    if (!drag) return;
    const { speed, time } = drag;
    drag = null;
    if (!dragged) return;
    ring.classList.remove('no-motion');
    stage.classList.remove('dragging');
    ring.getBoundingClientRect();
    // Let it run on after a flick, then stop on a whole segment.
    const flick = event.timeStamp - time < 80 ? speed * FLICK_MS : 0;
    const extra = Math.max(-MAX_FLICK, Math.min(MAX_FLICK, flick));
    turnTo(Math.round(-(angle + extra) / step()), 0.5 + Math.abs(extra) / 500);
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  stage.addEventListener('click', (event) => {
    const element = event.target.closest('.segment');
    if (element && !dragged) onOpen(Number(element.dataset.index));
  });
}

/** Turns once when it first comes into view, so people see that it spins. */
function spinOnSight() {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      turnTo(position + items.length, 1.8);
    },
    { threshold: 0.6 },
  );
  observer.observe(byId('wheel-stage'));
}

export function setupWheel(handlers) {
  ({ onSelect, onOpen } = handlers);
  setupDrag();
  spinOnSight();
}
