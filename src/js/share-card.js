import { chartPoints, plotLines } from './chart.js';

// 4:5 fills the most space in a feed.
const WIDTH = 1080;
const HEIGHT = 1350;
const LEFT = 160;
const RIGHT = WIDTH - 160;
const PALETTES = {
  light: {
    ink: '#0e0f0e',
    dim: '#5d605a',
    line: '#0e0f0e',
    shade: '#0e0f0e',
    card: '#fff',
    paper: '#f4f5f0',
    bright: '#f3f23a',
    on: '#0e0f0e',
    plot: '#f1f0fc',
    grid: '#fff',
    wrong: '#f3f23a',
    series: ['#2a1ee0', '#ee2430'],
    stats: ['#41b8ab', '#8fa5ef', '#ffcfdd'],
    logo: ['#07170d', '#fff'],
    backdrop: ['#d5ecff', '#5f82ee', '#8fa5ef', '#ffc3d2', '#ff7452', '#f3f23a'],
  },
  dark: {
    ink: '#eceee4',
    dim: '#a3a798',
    line: '#4b4f43',
    shade: '#090a07',
    card: '#1a1c17',
    paper: '#24271f',
    bright: '#d0f25e',
    on: '#12140c',
    plot: '#20231c',
    grid: '#343830',
    wrong: '#ff7452',
    series: ['#d0f25e', '#b4b8aa'],
    stats: ['#353930', '#353930', '#353930'],
    logo: ['#d0f25e', '#12140c'],
    backdrop: ['#12130f', '#23261c', '#3a3f2c', '#6d8534', '#3a3f2c', '#12130f'],
  },
};
const BACKDROP_STOPS = [0, 0.3, 0.48, 0.62, 0.82, 1];
const GRAIN = 34;
const SANS = "'Schibsted Grotesk', sans-serif";

let context;
let colours; // the palette of the theme in use

function text(
  value,
  x,
  y,
  { size, weight = 500, colour = colours.ink, align = 'left', room } = {},
) {
  context.font = `${weight} ${size}px ${SANS}`;
  if (room) {
    const { width } = context.measureText(value);
    if (width > room) context.font = `${weight} ${Math.floor((size * room) / width)}px ${SANS}`;
  }
  context.fillStyle = colour;
  context.textAlign = align;
  context.fillText(value, x, y);
  return context.measureText(value).width;
}

function box(x, y, width, height, radius, fill, { border = 0, shadow = 0 } = {}) {
  const shape = (top) => {
    context.beginPath();
    context.roundRect(x, top, width, height, radius);
  };
  if (shadow) {
    shape(y + shadow);
    context.fillStyle = colours.shade;
    context.fill();
  }
  shape(y);
  context.fillStyle = fill;
  context.fill();
  if (!border) return;
  context.lineWidth = border;
  context.strokeStyle = colours.line;
  context.stroke();
}

function drawBackdrop() {
  const gradient = context.createLinearGradient(0, 0, 0, HEIGHT);
  BACKDROP_STOPS.forEach((stop, index) => gradient.addColorStop(stop, colours.backdrop[index]));
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const pixels = context.getImageData(0, 0, WIDTH, HEIGHT);
  const { data } = pixels;
  for (let index = 0; index < data.length; index += 4) {
    const grain = (Math.random() - 0.5) * GRAIN;
    data[index] += grain;
    data[index + 1] += grain;
    data[index + 2] += grain;
  }
  context.putImageData(pixels, 0, 0);
}

/** Draws one icon that is already on the page. */
function drawIcon(name, x, y, size, colour = colours.ink) {
  const symbol = document.getElementById(`i-${name}`);
  context.save();
  context.translate(x, y);
  context.scale(size / 256, size / 256);
  context.fillStyle = colour;
  for (const path of symbol.querySelectorAll('path')) {
    context.fill(new Path2D(path.getAttribute('d')));
  }
  context.restore();
}

function drawChart({ log, seconds, maths }, top, height) {
  const points = chartPoints(log, seconds, maths);
  const left = LEFT + 18;
  const area = { left, top: top + 18, width: RIGHT - LEFT - 36, height: height - 36 };
  const { series, highest, toX, toY } = plotLines(points, area);

  box(LEFT, top, RIGHT - LEFT, height, 22, colours.plot, { border: 3 });
  context.strokeStyle = colours.grid;
  context.lineWidth = 3;
  for (let row = 0; row <= 4; row++) {
    const y = toY((row * highest) / 4);
    context.stroke(new Path2D(`M${left} ${y}h${area.width}`));
  }
  context.lineJoin = context.lineCap = 'round';
  series.forEach((one, index) => {
    context.fillStyle = `${colours.series[index]}1c`;
    context.fill(new Path2D(one.area));
  });
  series.forEach((one, index) => {
    context.strokeStyle = colours.series[index];
    context.lineWidth = 6;
    context.stroke(new Path2D(one.line));
  });
  if (maths) return;
  for (const { time, first } of points.filter((point) => point.misses)) {
    context.beginPath();
    context.arc(toX(time), toY(first), 9, 0, Math.PI * 2);
    context.fillStyle = colours.wrong;
    context.fill();
    context.strokeStyle = colours.on;
    context.lineWidth = 3;
    context.stroke();
  }
}

