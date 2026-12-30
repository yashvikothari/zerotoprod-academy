import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { TRACKS, getTerm, loadTrackLessons } from '../../content/registry';
import { lessonRef, type Lesson } from '../../content/schema';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { BookmarkButton } from '../../ui/BookmarkButton';
import { Card } from '../../ui/Card';
import { PageHeader } from '../../ui/PageHeader';
import NotFoundPage from '../shared/NotFoundPage';

/** Lessons that teach a term are derived from Lesson.glossaryTerms so they never drift. */
function useTeachingLessons(termId: string | undefined) {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  useEffect(() => {
    if (!termId) return;
    let alive = true;
    Promise.all(
      TRACKS.flatMap((t) => (t.status === 'available' ? [loadTrackLessons(t)] : [])),
    ).then((all) => {
      if (alive) setLessons(all.flat().filter((l) => l.glossaryTerms.includes(termId)));
    });
    return () => {
      alive = false;
    };
  }, [termId]);
  return lessons;
}

export default function TermPage() {
  const { termId } = useParams();
  const term = getTerm(termId);
  useDocumentTitle(term?.term ?? 'Not found');
  const lessons = useTeachingLessons(term?.id);
  if (!term) return <NotFoundPage />;
  const related = term.related.map(getTerm).filter((t) => t !== undefined);
  return (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted">
        <Link to="/glossary" className="hover:text-text hover:underline">
          Glossary
        </Link>
      </nav>
      <PageHeader
        title={term.term}
        actions={<BookmarkButton kind="term" id={term.id} label={term.term} />}
      />
      <Card>
        <p className="text-lg">{term.definition}</p>
        {term.example && (
          <p className="mt-3 rounded-lg bg-surface-2 p-3 text-sm">
            <strong>ShopStack example: </strong>
            {term.example}
          </p>
        )}
        {term.aliases.length > 0 && (
          <p className="mt-3 text-sm text-muted">Also called: {term.aliases.join(', ')}</p>
        )}
      </Card>
      {related.length > 0 && (
        <section className="mt-6" aria-labelledby="related-h">
          <h2 id="related-h" className="mb-2 font-semibold">
            Related terms
          </h2>
          <ul className="flex flex-wrap gap-2">
            {related.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/glossary/${r.id}`}
                  className="inline-flex min-h-10 items-center rounded-full border border-border-strong px-3 text-sm hover:bg-surface-2"
                >
                  {r.term}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {lessons.length > 0 && (
        <section className="mt-6" aria-labelledby="taught-h">
          <h2 id="taught-h" className="mb-2 font-semibold">
            Taught in
          </h2>
          <ul className="space-y-1">
            {lessons.map((l) => (
              <li key={lessonRef(l.trackId, l.id)}>
                <Link className="text-accent underline" to={`/tracks/${l.trackId}/${l.id}`}>
                  {l.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
