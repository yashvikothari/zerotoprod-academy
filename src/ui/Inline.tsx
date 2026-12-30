import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { getTerm } from '../content/registry';
import { parseInline } from './inlineParser';

export function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((t, i) => {
        switch (t.kind) {
          case 'text':
            return <span key={i}>{t.value}</span>;
          case 'bold':
            return <strong key={i}>{t.value}</strong>;
          case 'code':
            return (
              <code key={i} className="rounded bg-surface-2 px-1 py-0.5 text-[0.9em] break-words">
                {t.value}
              </code>
            );
          case 'term':
            return <TermLink key={i} id={t.id} label={t.label} />;
        }
      })}
    </>
  );
}

/** Glossary term with a definition popover that works with click, tap, and keyboard. */
export function TermLink({ id, label }: { id: string; label?: string }) {
  const term = getTerm(id);
  const [open, setOpen] = useState(false);
  const popId = useId();
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const shown = label || term?.term || id;
  if (!term) return <span>{shown}</span>;
  return (
    <span ref={wrapRef} className="relative inline">
      <button
        type="button"
        className="cursor-help border-b border-dashed border-accent text-left text-inherit hover:text-accent"
        aria-expanded={open}
        aria-controls={popId}
        onClick={() => setOpen((o) => !o)}
      >
        {shown}
      </button>
      {open && (
        <span
          id={popId}
          role="note"
          className="absolute left-0 top-full z-30 mt-2 block w-72 max-w-[80vw] rounded-lg border border-border-strong bg-surface-2 p-3 text-sm font-normal shadow-lg"
        >
          <span className="block font-semibold">{term.term}</span>
          <span className="mt-1 block text-muted">{term.definition}</span>
          <Link to={`/glossary/${term.id}`} className="mt-2 inline-block text-accent underline">
            Open in glossary
          </Link>
        </span>
      )}
    </span>
  );
}
