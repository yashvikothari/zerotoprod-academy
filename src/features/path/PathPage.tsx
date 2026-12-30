import { Link } from 'react-router';
import { CheckCircle2, Circle, Clock3 } from 'lucide-react';
import { TRACKS, getTrack } from '../../content/registry';
import { START_FROM_ZERO } from '../../content/path';
import { parseLessonRef, TIER_LABEL } from '../../content/schema';
import { availableLessonMap, nextLesson } from '../../domain/nextLesson';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { Badge } from '../../ui/Badge';
import { PageHeader } from '../../ui/PageHeader';
import { useProgressMap } from '../shared/useProgress';

export default function PathPage() {
  useDocumentTitle('Start from Zero');
  const progress = useProgressMap();
  const lessons = availableLessonMap(TRACKS);
  const next = nextLesson(START_FROM_ZERO, TRACKS, progress);
  let step = 0;
  return (
    <div>
      <PageHeader
        title="Start from Zero"
        subtitle="One ordered path across every track. Each lesson comes after everything it builds on."
      />
      <ol className="space-y-2">
        {START_FROM_ZERO.map((entry) => {
          if ('plannedTrack' in entry) {
            const t = getTrack(entry.plannedTrack);
            return (
              <li
                key={entry.plannedTrack}
                className="flex items-center gap-3 rounded-xl border border-dashed border-border p-3 text-muted"
              >
                <Clock3 size={20} aria-hidden="true" />
                <span>
                  {t?.title}: coming{' '}
                  {t?.status === 'planned' ? `in Sprint ${t.plannedSprint}` : 'soon'}
                </span>
              </li>
            );
          }
          const l = lessons.get(entry.ref);
          const parsed = parseLessonRef(entry.ref);
          if (!l || !parsed) return null;
          step++;
          const done = !!progress[entry.ref]?.completedAt;
          const isNext = next.kind === 'lesson' && next.ref === entry.ref;
          return (
            <li key={entry.ref}>
              <Link
                to={`/tracks/${parsed.trackId}/${parsed.lessonId}`}
                aria-current={isNext ? 'step' : undefined}
                className={`flex items-center gap-3 rounded-xl border bg-surface p-3 hover:border-border-strong ${
                  isNext ? 'border-accent' : 'border-border'
                }`}
              >
                <span className="w-6 text-right font-mono text-sm text-muted">{step}</span>
                {done ? (
                  <>
                    <CheckCircle2 size={20} className="text-success" aria-hidden="true" />
                    <span className="sr-only">Completed</span>
                  </>
                ) : (
                  <>
                    <Circle size={20} className="text-muted" aria-hidden="true" />
                    <span className="sr-only">Not completed</span>
                  </>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{l.title}</span>
                  <span className="text-sm text-muted">
                    {getTrack(l.trackId)?.shortTitle} · {TIER_LABEL[l.tier]} · {l.minutes} min
                  </span>
                </span>
                {isNext && <Badge tone="accent">Next</Badge>}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
