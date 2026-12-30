import { Link } from 'react-router';
import { findLessonSummary, getTerm } from '../../content/registry';
import { parseLessonRef } from '../../content/schema';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useAppStore } from '../../store';
import type { Bookmark } from '../../store/persistSchema';
import { BookmarkButton } from '../../ui/BookmarkButton';
import { PageHeader } from '../../ui/PageHeader';
import { getWidget } from '../../widgets/registry';

function resolve(b: Bookmark): { title: string; href: string } | null {
  if (b.kind === 'lesson') {
    const p = parseLessonRef(b.id);
    const l = p ? findLessonSummary(p.trackId, p.lessonId) : undefined;
    return l && p ? { title: l.title, href: `/tracks/${p.trackId}/${p.lessonId}` } : null;
  }
  if (b.kind === 'term') {
    const t = getTerm(b.id);
    return t ? { title: t.term, href: `/glossary/${t.id}` } : null;
  }
  const w = getWidget(b.id);
  return w ? { title: w.title, href: `/tools/${w.id}` } : null;
}

const GROUPS: { kind: Bookmark['kind']; label: string }[] = [
  { kind: 'lesson', label: 'Lessons' },
  { kind: 'term', label: 'Glossary terms' },
  { kind: 'tool', label: 'Tools' },
];

export default function BookmarksPage() {
  useDocumentTitle('Bookmarks');
  const bookmarks = useAppStore((s) => s.bookmarks);
  const sorted = [...bookmarks].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  return (
    <div>
      <PageHeader title="Bookmarks" subtitle="Lessons, terms and tools you saved, newest first." />
      {bookmarks.length === 0 && (
        <p className="text-muted">
          Nothing saved yet. Use the bookmark button on any lesson, term or tool.
        </p>
      )}
      <div className="space-y-6">
        {GROUPS.map((g) => {
          const items = sorted.filter((b) => b.kind === g.kind).map((b) => ({ b, r: resolve(b) }));
          if (items.length === 0) return null;
          return (
            <section key={g.kind} aria-labelledby={`bm-${g.kind}`}>
              <h2 id={`bm-${g.kind}`} className="mb-2 text-lg font-semibold">
                {g.label}
              </h2>
              <ul className="space-y-2">
                {items.map(({ b, r }) =>
                  r ? (
                    <li
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2"
                    >
                      <Link
                        to={r.href}
                        className="min-h-11 flex-1 py-2 font-medium hover:underline"
                      >
                        {r.title}
                      </Link>
                      <BookmarkButton kind={b.kind} id={b.id} label={r.title} />
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
