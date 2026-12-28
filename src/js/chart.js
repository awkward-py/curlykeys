import { byId } from './util.js';

const HEIGHT = 300;
const PAD = { top: 34, right: 8, bottom: 30, left: 40 };
const CHARS_PER_WORD = 5;
const PART_SECONDS = 2;
const MAX_PARTS = 14;
const MAX_ROWS = 9;
const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
const LEVELS = ['#8fa5ef', '#41b8ab', '#f3f23a']; // low, middle and top of the chart

/**
 * Splits a run into equal parts. `log` has one { at, hit } per key or answer, with `at` in seconds.
 * For typing, `value` is the speed in that part. For maths, it is the number of answers solved so far.
 */
export function chartParts(log, seconds, maths = false) {
  const count = Math.min(Math.max(Math.round(seconds / PART_SECONDS), 3), MAX_PARTS);
  const length = seconds / count;
  const parts = Array.from({ length: count }, () => ({ hits: 0, misses: 0 }));
  for (const { at, hit } of log) {
    const part = parts[Math.min(Math.floor(at / length), count - 1)];
    if (hit) part.hits++;
    else part.misses++;
  }
  let total = 0;
  return parts.map(({ hits, misses }, index) => {
    total += hits;
    return {
      from: index * length,
      to: (index + 1) * length,
      misses,
      value: maths ? total : Math.round((hits / CHARS_PER_WORD / length) * 60),
    };
  });
}

/** How much one key in a stack stands for, and how many keys fit on top of each other. */
export function keyScale(highest, maxRows = MAX_ROWS) {
  const step = STEPS.find((size) => size * maxRows >= highest) ?? Math.ceil(highest / maxRows);
  return { step, rows: Math.max(3, Math.ceil(highest / step)) };
}

/**
 * Places the keys of every stack inside a box. The top key of a stack is cut to the exact value,
 * so it looks pressed halfway.
 */
export function keyStacks(parts, { left, top, width, height, maxRows }) {
  const { step, rows } = keyScale(Math.max(...parts.map((part) => part.value)), maxRows);
  const column = width / parts.length;
  const gap = Math.min(10, column * 0.18);
  const rowHeight = height / rows;
  const bottom = top + height;
  const stacks = parts.map((part, index) => {
    const keys = [];
    for (let row = 0; row * step < part.value; row++) {
      const share = Math.min(1, part.value / step - row);
      const tall = Math.max(rowHeight * share - 6, 4);
      keys.push({
        row,
        y: bottom - row * rowHeight - tall - 4,
        height: tall,
        colour: LEVELS[Math.min(Math.floor((row / rows) * LEVELS.length), LEVELS.length - 1)],
      });
    }
    return { ...part, x: left + index * column + gap / 2, width: column - gap, keys };
  });
  return { stacks, step, rows, toY: (value) => bottom - (value / (step * rows)) * height };
}

const round = (value) => Math.round(value * 10) / 10;
const format = (seconds) => `${round(seconds)}s`;

function drawStack({ x, width, keys, misses }, column, bottom) {
  const key = (y, height, colour, delay, style = '') => `
    <g class="chart-key ${style}" style="--delay:${round(delay * 100) / 100}s">
      <rect x="${round(x)}" y="${round(y + 3)}" width="${round(width)}" height="${round(height)}" rx="6" fill="#0e0f0e"/>
      <rect class="face" x="${round(x)}" y="${round(y)}" width="${round(width)}" height="${round(height)}" rx="6" fill="${colour}"/>
    </g>`;
  const start = column * 0.06;
  const stack = keys.map(({ row, y, height, colour }) =>
    key(y, height, colour, start + row * 0.05),
  );
  if (misses) {
    const y = (keys.at(-1)?.y ?? bottom) - 25;
    stack.push(
      `${key(y, 17, '#ff7452', start + keys.length * 0.05 + 0.25, 'wrong')}<text class="chart-count" style="--delay:${round(start + keys.length * 0.05 + 0.4)}s" x="${round(x + width / 2)}" y="${round(y + 13)}">${misses}</text>`,
    );
  }
  return stack.join('');
}

export function renderChart({ log, seconds, maths, wpm }) {
  const plot = byId('chart-plot');
  const width = Math.max(plot.clientWidth, 240); // drawn at its real size, so text stays readable
  const area = {
    left: PAD.left,
    top: PAD.top,
    width: width - PAD.left - PAD.right,
    height: HEIGHT - PAD.top - PAD.bottom,
  };
  const bottom = HEIGHT - PAD.bottom;
  const parts = chartParts(log, seconds, maths);
  const { stacks, step, rows, toY } = keyStacks(parts, area);

  const values = [0, Math.round(rows / 2), rows]
    .map(
      (row) =>
        `<text x="${PAD.left - 10}" y="${toY(row * step) + 4}" text-anchor="end">${row * step}</text>`,
    )
    .join('');
  const times = [0, 0.5, 1]
    .map((share, index) => {
      const anchor = ['start', 'middle', 'end'][index];
      return `<text x="${area.left + share * area.width}" y="${HEIGHT - 6}" text-anchor="${anchor}">${format(share * seconds)}</text>`;
    })
    .join('');
  const columns = stacks
    .map(
      (stack, index) =>
        `<g class="chart-stack" data-index="${index}"><rect x="${round(stack.x)}" y="0" width="${round(stack.width)}" height="${bottom}" fill="transparent"/>${drawStack(stack, index, bottom)}</g>`,
    )
    .join('');
  const average = round(toY(wpm));
  const averageLine = maths
    ? ''
    : `<g class="chart-average"><path d="M${area.left} ${average}H${width - PAD.right}"/><rect x="${width - PAD.right - 66}" y="${average - 12}" width="66" height="24" rx="12"/><text x="${width - PAD.right - 33}" y="${average + 5}">Avg ${wpm}</text></g>`;

  const label = maths
    ? `Answers solved over the run, ${parts.at(-1).value} in total`
    : `Speed over the run, ${wpm} WPM on average`;
  plot.innerHTML = `
    <svg viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${label}">
      <g class="chart-axis">${values}${times}<path d="M${area.left} ${bottom}H${width - PAD.right}"/></g>
      ${columns}${averageLine}
    </svg>
    <output id="chart-tip" hidden></output>`;
  byId('chart-title').textContent = maths ? 'Answers, key by key' : 'Your speed, key by key';
  byId('chart-legend').textContent = maths ? 'Missed' : 'Wrong keys';

  const tip = byId('chart-tip');
  plot.onpointerover = plot.onpointerdown = ({ target }) => {
    const column = target.closest?.('.chart-stack');
    tip.hidden = !column;
    if (!column) return;
    const { from, to, value, misses, x, width: wide } = stacks[column.dataset.index];
    const result = maths ? `${value} solved` : `${value} WPM`;
    tip.textContent = `${format(from)} to ${format(to)}: ${result}${misses ? `, ${misses} wrong` : ''}`;
    const half = tip.offsetWidth / 2;
    const middle = ((x + wide / 2) / width) * plot.clientWidth;
    tip.style.left = `${Math.min(Math.max(middle, half), plot.clientWidth - half)}px`;
  };
  plot.onpointerleave = () => {
    tip.hidden = true;
  };
}
