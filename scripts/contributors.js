import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { escapeHtml } from '../src/js/util.js';

const ROWS = 3;
const SMALLEST_LIST = 15; // enough pills to fill three rows on a wide screen
const COLOURS = ['#8fa5ef', '#41b8ab', '#ff7452', '#ffcfdd', '#c8f25a', '#d5ecff', '#e6defc'];

const get = (url) => fetch(url, { signal: AbortSignal.timeout(8000) });

async function saveAvatar(url, login, folder) {
  try {
    const response = await get(`${url}&s=96`);
    if (!response.ok) return null;
    const extension = response.headers.get('content-type')?.includes('png') ? 'png' : 'jpg';
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${login}.${extension}`), Buffer.from(await response.arrayBuffer()));
    return `/assets/avatars/${login}.${extension}`;
  } catch {
    return null;
  }
}

/** Contributors from GitHub, or the names in content/contributors.json when GitHub cannot answer. */
export async function loadPeople(repo, fallback, dist) {
  try {
    const response = await get(`https://api.github.com/repos/${repo}/contributors?per_page=100`);
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const users = (await response.json()).filter((user) => user.type === 'User');
    if (!users.length) throw new Error('GitHub has no contributors yet');
    return await Promise.all(
      users.map(async ({ login, avatar_url }) => ({
        login,
        avatar: await saveAvatar(avatar_url, login, join(dist, 'assets/avatars')),
      })),
    );
  } catch (error) {
    console.log(`Using saved contributors: ${error.message}`);
    return fallback.map((login) => ({ login, avatar: null }));
  }
}

/** Deals people into rows, then tops the rows up with languages that still need someone. */
export function dealRows(people, wanted) {
  const open = wanted.slice(0, Math.max(3, SMALLEST_LIST - people.length));
  const rows = Array.from({ length: ROWS }, () => []);
  [
    ...people.map((person) => ({ type: 'person', ...person })),
    ...open.map((language) => ({ type: 'wanted', language })),
  ].forEach((item, index) => rows[index % ROWS].push(item));
  // A join button in a different place in each row.
  rows.forEach((row, index) => row.splice(1 + index, 0, { type: 'join' }));
  return rows;
}

function pill(item, index, repoUrl) {
  const guide = `${repoUrl}/blob/main/CONTRIBUTING.md`;
  if (item.type === 'join') return `<li><a class="join-button" href="${guide}">Join us</a></li>`;
  if (item.type === 'wanted') {
    const name = escapeHtml(item.language);
    return `<li><a class="person open-spot" href="${guide}#add-a-language"><i>+</i>Add ${name}</a></li>`;
  }
  const login = escapeHtml(item.login);
  const picture = item.avatar
    ? `<img src="${item.avatar}" alt="" width="40" height="40" loading="lazy">`
    : `<i style="background:${COLOURS[index % COLOURS.length]}">${login[0].toUpperCase()}</i>`;
  return `<li><a class="person" href="https://github.com/${login}">${picture}${login}</a></li>`;
}

export function renderRows(rows, repoUrl) {
  return rows
    .map((row) => {
      const pills = row.map((item, index) => pill(item, index, repoUrl)).join('');
      // Hidden copies fill wide screens and make the loop seamless.
      const copies = `<ul aria-hidden="true" inert>${pills}</ul>`.repeat(3);
      return `<div class="people-row"><ul>${pills}</ul>${copies}</div>`;
    })
    .join('\n');
}
