import { dayDiff } from './date';

export interface StreakState {
  current: number;
  longest: number;
  lastActiveDate?: string;
  activeDates: string[];
}

export const EMPTY_STREAK: StreakState = { current: 0, longest: 0, activeDates: [] };
const MAX_ACTIVE_DATES = 30;

/** Records activity on `today` (YYYY-MM-DD local). Pure. */
export function recordActivity(s: StreakState, today: string): StreakState {
  let current: number;
  if (!s.lastActiveDate) current = 1;
  else {
    const diff = dayDiff(s.lastActiveDate, today);
    if (diff === 0) current = Math.max(1, s.current);
    else if (diff === 1) current = s.current + 1;
    else if (diff > 1) current = 1;
    else return s; // clock moved backwards: no change, no penalty
  }
  const activeDates = s.activeDates.includes(today)
    ? s.activeDates
    : [...s.activeDates, today].sort().slice(-MAX_ACTIVE_DATES);
  return { current, longest: Math.max(s.longest, current), lastActiveDate: today, activeDates };
}

/** Streak to display: stays alive through "yesterday", otherwise 0. Does not mutate stored data. */
export function displayStreak(s: StreakState, today: string): number {
  if (!s.lastActiveDate) return 0;
  const diff = dayDiff(s.lastActiveDate, today);
  return diff === 0 || diff === 1 ? s.current : 0;
}

/** Recomputes the current streak ending at the latest date in a sorted date list. */
export function streakFromDates(dates: string[]): number {
  const sorted = [...new Set(dates)].sort();
  if (sorted.length === 0) return 0;
  let run = 1;
  for (let i = sorted.length - 1; i > 0; i--) {
    if (dayDiff(sorted[i - 1] as string, sorted[i] as string) === 1) run++;
    else break;
  }
  return run;
}