/** Names of both lines, on the right above the chart. */
function drawLegend(names, y) {
  let x = RIGHT;
  for (const [index, name] of [...names.entries()].reverse()) {
    x -= text(name, x, y, { size: 28, colour: colours.dim, align: 'right' }) + 40;
    box(x, y - 13, 28, 8, 4, colours.series[index]);
    x -= 28;
  }
}

async function loadImage(address) {
  const image = new Image();
  image.src = address;
  await image.decode();
  return image;
}

export async function drawCard(canvas, result) {
  const { topic, maths, wpm, solved, score, accuracy, seconds, link } = result;
  const [scene] = await Promise.all([
    loadImage(`/assets/keycaps/scene-${topic.art}.webp`).catch(() => null),
    ...[500, 600, 700].map((weight) => document.fonts.load(`${weight} 40px ${SANS}`)),
  ]);
  colours = PALETTES[document.documentElement.dataset.theme] ?? PALETTES.light;
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  context = canvas.getContext('2d');

  drawBackdrop();
  box(108, 112, WIDTH - 216, HEIGHT - 238, 44, colours.card, { border: 4, shadow: 14 });

  // Result, on a dark keyboard with the key of this topic
  const panel = [LEFT - 12, 152, RIGHT - LEFT + 24, 400];
  context.save();
  context.beginPath();
  context.roundRect(...panel, 28);
  context.clip();
  context.fillStyle = '#0b0c0e';
  context.fillRect(...panel);
  if (scene) context.drawImage(scene, ...panel);
  const shade = context.createLinearGradient(panel[0], 0, panel[0] + panel[2] * 0.66, 0);
  shade.addColorStop(0, '#08090bf2');
  shade.addColorStop(0.6, '#08090be0');
  shade.addColorStop(1, '#08090b00');
  context.fillStyle = shade;
  context.fillRect(...panel);
  context.restore();

  const label = `${topic.name} · ${Math.round(seconds)}s`;
  context.font = `500 32px ${SANS}`;
  box(LEFT + 20, 184, context.measureText(label).width + 52, 62, 31, colours.bright);
  text(label, LEFT + 46, 226, { size: 32, colour: colours.on });
  const number = String(maths ? solved : wpm);
  const width = text(number, LEFT + 14, 446, { size: 190, weight: 700, colour: '#fff', room: 330 });
  text(maths ? 'solved' : 'WPM', LEFT + 26 + width, 446, { size: 44, weight: 600, colour: '#fff' });
  text('Can you beat me?', LEFT + 20, 512, { size: 36, colour: '#c9ccd2' });

  // How it went
  text(maths ? 'Answers over the run' : 'Speed over the run', LEFT, 624, {
    size: 32,
    colour: colours.dim,
  });
  drawLegend(maths ? ['Solved', 'Missed'] : ['Speed', 'Average'], 624);
  drawChart(result, 652, 216);

  const stats = [
    [`${accuracy}%`, 'Accuracy', colours.stats[0]],
    [score, 'Score', colours.stats[1]],
    [`${Math.round(seconds)}s`, 'Time', colours.stats[2]],
  ];
  const gap = 20;
  const size = (RIGHT - LEFT - gap * 2) / 3;
  stats.forEach(([value, name, colour], index) => {
    const x = LEFT + index * (size + gap);
    box(x, 894, size, 136, 22, colour, { border: 3 });
    text(value, x + 24, 962, { size: 58, weight: 600, room: size - 48 });
    text(name, x + 24, 1006, { size: 28 });
  });

  // Link
  box(LEFT, 1070, RIGHT - LEFT, 104, 24, colours.paper, { border: 3 });
  drawIcon('link-simple', LEFT + 26, 1100, 44);
  text(link, LEFT + 88, 1133, { size: 34, room: RIGHT - LEFT - 116 });

  // Brand, under the card
  box(WIDTH / 2 - 150, 1262, 56, 56, 14, colours.logo[0]);
  drawIcon('brackets-curly', WIDTH / 2 - 142, 1270, 40, colours.logo[1]);
  text('CurlyKeys', WIDTH / 2 - 80, 1305, { size: 46, weight: 600 });
}
