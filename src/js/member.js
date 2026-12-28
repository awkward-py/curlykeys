import { keepsProgress } from './store.js';

/** Shows .member-only parts to people whose progress is kept, and .guest-only parts to the rest. */
export function showMember() {
  document.body.classList.toggle('member', keepsProgress());
}
