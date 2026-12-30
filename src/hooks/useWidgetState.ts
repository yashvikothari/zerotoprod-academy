import { useCallback, useMemo } from 'react';
import type { ZodType, ZodTypeDef } from 'zod';
import { useAppStore } from '../store';

/**
 * Widget inputs backed by the persisted store. Shared by lesson and tool modes, so a tool
 * behaves identically in both places and keeps its inputs across reloads.
 * Invalid stored data falls back to defaults instead of crashing the widget.
 */
export function useWidgetState<S>(
  widgetId: string,
  schema: ZodType<S, ZodTypeDef, unknown>,
  defaults: S,
) {
  const stored = useAppStore((s) => s.toolState[widgetId]);
  const setToolState = useAppStore((s) => s.setToolState);
  const clearToolState = useAppStore((s) => s.clearToolState);

  const state = useMemo<S>(() => {
    if (stored === undefined) return defaults;
    const parsed = schema.safeParse(stored);
    return parsed.success ? parsed.data : defaults;
  }, [stored, schema, defaults]);

  const setState = useCallback(
    (next: S | ((prev: S) => S)) => {
      const value = typeof next === 'function' ? (next as (p: S) => S)(state) : next;
      setToolState(widgetId, value);
    },
    [state, setToolState, widgetId],
  );

  const reset = useCallback(() => clearToolState(widgetId), [clearToolState, widgetId]);

  return [state, setState, reset] as const;
}
