import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { cn } from '../../ui/cn';

export interface TermLine {
  text: string;
  tone?: 'error' | 'warn' | 'ok' | 'muted' | 'input';
}

const toneClass: Record<NonNullable<TermLine['tone']>, string> = {
  error: 'text-danger',
  warn: 'text-warning',
  ok: 'text-success',
  muted: 'text-muted',
  input: 'text-accent',
};

/**
 * Simulated terminal: an output log, a command input with up/down history,
 * and tappable command chips so it works on phones without a keyboard.
 */
export function Terminal({
  prompt,
  lines,
  history,
  chips,
  onRun,
  label,
}: {
  prompt: string;
  lines: TermLine[];
  history: string[];
  chips: string[];
  onRun: (command: string) => void;
  label: string;
}) {
  const [value, setValue] = useState('');
  const [cursor, setCursor] = useState<number | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onRun(value);
    setValue('');
    setCursor(null);
  };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-bg font-mono text-sm">
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label={`${label} output`}
        tabIndex={0}
        className="h-72 overflow-y-auto whitespace-pre-wrap break-words p-3 leading-relaxed"
      >
        {lines.length === 0 && (
          <p className="text-muted">Type help to see the supported commands.</p>
        )}
        {lines.map((l, i) => (
          <div key={i} className={l.tone ? toneClass[l.tone] : undefined}>
            {l.text}
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="flex items-center gap-2 border-t border-border px-3 py-1">
        <label htmlFor={inputId} className="shrink-0 text-success">
          {prompt}
        </label>
        <input
          id={inputId}
          value={value}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && history.length) {
              e.preventDefault();
              const next = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
              setCursor(next);
              setValue(history[next] ?? '');
            } else if (e.key === 'ArrowDown' && cursor !== null) {
              e.preventDefault();
              const next = cursor + 1;
              if (next >= history.length) {
                setCursor(null);
                setValue('');
              } else {
                setCursor(next);
                setValue(history[next] ?? '');
              }
            }
          }}
          className="min-h-11 min-w-0 flex-1 bg-transparent outline-none"
          aria-label={`${label} command`}
        />
        <button
          type="submit"
          className="min-h-9 rounded border border-border-strong px-3 font-sans text-sm"
        >
          Run
        </button>
      </form>
      <div
        className="flex gap-2 overflow-x-auto border-t border-border p-2 font-sans"
        aria-label="Command shortcuts"
        role="group"
      >
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setValue(c)}
            className={cn(
              'min-h-9 shrink-0 rounded-full border border-border-strong px-3 font-mono text-xs hover:bg-surface-2',
            )}
            title="Put this command in the input"
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
