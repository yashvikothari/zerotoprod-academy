import { Link } from 'react-router';
import { Wrench } from 'lucide-react';
import { TRACKS, findLessonSummary } from '../../content/registry';
import { parseLessonRef } from '../../content/schema';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { BookmarkButton } from '../../ui/BookmarkButton';
import { PageHeader } from '../../ui/PageHeader';
import { TrackIcon, trackColor } from '../../ui/icons';
import { liveTools } from './toolList';

export default function ToolsPage() {
  useDocumentTitle('Tools');
  const tools = liveTools();
  return (
    <div>
      <PageHeader
        title="Tools Hub"
        subtitle="Every calculator and simulator in one place. Each one works exactly like its in-lesson version and remembers your last inputs."
      />
      <div className="space-y-8">
        {TRACKS.map((t) => {
          const list = tools.filter((w) => w.trackId === t.id);
          if (list.length === 0) return null;
          return (
            <section
              key={t.id}
              id={t.id}
              aria-labelledby={`tools-${t.id}`}
              className="scroll-mt-20"
            >
              <h2
                id={`tools-${t.id}`}
                className="mb-3 flex items-center gap-2 text-lg font-semibold"
              >
                <TrackIcon name={t.icon} size={18} style={{ color: trackColor(t.id) }} />
                {t.title}
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {list.map((w) => {
                  const pr = parseLessonRef(w.lessonRef);
                  const lesson = pr ? findLessonSummary(pr.trackId, pr.lessonId) : undefined;
                  return (
                    <div
                      key={w.id}
                      className="flex items-start rounded-xl border border-border bg-surface hover:border-border-strong"
                    >
                      <Link to={`/tools/${w.id}`} className="flex min-w-0 flex-1 gap-3 p-4">
                        <Wrench
                          size={20}
                          className="mt-0.5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <span className="min-w-0">
                          <span className="block font-semibold">{w.title}</span>
                          <span className="block text-sm text-muted">{w.description}</span>
                          {lesson && (
                            <span className="mt-1 block text-xs text-muted">
                              Taught in: {lesson.title}
                            </span>
                          )}
                        </span>
                      </Link>
                      <BookmarkButton kind="tool" id={w.id} label={w.title} className="m-2" />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
        {tools.length === 0 && <p className="text-muted">No tools are available yet.</p>}
      </div>
    </div>
  );
}
