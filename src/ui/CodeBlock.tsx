import { useState } from 'react';
import { AlertTriangle, Check, Copy } from 'lucide-react';

interface Props {
  code: string;
  lang: string;
  caption?: string;
  destructive?: boolean;
}

export function CodeBlock({ code, lang, caption, destructive }: Props) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied('ok');
    } catch {
      setCopied('fail');
    }
    setTimeout(() => setCopied('idle'), 2000);
  };
  return (
    <figure className="my-4 overflow-hidden rounded-lg border border-border bg-bg">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2 px-3 py-1.5 text-xs text-muted">
        <span className="flex items-center gap-2 font-mono uppercase">
          {lang}
          {destructive && (
            <span className="inline-flex items-center gap-1 rounded border border-danger px-1.5 py-0.5 font-sans font-semibold normal-case text-danger">
              <AlertTriangle size={12} aria-hidden="true" /> Destructive: read before running
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-9 items-center gap-1 rounded px-2 hover:bg-surface"
          aria-label={`Copy ${lang} code`}
        >
          {copied === 'ok' ? (
            <Check size={14} aria-hidden="true" />
          ) : (
            <Copy size={14} aria-hidden="true" />
          )}
          <span aria-live="polite">
            {copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy'}
          </span>
        </button>
      </div>
      {/* Scrollable code must be keyboard-focusable (WCAG 2.1.1). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <pre
        className="overflow-x-auto p-3 text-sm leading-relaxed"
        tabIndex={0}
        aria-label={caption ?? `${lang} code`}
      >
        <code>{code}</code>
      </pre>
      {caption && (
        <figcaption className="border-t border-border px-3 py-1.5 text-sm text-muted">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
