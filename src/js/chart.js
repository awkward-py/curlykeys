import { byId } from './util.js';

const HEIGHT = 240;
const PAD = { top: 16, right: 16, bottom: 28, left: 40 };
const CHARS_PER_WORD = 5;
const BUCKET_SECONDS = 2;
const MAX_BUCKETS = 30;

/**
 * Splits a run into equal parts. `log` has one { at, hit } per key or answer, with `at` in seconds.
 * For typing, `value` is the speed in that part and `average` the speed from the start up to there.
 * For maths, `value` is the number of answers solved so far.
 */
export function chartPoints(log, seconds, maths = false) {
  const count = Math.min(Math.max(Math.round(seconds / BUCKET_SECONDS), 3), MAX_BUCKETS);
  const width = seconds / count;
  const buckets = Array.from({ length: count }, () => ({ hits: 0, misses: 0 }));
  for (const { at, hit } of log) {
    const bucket = buckets[Math.min(Math.floor(at / width), count - 1)];
    if (hit) bucket.hits++;
    else bucket.misses++;
  }
  const speed = (hits, time) => Math.round((hits / CHARS_PER_WORD / time) * 60);
  let total = 0;
  return buckets.map(({ hits, misses }, index) => {
    total += hits;
    const time = (index + 1) * width;
    return {
      time,
      misses,
      value: maths ? total : speed(hits, width),
      average: maths ? null : speed(total, time),
    };
  });
}

/** A rounded number at or above the highest value, that splits into equal grid steps. */
export function axisTop(highest) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((size) => size * 4 >= highest) ?? 1000;
  return { step, top: step * Math.max(2, Math.ceil(highest / step)) };
}

/** A smooth line that never swings past the points it joins. */
export function curve(points) {
  return points.reduce((path, [x, y], index) => {
    if (!index) return `M${x} ${y}`;
    const [lastX, lastY] = points[index - 1];
    const middle = (lastX + x) / 2;
    return `${path}C${middle} ${lastY} ${middle} ${y} ${x} ${y}`;
  }, '');
}

const format = (seconds) => `${Math.round(seconds * 10) / 10}s`;

export function renderChart({ log, seconds, maths }) {
  const points = chartPoints(log, seconds, maths);
  const { step, top } = axisTop(Math.max(...points.map((point) => point.value)));
  const plot = byId('chart-plot');
  const width = Math.max(plot.clientWidth, 240); // drawn at its real size, so text stays readable
  const bottom = HEIGHT - PAD.bottom;
  const round = (value) => Math.round(value * 10) / 10;
  const toX = (time) => round(PAD.left + (time / seconds) * (width - PAD.left - PAD.right));
  const toY = (value) => round(bottom - (value / top) * (bottom - PAD.top));
  // The line starts at the left edge: at zero for maths, at the first speed for typing.
  const line = (field) =>
    curve([
      [toX(0), toY(maths ? 0 : points[0][field])],
      ...points.map((point) => [toX(point.time), toY(point[field])]),
    ]);

  const rows = Array.from({ length: top / step + 1 }, (_, index) => index * step);
  const grid = rows
    .map(
      (value) =>
        `<line x1="${PAD.left}" x2="${width - PAD.right}" y1="${toY(value)}" y2="${toY(value)}"/><text x="${PAD.left - 10}" y="${toY(value) + 5}" text-anchor="end">${value}</text>`,
    )
    .join('');
  const times = [0, 0.25, 0.5, 0.75, 1]
    .map((part) => {
      const anchor = part === 1 ? 'end' : 'middle';
      return `<text x="${toX(part * seconds)}" y="${HEIGHT - 6}" text-anchor="${anchor}">${format(part * seconds)}</text>`;
    })
    .join('');
  const misses = points
    .filter((point) => point.misses)
    .map(
      ({ time, value }) =>
        `<circle class="chart-miss" style="--delay:${round((time / seconds) * 1.4)}s" cx="${toX(time)}" cy="${toY(value)}" r="6"/>`,
    )
    .join('');

  const main = line('value');
  const last = points.at(-1);
  const label = maths
    ? `Answers solved over the run, ${last.value} in total`
    : `Speed over the run, ${last.average} WPM on average`;
  plot.innerHTML = `
    <svg viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${label}">
      <g class="chart-grid">${grid}${times}</g>
      <g class="chart-reveal">
        <path class="chart-area" d="${main}L${toX(seconds)} ${bottom}L${toX(0)} ${bottom}Z"/>
        ${maths ? '' : `<path class="chart-average" d="${line('average')}"/>`}
        <path class="chart-line" d="${main}"/>
      </g>
      ${misses}
      <g id="chart-cursor" visibility="hidden">
        <line y1="${PAD.top}" y2="${bottom}"/><circle r="6"/>
      </g>
    </svg>
    <output id="chart-tip" hidden></output>`;
  byId('chart-legend').innerHTML = maths
    ? '<span class="line">Solved</span><span class="miss">Missed</span>'
    : '<span class="line">Speed (WPM)</span><span class="average">Average</span><span class="miss">Wrong keys</span>';

  const cursor = byId('chart-cursor');
  const tip = byId('chart-tip');
  plot.onpointermove = ({ clientX }) => {
    const box = plot.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * width;
    const near = points.reduce((best, point) =>
      Math.abs(toX(point.time) - x) < Math.abs(toX(best.time) - x) ? point : best,
    );
    cursor.setAttribute('visibility', 'visible');
    cursor.setAttribute('transform', `translate(${toX(near.time)} 0)`);
    cursor.querySelector('circle').setAttribute('cy', toY(near.value));
    const value = maths ? `${near.value} solved` : `${near.value} WPM, average ${near.average}`;
    tip.textContent = `${format(near.time)}: ${value}${near.misses ? `, ${near.misses} wrong` : ''}`;
    tip.hidden = false;
    const half = tip.offsetWidth / 2;
    const left = (toX(near.time) / width) * box.width;
    tip.style.left = `${Math.min(Math.max(left, half), box.width - half)}px`;
  };
  plot.onpointerleave = () => {
    cursor.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  };
}
