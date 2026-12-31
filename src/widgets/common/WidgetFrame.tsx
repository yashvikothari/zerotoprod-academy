import { useState, type ReactNode } from 'react';
import { ChevronDown, ClipboardCopy, ClipboardPaste, RotateCcw } from 'lucide-react';
import type { ZodType, ZodTypeDef } from 'zod';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';

const MAX_PASTE_BYTES = 50 * 1024;

interface Props<S> {
  title: string;
  state: S;
  schema: ZodType<S, ZodTypeDef, unknown>;
  onApply: (s: S) => void;
  onReset: () => void;
  modelLimits: ReactNode;
  /** One-sentence plain-text summary of the current result, announced to screen readers. */
  liveSummary: string;
  children: ReactNode;
}

export function WidgetFrame<S>({
  title,
  state,
  schema,
  onApply,
  onReset,
  modelLimits,
  liveSummary,
  children,
}: Props<S>) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [copyMsg, setCopyMsg] = useState('');
  const [limitsOpen, setLimitsOpen] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(state, null, 2));
      setCopyMsg('Inputs copied as JSON.');
    } catch {
      setCopyMsg('Copy failed. Your browser blocked clipboard access.');
    }
  };

  const applyPaste = () => {
    if (new Blob([pasteText]).size > MAX_PASTE_BYTES) {
      setPasteError('That is too much text (limit 50 KB).');
      return;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(pasteText);
    } catch {
      setPasteError('That is not valid JSON.');
      return;
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setPasteError(
        `Invalid inputs at "${issue?.path.join('.') || 'root'}": ${issue?.message ?? 'unknown error'}.`,
      );
      return;
    }
    onApply(parsed.data);
    setPasteOpen(false);
    setPasteText('');
    setPasteError(null);
  };

  return (
    <section aria-label={title} className="rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
        <h3 className="font-semibold">{title}</h3>
        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={onReset}
            icon={<RotateCcw size={16} aria-hidden="true" />}
          >
            Reset
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={copy}
            icon={<ClipboardCopy size={16} aria-hidden="true" />}
          >
            Copy inputs
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setPasteOpen(true)}
            icon={<ClipboardPaste size={16} aria-hidden="true" />}
          >
            Paste inputs
          </Button>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {copyMsg}
      </p>
      <div className="p-4">{children}</div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {liveSummary}
      </p>
      <div className="border-t border-border px-4 py-2">
        <button
          type="button"
          aria-expanded={limitsOpen}
          onClick={() => setLimitsOpen((o) => !o)}
          className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-medium text-muted"
        >
          Model limits: what this simulator simplifies
          <ChevronDown size={18} aria-hidden="true" className={limitsOpen ? 'rotate-180' : ''} />
        </button>
        {limitsOpen && <div className="pb-2 text-sm text-muted">{modelLimits}</div>}
      </div>
      <Dialog
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="Paste inputs"
        footer={
          <>
            <Button onClick={() => setPasteOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={applyPaste}>
              Apply
            </Button>
          </>
        }
      >
        <label htmlFor="paste-json" className="block text-sm text-muted">
          Paste JSON copied from this tool. It is checked before anything changes.
        </label>
        <textarea
          id="paste-json"
          data-autofocus
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          rows={10}
          className="mt-2 w-full rounded-lg border border-border-strong bg-bg p-2 font-mono text-sm"
        />
        {pasteError && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {pasteError}
          </p>
        )}
      </Dialog>
    </section>
  );
}
