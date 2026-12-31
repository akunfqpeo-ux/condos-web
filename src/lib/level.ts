/**
 * Level + status shown on the account page.
 *
 * Everyone starts at the same place: level 1 of 50 with the "Noob" status and
 * an XP bar sitting at 1/50. There is no server-side XP store in this project,
 * so the value is a fixed starting point rather than something invented from
 * unrelated data (the old version derived it from account age, which is not XP
 * and made the number jump around on its own).
 *
 * `titleForLevel` keeps the full 50-level ladder so a real XP source can be
 * plugged in later without touching the UI.
 */

export const START_LEVEL = 1;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 50;

/** Shown under the XP bar until the player earns more glory. */
export const START_MESSAGE = 'You need more glory.';

function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return MIN_LEVEL;
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.trunc(level)));
}

/** Status label per level band. Level 1 is "Noob", level 50 is the top rank. */
const TITLES: readonly { upTo: number; title: string }[] = [
  { upTo: 4, title: 'Noob' },
  { upTo: 9, title: 'Rookie' },
  { upTo: 19, title: 'Regular' },
  { upTo: 29, title: 'Veteran' },
  { upTo: 39, title: 'Pro' },
  { upTo: 49, title: 'Legend' },
  { upTo: MAX_LEVEL, title: 'Condo Master' },
];

export function titleForLevel(level: number): string {
  const n = clampLevel(level);
  const row = TITLES.find((entry) => n <= entry.upTo) ?? TITLES[TITLES.length - 1];
  return row ? row.title : 'Noob';
}

export interface LevelInfo {
  level: number;
  maxLevel: number;
  title: string;
  /** 0..1 fill for the XP bar: level / maxLevel, so 1/50 (2%) by default. */
  progress: number;
  /** XP shown next to the bar. */
  xp: number;
  maxXp: number;
  /** One line of encouragement under the bar. */
  message: string;
}

/**
 * The default account state: level 1 of 50, status "Noob", XP bar at 1/50 and
 * the "You need more glory." hint.
 */
export function levelInfo(): LevelInfo {
  const level = clampLevel(START_LEVEL);
  return {
    level,
    maxLevel: MAX_LEVEL,
    title: titleForLevel(level),
    progress: level / MAX_LEVEL,
    xp: level,
    maxXp: MAX_LEVEL,
    message: START_MESSAGE,
  };
}
