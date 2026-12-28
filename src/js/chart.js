import { byId } from './util.js';

const PAD = { top: 10, right: 14, bottom: 26, left: 50 };
const MAX_HEIGHT = 230;
const SCREEN_EDGE = 44; // space above and below the result together
const CHARS_PER_WORD = 5;
const PART_SECONDS = 1.5;
const MAX_PARTS = 15; // gives whole seconds for runs of 30, 60 and 120
const GRID_ROWS = 4;
const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
const LABEL_WIDTH = 34; // room one label under the chart needs
const TIP_GAP = 12;
const DRAW_MS = 1500; // same as the animation in chart.css

export const SERIES_COLOURS = ['#2a1ee0', '#ee2430'];

/**
 * Splits a run into equal parts. `log` has one { at, hit } per key or answer, with `at` in seconds.
 * For typing, `first` is the speed in that part and `second` the average up to there.
 * For maths, they are the answers solved and missed so far. The run starts at zero.
 */
export function chartPoints(log, seconds, maths = false) {
  const count = Math.min(Math.max(Math.round(seconds / PART_SECONDS), 3), MAX_PARTS);
  const length = seconds / count;
  const parts = Array.from({ length: count }, () => ({ hits: 0, misses: 0 }));
  for (const { at, hit } of log) {
    const part = parts[Math.min(Math.floor(at / length), count - 1)];
    if (hit) part.hits++;
    else part.misses++;
  }
  const speed = (hits, time) => Math.round((hits / CHARS_PER_WORD / time) * 60);
  let solved = 0;
  let missed = 0;
  const points = parts.map(({ hits, misses }, index) => {
    solved += hits;
    missed += misses;
    const time = (index + 1) * length;
    const [first, second] = maths ? [solved, missed] : [speed(hits, length), speed(solved, time)];
    return { time, misses, first, second };
  });
  return [{ time: 0, misses: 0, first: 0, second: 0 }, ...points];
}

/** The highest value on the axis, in four equal steps. */
export function axisTop(highest) {
  const step = STEPS.find((size) => size * GRID_ROWS >= highest) ?? Math.ceil(highest / GRID_ROWS);
  return step * GRID_ROWS;
}

/** Turns points into positions inside a box, with a line and a filled area for both values. */
export function plotLines(points, { left, top, width, height }) {
  const round = (value) => Math.round(value * 10) / 10;
  const highest = axisTop(Math.max(...points.flatMap(({ first, second }) => [first, second])));
  const bottom = top + height;
  const toX = (time) => round(left + (time / points.at(-1).time) * width);
  const toY = (value) => round(bottom - (value / highest) * height);
  const series = ['first', 'second'].map((field) => {
    const line = `M${points.map((point) => `${toX(point.time)} ${toY(point[field])}`).join('L')}`;
    return { line, area: `${line}V${bottom}H${left}Z` };
  });
  return { series, highest, toX, toY };
}

const format = (seconds) => String(Math.round(seconds * 10) / 10);

function renderHead(points, { seconds, maths, wpm }) {
  const wrong = points.reduce((sum, point) => sum + point.misses, 0);
  const metrics = maths
    ? [
        ['line', 'Solved', points.at(-1).first, ''],
        ['line second', 'Missed', wrong, ''],
      ]
    : [
        ['line', 'Speed', Math.max(...points.map((point) => point.first)), 'fastest'],
        ['line second', 'Average', wpm, 'WPM'],
        ['dot', 'Wrong keys', wrong, ''],
      ];
  byId('chart-title').textContent = maths ? 'Your answers' : 'Your speed';
  byId('chart-length').textContent = `${Math.round(seconds)} seconds`;
  byId('chart-metrics').innerHTML = metrics
    .map(
      ([mark, name, value, unit]) =>
        `<div><span class="${mark}">${name}</span><b>${value}</b><small>${unit}</small></div>`,
    )
    .join('');
}

/**
 * Keeps the chart low, so that everything down to the line under it fits on the screen.
 * Some of the space that is left goes above the result and between its rows.
 */
function fitToScreen(plot) {
  const view = byId('game-window');
  view.style.setProperty('--spare', '0px');
  const { bottom } = byId('result-foot').getBoundingClientRect();
  const around = bottom - view.getBoundingClientRect().top - plot.offsetHeight + SCREEN_EDGE;
  const room = innerHeight - (byId('site-header')?.offsetHeight ?? 0);
  const height = Math.min(Math.max(Math.floor(room - around), 160), MAX_HEIGHT);
  view.style.setProperty('--spare', `${Math.max(0, room - around - height)}px`);
  return height;
}

