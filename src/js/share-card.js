import { chartPoints, curve } from './chart.js';

// 4:5 fills the most space in a feed.
const WIDTH = 1080;
const HEIGHT = 1350;
const LEFT = 160;
const RIGHT = WIDTH - 160;
const INK = '#0e0f0e';
const DIM = '#5d605a';
const PAPER = '#f4f5f0';
const PERI = '#8fa5ef';
const YELLOW = '#f3f23a';
const CORAL = '#ff7452';
const BLUE = '#2f5be0';
const BACKDROP = [
  [0, '#d5ecff'],
  [0.3, '#5f82ee'],
  [0.48, PERI],
  [0.62, '#ffc3d2'],
  [0.82, CORAL],
  [1, YELLOW],
];
const GRAIN = 34;
const SANS = "'Schibsted Grotesk', sans-serif";

let context;

function text(value, x, y, { size, weight = 500, colour = INK, align = 'left', room } = {}) {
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
    context.fillStyle = INK;
    context.fill();
  }
  shape(y);
  context.fillStyle = fill;
  context.fill();
  if (!border) return;
  context.lineWidth = border;
  context.strokeStyle = INK;
  context.stroke();
}

function drawBackdrop() {
  const gradient = context.createLinearGradient(0, 0, 0, HEIGHT);
  for (const [stop, colour] of BACKDROP) gradient.addColorStop(stop, colour);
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
function drawIcon(name, x, y, size, colour = INK) {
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
  const highest = Math.max(...points.map((point) => point.value), 1);
  const bottom = top + height;
  const toX = (time) => LEFT + (time / seconds) * (RIGHT - LEFT);
  const toY = (value) => bottom - (value / highest) * height;
  const spots = points.map(({ time, value }) => [toX(time), toY(value)]);
  const line = curve([[LEFT, maths ? bottom : spots[0][1]], ...spots]);

  context.fillStyle = `${PERI}66`;
  context.fill(new Path2D(`${line}L${RIGHT} ${bottom}L${LEFT} ${bottom}Z`));
  context.strokeStyle = INK;
  context.lineWidth = 3;
  context.stroke(new Path2D(`M${LEFT} ${bottom}L${RIGHT} ${bottom}`));
  context.strokeStyle = BLUE;
  context.lineWidth = 7;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke(new Path2D(line));
  points.forEach(({ misses }, index) => {
    if (!misses) return;
    context.beginPath();
    context.arc(...spots[index], 10, 0, Math.PI * 2);
    context.fillStyle = CORAL;
    context.fill();
    context.strokeStyle = INK;
    context.lineWidth = 3;
    context.stroke();
  });
}

async function loadImage(address) {
  const image = new Image();
  image.src = address;
  await image.decode();
  return image;
}

export async function drawCard(canvas, result) {
  const { topic, maths, wpm, solved, score, accuracy, seconds, link } = result;
  const [art] = await Promise.all([
    loadImage(`/assets/icons-3d/${topic.art}.webp`).catch(() => null),
    ...[500, 600, 700].map((weight) => document.fonts.load(`${weight} 40px ${SANS}`)),
  ]);
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  context = canvas.getContext('2d');

  drawBackdrop();
  box(108, 112, WIDTH - 216, HEIGHT - 238, 44, '#fff', { border: 4, shadow: 14 });

  // Result
  box(LEFT - 12, 152, RIGHT - LEFT + 24, 400, 28, PAPER, { border: 3 });
  context.save();
  context.beginPath();
  context.roundRect(LEFT - 10, 154, RIGHT - LEFT + 20, 396, 26);
  context.clip();
  context.fillStyle = YELLOW;
  context.beginPath();
  context.arc(RIGHT - 60, 352, 196, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = INK;
  context.lineWidth = 3;
  context.stroke();
  if (art) context.drawImage(art, RIGHT - 236, 212, 280, 280);
  context.restore();

  const label = `${topic.name} · ${Math.round(seconds)}s`;
  context.font = `500 32px ${SANS}`;
  box(LEFT + 20, 184, context.measureText(label).width + 52, 62, 31, '#fff', { border: 3 });
  text(label, LEFT + 46, 226, { size: 32 });
  const number = String(maths ? solved : wpm);
  const width = text(number, LEFT + 14, 446, { size: 190, weight: 700, room: 330 });
  text(maths ? 'solved' : 'WPM', LEFT + 26 + width, 446, { size: 44, weight: 600 });
  text('Can you beat me?', LEFT + 20, 512, { size: 36, colour: DIM });

  // How it went
  text(maths ? 'Answers over the run' : 'Speed over the run', LEFT, 624, { size: 32, colour: DIM });
  drawChart(result, 662, 190);

  const stats = [
    [`${accuracy}%`, 'Accuracy', '#41b8ab'],
    [score, 'Score', PERI],
    [`${Math.round(seconds)}s`, 'Time', '#ffcfdd'],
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
  box(LEFT, 1070, RIGHT - LEFT, 104, 24, PAPER, { border: 3 });
  drawIcon('link-simple', LEFT + 26, 1100, 44);
  text(link, LEFT + 88, 1133, { size: 34, room: RIGHT - LEFT - 116 });

  // Brand, under the card
  box(WIDTH / 2 - 150, 1262, 56, 56, 14, '#07170d');
  drawIcon('brackets-curly', WIDTH / 2 - 142, 1270, 40, '#fff');
  text('CurlyKeys', WIDTH / 2 - 80, 1305, { size: 46, weight: 600 });
}
