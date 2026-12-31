import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { findLessonSummary } from '../../content/registry';
import { parseLessonRef } from '../../content/schema';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useAppStore } from '../../store';
import { BookmarkButton } from '../../ui/BookmarkButton';
import { PageHeader } from '../../ui/PageHeader';
import NotFoundPage from '../shared/NotFoundPage';
import { WidgetHost } from '../shared/WidgetHost';
import { liveTools } from './toolList';

export default function ToolPage() {
  const { toolId } = useParams();
  const tool = liveTools().find((w) => w.id === toolId);
  useDocumentTitle(tool?.title ?? 'Not found');
  const recordToolUse = useAppStore((s) => s.recordToolUse);
  const onInteract = useCallback(() => {
    if (tool) recordToolUse(tool.id);
  }, [tool, recordToolUse]);

  if (!tool) return <NotFoundPage />;
  const pr = parseLessonRef(tool.lessonRef);
  const lesson = pr ? findLessonSummary(pr.trackId, pr.lessonId) : undefined;
  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted">
        <Link to="/tools" className="hover:text-text hover:underline">
          Tools
        </Link>
      </nav>
      <PageHeader
        title={tool.title}
        subtitle={
          <>
            {tool.description}
            {lesson && pr && (
              <>
                {' '}
                Learn the concepts in{' '}
                <Link className="text-accent underline" to={`/tracks/${pr.trackId}/${pr.lessonId}`}>
                  {lesson.title}
                </Link>
                .
              </>
            )}
          </>
        }
        actions={<BookmarkButton kind="tool" id={tool.id} label={tool.title} />}
      />
      <WidgetHost widgetId={tool.id} mode="tool" onInteract={onInteract} />
    </div>
  );
}
