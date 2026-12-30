import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { GLOSSARY, TRACKS } from '../../content/registry';
import { normalize } from '../../domain/search';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { BookmarkButton } from '../../ui/BookmarkButton';
import { PageHeader } from '../../ui/PageHeader';
import { Select } from '../../widgets/common/fields';

export default function GlossaryPage() {
  useDocumentTitle('Glossary');
  const [params, setParams] = useSearchParams();
  const track = params.get('track') ?? 'all';
  const [q, setQ] = useState('');
  const terms = useMemo(() => {
    const n = normalize(q);
    return GLOSSARY.filter((t) => track === 'all' || t.trackIds.some((id) => id === track)).filter(
      (t) => !n || normalize([t.term, ...t.aliases, t.definition].join(' ')).includes(n),
    );
  }, [q, track]);

  const tracksWithTerms = TRACKS.filter((t) => GLOSSARY.some((g) => g.trackIds.includes(t.id)));

  return (
    <div>
      <PageHeader
        title="Glossary"
        subtitle="Every term in plain English, in two sentences or fewer."
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-[1fr_240px]">
        <div>
          <label htmlFor="glossary-search" className="mb-1 block text-sm font-medium">
            Search terms
          </label>
          <input
            id="glossary-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Term, alias or definition"
            className="min-h-11 w-full rounded-lg border border-border-strong bg-bg px-3"
          />
        </div>
        <Select
          label="Track"
          value={track}
          options={[
            { value: 'all', label: 'All tracks' },
            ...tracksWithTerms.map((t) => ({ value: t.id, label: t.title })),
          ]}
          onChange={(v) => setParams(v === 'all' ? {} : { track: v })}
        />
      </div>
      <p className="mb-3 text-sm text-muted" aria-live="polite">
        {terms.length} {terms.length === 1 ? 'term' : 'terms'}
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
        {terms.map((t) => (
          <li
            key={t.id}
            className="flex items-start gap-1 rounded-xl border border-border bg-surface p-4"
          >
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">
                <Link to={`/glossary/${t.id}`} className="hover:underline">
                  {t.term}
                </Link>
              </h2>
              <p className="mt-1 text-sm text-muted">{t.definition}</p>
            </div>
            <BookmarkButton kind="term" id={t.id} label={t.term} />
          </li>
        ))}
      </ul>
    </div>
  );
}
