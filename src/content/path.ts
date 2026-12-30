import type { PathEntry } from './schema';

/**
 * The recommended "Start from Zero" order across tracks (design 4.6).
 * Lessons are added here as they ship; the content test checks prerequisite order.
 */
export const START_FROM_ZERO: PathEntry[] = [
  { ref: 'databases/indexes-query-plans' },
  { plannedTrack: 'cloud-ops' },
  { plannedTrack: 'devsecops' },
  { plannedTrack: 'cloud-security' },
  { plannedTrack: 'sre' },
];

export const PATH_REFS: string[] = START_FROM_ZERO.flatMap((e) => ('ref' in e ? [e.ref] : []));
