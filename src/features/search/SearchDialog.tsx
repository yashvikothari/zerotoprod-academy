import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { BookOpen, GraduationCap, Wrench, FlaskConical } from 'lucide-react';
import { search } from '../../domain/search';
import { Dialog } from '../../ui/Dialog';
import { searchItems } from './searchIndex';

const ICON = { lesson: GraduationCap, term: BookOpen, tool: Wrench, lab: FlaskConical } as const;

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const hits = useMemo(() => search(searchItems(), q, 15), [q]);
  const close = () => {
    setQ('');
    onClose();
  };
  return (
    <Dialog open={open} onClose={close} title="Search" wide>
      <label htmlFor="global-search" className="sr-only">
        Search lessons, glossary terms and tools
      </label>
      <input
        id="global-search"
        data-autofocus
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Try “index”, “selectivity” or “EXPLAIN”"
        className="min-h-11 w-full rounded-lg border border-border-strong bg-bg px-3"
        autoComplete="off"
      />
      <p className="sr-only" aria-live="polite">
        {q ? `${hits.length} results` : ''}
      </p>
      <ul className="mt-3 space-y-1">
        {hits.map((h) => {
          const Icon = ICON[h.kind];
          return (
            <li key={`${h.kind}:${h.id}`}>
              <Link
                to={h.href}
                onClick={close}
                className="flex min-h-11 items-start gap-3 rounded-lg px-2 py-2 hover:bg-surface-2"
              >
                <Icon size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block font-medium">{h.title}</span>
                  {h.meta && <span className="block text-xs text-muted">{h.meta}</span>}
                </span>
              </Link>
            </li>
          );
        })}
        {q && hits.length === 0 && <li className="px-2 py-3 text-muted">No results for “{q}”.</li>}
      </ul>
    </Dialog>
  );
}
