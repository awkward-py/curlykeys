export const byId = (id) => document.getElementById(id);

export const randomInt = (max) => Math.floor(Math.random() * max);

export const pick = (list) => list[randomInt(list.length)];

export const repeat = (times, create) => Array.from({ length: times }, create);

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

export function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

export function timeAgo(timestamp) {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / 1440)} d ago`;
}

export const plural = (count, word) => (count === 1 ? word : `${word}s`);
