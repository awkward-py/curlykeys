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
const SWIPE_DISTANCE = 40;

const ring = byId('wheel-ring');

let items = [];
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
  const angle = (index * 360) / items.length;
  const small = items.length > 6;
  const size = small ? 48 : 64;
  const fontSize = item.name.length > 7 ? 27 : 32;
  return `
    <g class="segment" data-index="${index}" transform="rotate(${angle} ${CENTRE} ${CENTRE})">
      <path class="segment-shape" d="${segmentPath(items.length)}" fill="${COLOURS[index]}"/>
      <g class="segment-label" style="--j:${angle}deg">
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
  turnTo(index);
  ring.getBoundingClientRect(); // apply the new angle before motion is back on
  ring.classList.remove('no-motion');
}

function turnTo(newPosition) {
  position = newPosition;
  const angle = `${(-position * 360) / items.length}deg`;
  ring.style.transform = `rotate(${angle})`;
  ring.style.setProperty('--s', angle); // keeps the labels upright

  const selected = selectedIndex();
  for (const element of ring.querySelectorAll('.segment')) {
    element.classList.toggle('active', Number(element.dataset.index) === selected);
  }
  ring.append(ring.querySelector('.active')); // draw its thick outline on top
  onSelect(selected);
}

export const turnBy = (steps) => turnTo(position + steps);

function clickSegment(index) {
  const count = items.length;
  let steps = wrap(index - position);
  if (steps > count / 2) steps -= count;
  if (steps) turnBy(steps);
  else onOpen();
}

export function setupWheel(handlers) {
  ({ onSelect, onOpen } = handlers);
  let swipeStart = null;
  let swiped = false;

  byId('wheel-prev').addEventListener('click', () => turnBy(-1));
  byId('wheel-next').addEventListener('click', () => turnBy(1));
  byId('hub-button').addEventListener('click', onOpen);
  byId('wheel').addEventListener('click', (event) => {
    const element = event.target.closest('.segment');
    if (element && !swiped) clickSegment(Number(element.dataset.index));
  });

  byId('wheel-stage').addEventListener('pointerdown', (event) => {
    swipeStart = event.clientX;
    swiped = false;
  });
  addEventListener('pointerup', (event) => {
    if (swipeStart === null) return;
    const distance = event.clientX - swipeStart;
    swipeStart = null;
    if (Math.abs(distance) < SWIPE_DISTANCE) return;
    swiped = true;
    turnBy(distance < 0 ? 1 : -1);
  });
  addEventListener('pointercancel', () => {
    swipeStart = null;
  });
}
