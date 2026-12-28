const FIRST_LEVEL = 100; // XP from level 1 to 2
const EXTRA_PER_LEVEL = 40;
const XP_PER_SECOND = 2;
const LONGEST_PAUSE = { typing: 3, maths: 20 }; // seconds one key or answer can count for
const PERFECT_BONUS = 0.25;
const STREAK_BONUS = 0.05; // for each day in a row
const MOST_STREAK_BONUS = 0.5;

/** The level for an amount of XP, how far into it that is and what the next one needs. */
export function levelFor(xp) {
  let level = 1;
  let into = xp;
  let need = FIRST_LEVEL;
  while (into >= need) {
    into -= need;
    level++;
    need += EXTRA_PER_LEVEL;
  }
  return { level, into, need };
}

/**
 * XP for one run. Time spent typing counts most, so long runs are worth more than short ones.
 * Below 50% accuracy a run earns nothing.
 */
export function xpFor({ seconds, tries, misses, maths, streak }) {
  if (!tries) return 0;
  const active = Math.min(seconds, tries * LONGEST_PAUSE[maths ? 'maths' : 'typing']);
  const accuracy = Math.max(0, (1 - misses / tries - 0.5) * 2);
  const bonus =
    1 + (misses ? 0 : PERFECT_BONUS) + Math.min(streak * STREAK_BONUS, MOST_STREAK_BONUS);
  return Math.round(active * XP_PER_SECOND * accuracy * bonus);
}
