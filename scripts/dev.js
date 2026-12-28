import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, statSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
};

const build = () =>
  spawnSync(process.execPath, [join(ROOT, 'scripts/build.js')], { stdio: 'inherit' });

let pending;
for (const folder of ['src', 'content', 'public']) {
  watch(join(ROOT, folder), { recursive: true }, () => {
    clearTimeout(pending);
    pending = setTimeout(build, 100);
  });
}

function findFile(url) {
  const path = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  let file = join(DIST, normalize(path));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  return file.startsWith(DIST) && existsSync(file) ? file : null;
}

build();
createServer((request, response) => {
  const file = findFile(request.url);
  response.writeHead(file ? 200 : 404, {
    'Content-Type': TYPES[extname(file ?? '.html')] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  createReadStream(file ?? join(DIST, '404.html')).pipe(response);
}).listen(PORT, () => console.log(`Open http://localhost:${PORT}`));
