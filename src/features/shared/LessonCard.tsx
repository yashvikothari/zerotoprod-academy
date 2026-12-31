import { Link } from 'react-router';
import { CheckCircle2, Circle, Clock } from 'lucide-react';
import { lessonRef, TIER_LABEL, type LessonSummary } from '../../content/schema';
import { lessonAccuracy } from '../../domain/prs';
import { Badge } from '../../ui/Badge';
import { BookmarkButton } from '../../ui/BookmarkButton';
import { useProgressMap } from './useProgress';

export function LessonCard({ lesson, planned }: { lesson: LessonSummary; planned?: boolean }) {
  const progress = useProgressMap();
  const ref = lessonRef(lesson.trackId, lesson.id);
  const p = progress[ref];
  const done = !!p?.completedAt;
  const answered = p ? Object.keys(p.quiz).length : 0;
  const score = Math.round(lessonAccuracy(lesson, p) * 100);

  const body = (
    <>
      <div className="flex items-start gap-3">
        {planned ? (
          <Circle size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
        ) : done ? (
          <>
            <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
            <span className="sr-only">Completed</span>
          </>
        ) : (
          <>
            <Circle size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
            <span className="sr-only">Not completed</span>
          </>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{lesson.title}</h3>
          <p className="mt-0.5 text-sm text-muted">{lesson.summary}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <Badge>{TIER_LABEL[lesson.tier]}</Badge>
            {planned ? (
              <Badge>Planned</Badge>
            ) : (
              <>
                <span className="inline-flex items-center gap-1 text-muted">
                  <Clock size={14} aria-hidden="true" /> {lesson.minutes} min
                </span>
                {answered > 0 && <span className="text-muted">Quick Check {score}%</span>}
                {done && <Badge tone="success">Complete</Badge>}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );

  if (planned) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface p-4 opacity-90">
        {body}
      </div>
    );
  }
  return (
    <div className="flex items-start gap-1 rounded-xl border border-border bg-surface hover:border-border-strong">
      <Link to={`/tracks/${lesson.trackId}/${lesson.id}`} className="block min-w-0 flex-1 p-4">
        {body}
      </Link>
      <BookmarkButton kind="lesson" id={ref} label={lesson.title} className="m-2" />
    </div>
  );
}
