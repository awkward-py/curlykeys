import { ROWS, charsOnKey } from './keyboard.js';
import { combine, hitRate } from './store.js';
import { escapeHtml } from './util.js';

function strength(rate) {
  if (rate === null) return '';
  if (rate >= 0.95) return 'key-strong';
  return rate >= 0.85 ? 'key-shaky' : 'key-weak';
}

export function renderKeymap(element) {
  element.innerHTML = ROWS.map((row) => {
    const keys = [...row].map((key) => {
      const rate = hitRate(combine(charsOnKey(key)));
      return `<span class="${strength(rate)}">${escapeHtml(key)}</span>`;
    });
    return `<div>${keys.join('')}</div>`;
  }).join('');
}
