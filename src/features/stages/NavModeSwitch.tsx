import { useAppStore } from '../../store';
import { cn } from '../../ui/cn';

const OPTIONS = [
  { id: 'stages', label: 'Start from Zero (Stages 1 to 6)' },
  { id: 'tracks', label: '6 Tracks (By Domain)' },
] as const;

/** Chooses how the roadmap is browsed: the beginner stage ladder or the six domain tracks. */
export function NavModeSwitch() {
  const mode = useAppStore((s) => s.settings.navMode);
  const setNavMode = useAppStore((s) => s.setNavMode);
  return (
    <div role="group" aria-label="Browse the roadmap by" className="grid grid-cols-1 gap-1 rounded-xl border border-border bg-surface p-1 sm:inline-grid sm:grid-cols-2">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={mode === o.id}
          onClick={() => setNavMode(o.id)}
          className={cn(
            'min-h-11 rounded-lg px-3 text-sm font-medium',
            mode === o.id ? 'bg-accent text-on-accent' : 'text-muted hover:bg-surface-2 hover:text-text',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
