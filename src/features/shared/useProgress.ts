import { useMemo } from 'react';
import { TRACKS } from '../../content/registry';
import { PATH_REFS } from '../../content/path';
import { computePrs } from '../../domain/prs';
import type { ProgressMap } from '../../domain/progressTypes';
import { useAppStore } from '../../store';

export function useProgressMap(): ProgressMap {
  return useAppStore((s) => s.lessons) as ProgressMap;
}

export function usePrs() {
  const lessons = useProgressMap();
  return useMemo(() => computePrs(TRACKS, lessons, PATH_REFS), [lessons]);
}