export function renderChart(result) {
  const { log, seconds, maths, wpm } = result;
  const points = chartPoints(log, seconds, maths);
  renderHead(points, result);

  const plot = byId('chart-plot');
  const width = Math.max(plot.clientWidth, 240); // drawn at its real size, so text stays readable
  const height = fitToScreen(plot);
  const right = width - PAD.right;
  const bottom = height - PAD.bottom;
  const box = {
    left: PAD.left,
    top: PAD.top,
    width: right - PAD.left,
    height: bottom - PAD.top,
  };
  const { series, highest, toX, toY } = plotLines(points, box);

  const rows = Array.from({ length: GRID_ROWS + 1 }, (_, row) => (row * highest) / GRID_ROWS)
    .map((value) => {
      const y = toY(value);
      return `<path class="tick" d="M${PAD.left - 14} ${y}h8"/><path d="M${PAD.left} ${y}H${right}"/><text x="${PAD.left - 20}" y="${y + 4}" text-anchor="end">${value}</text>`;
    })
    .join('');
  const every = Math.ceil((points.length * LABEL_WIDTH) / box.width);
  const times = points
    .map(({ time }, index) => {
      const hidden = (points.length - 1 - index) % every ? ' class="extra"' : '';
      return `<text${hidden} data-index="${index}" x="${toX(time)}" y="${height - 6}" text-anchor="middle">${format(time)}</text>`;
    })
    .join('');
  const wrong = maths
    ? ''
    : points
        .filter((point) => point.misses)
        .map(
          ({ time, first }) =>
            `<circle class="chart-wrong" style="--delay:${Math.round((time / seconds) * DRAW_MS)}ms" cx="${toX(time)}" cy="${toY(first)}" r="5"/>`,
        )
        .join('');
  const label = maths
    ? `Answers over the run: ${points.at(-1).first} solved, ${points.at(-1).second} missed`
    : `Speed over the run, ${wpm} WPM on average`;

  plot.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">
      <g class="chart-grid">${rows}</g>
      <g class="chart-times">${times}</g>
      ${series.map(({ area }, index) => `<path class="chart-area" fill="${SERIES_COLOURS[index]}" d="${area}"/>`).join('')}
      ${series.map(({ line }, index) => `<path class="chart-line" pathLength="1" stroke="${SERIES_COLOURS[index]}" d="${line}"/>`).join('')}
      ${wrong}
      <g id="chart-cursor" visibility="hidden">
        <path d="M0 0V${bottom}"/>
        <circle r="5" fill="${SERIES_COLOURS[0]}"/><circle r="5" fill="${SERIES_COLOURS[1]}"/>
      </g>
    </svg>
    <output id="chart-tip" hidden></output>`;

  const cursor = byId('chart-cursor');
  const tip = byId('chart-tip');
  const names = maths ? ['Solved', 'Missed'] : ['Speed', 'Average'];

  function show(index) {
    const { time, first, second, misses } = points[index];
    const x = toX(time);
    cursor.setAttribute('visibility', 'visible');
    cursor.setAttribute('transform', `translate(${x} 0)`);
    const [one, two] = cursor.querySelectorAll('circle');
    one.setAttribute('cy', toY(first));
    two.setAttribute('cy', toY(second));
    for (const text of plot.querySelectorAll('.chart-times text')) {
      text.classList.toggle('active', Number(text.dataset.index) === index);
    }
    const note = misses && !maths ? `, ${misses} wrong` : '';
    tip.innerHTML = `<small>${format(time)} seconds${note}</small><span><b>${first}</b>${names[0]}</span><span><b>${second}</b>${names[1]}</span>`;
    tip.hidden = false;
    // Beside the line, on the side with more room.
    const onLeft = x > width / 2;
    const edge = (x / width) * plot.clientWidth;
    tip.style.left = `${onLeft ? edge - tip.offsetWidth - TIP_GAP : edge + TIP_GAP}px`;
  }

  // Once the lines are drawn, point at the best moment.
  const best = points.reduce(
    (top, { first }, index) => (first > points[top].first ? index : top),
    0,
  );
  const drawn = plot.firstElementChild;
  setTimeout(() => {
    if (tip.hidden && drawn.isConnected && plot.clientWidth) show(best || points.length - 1);
  }, DRAW_MS + 150);

  plot.onpointermove = plot.onpointerdown = ({ clientX }) => {
    const { left, width: shown } = plot.getBoundingClientRect();
    const x = ((clientX - left) / shown) * width;
    const share = (x - box.left) / box.width;
    const last = points.length - 1;
    show(Math.min(Math.max(Math.round(share * last), 0), last));
  };
}
