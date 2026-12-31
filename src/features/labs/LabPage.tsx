import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { findLessonSummary } from '../../content/registry';
import { LAB_SUMMARIES } from '../../content/labs/summaries';
import { parseLessonRef } from '../../content/schema';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useAppStore } from '../../store';
import { PageHeader } from '../../ui/PageHeader';
import { getWidget } from '../../widgets/registry';
import NotFoundPage from '../shared/NotFoundPage';
import { WidgetHost } from '../shared/WidgetHost';
import { WhereAmI } from '../stages/WhereAmI';

export default function LabPage() {
  const { labId } = useParams();
  const lab = LAB_SUMMARIES.find((l) => l.id === labId);
  useDocumentTitle(lab ? `Lab ${lab.letter}: ${lab.title}` : 'Not found');
  const recordToolUse = useAppStore((s) => s.recordToolUse);
  const onInteract = useCallback(() => {
    if (lab) recordToolUse(lab.id);
  }, [lab, recordToolUse]);

  if (!lab) return <NotFoundPage />;
  const pr = parseLessonRef(getWidget(lab.id)?.lessonRef ?? '');
  const lesson = pr ? findLessonSummary(pr.trackId, pr.lessonId) : undefined;
  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to="/labs" className="hover:text-text hover:underline">
          Mini-Labs
        </Link>
      </nav>
      <PageHeader
        title={`Lab ${lab.letter}: ${lab.title}`}
        subtitle={
          <>
            {lab.summary}
            {lesson && pr && (
              <>
                {' '}
                Background:{' '}
                <Link className="text-accent underline" to={`/tracks/${pr.trackId}/${pr.lessonId}`}>
                  {lesson.title}
                </Link>
                .
              </>
            )}
          </>
        }
      />
      <WhereAmI stage={lab.stage} label="This lab sits in" />
      <WidgetHost widgetId={lab.id} mode="tool" onInteract={onInteract} />
    </div>
  );
}
