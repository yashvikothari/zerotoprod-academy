import { useAppStore } from '../store';
import { useMediaQuery } from './useMediaQuery';

/** Combines the OS preference with the in-app setting. */
export function useReducedMotion(): boolean {
  const setting = useAppStore((s) => s.settings.reducedMotion);
  const system = useMediaQuery('(prefers-reduced-motion: reduce)');
  if (setting === 'on') return true;
  if (setting === 'off') return false;
  return system;
}
