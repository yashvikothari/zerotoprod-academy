import { Link } from 'react-router';
import { CheckCircle2, Circle, FlaskConical } from 'lucide-react';
import { getTrack } from '../../content/registry';
import { TIER_LABEL, type StageNumber } from '../../content/schema';
import type { ProgressMap } from '../../domain/progressTypes';
import { Badge } from '../../ui/Badge';
import { cn } from '../../ui/cn';
import { labDone, stageCompletion, stageGroups } from './stageData';

function Done({ done }: { done: boolean }) {
  return done ? (
    <>
      <CheckCircle2 size={20} className="shrink-0 text-success" aria-hidden="true" />
      <span className="sr-only">Completed</span>
    </>
  ) : (
    <>
      <Circle size={20} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="sr-only">Not completed</span>
    </>
  );
}

/** The six-stage ladder: every lesson in path order, with each stage's mini-labs. */
export function StageLadder({
  progress,
  awarded,
  current,
  nextRef,
}: {
  progress: ProgressMap;
  awarded: Record<string, true>;
  current: StageNumber;
  nextRef?: string;
}) {
  let step = 0;
  return (
    <ol className="space-y-6">
      {stageGroups().map((g) => {
        const c = stageCompletion(g, progress, awarded);
        return (
          <li key={g.meta.stage}>
            <section
              id={`stage-${g.meta.stage}`}
              aria-labelledby={`stage-h-${g.meta.stage}`}
              className={cn(
                'scroll-mt-20 rounded-xl border bg-surface p-4',
                g.meta.stage === current ? 'border-accent' : 'border-border',
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={`stage-h-${g.meta.stage}`} className="text-lg font-semibold">
                  Stage {g.meta.stage}: {g.meta.title}
                </h2>
                {g.meta.stage === current && <Badge tone="accent">You are here</Badge>}
                <span className="ml-auto text-sm text-muted">
                  {c.done} of {c.total} done
                </span>
              </div>
              <p className="mt-1 max-w-prose text-sm text-muted">{g.meta.goal}</p>
              <ol className="mt-3 space-y-2">
                {g.lessons.map(({ ref, lesson }) => {
                  step++;
                  const isNext = ref === nextRef;
                  return (
                    <li key={ref}>
                      <Link
                        to={`/tracks/${ref}`}
                        aria-current={isNext ? 'step' : undefined}
                        className={cn(
                          'flex items-center gap-3 rounded-lg border bg-bg p-3 hover:border-border-strong',
                          isNext ? 'border-accent' : 'border-border',
                        )}
                      >
                        <span className="w-6 text-right font-mono text-sm text-muted">{step}</span>
                        <Done done={!!progress[ref]?.completedAt} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{lesson.title}</span>
                          <span className="text-sm text-muted">
                            {getTrack(lesson.trackId)?.shortTitle} · {TIER_LABEL[lesson.tier]} · {lesson.minutes} min
                          </span>
                        </span>
                        {isNext && <Badge tone="accent">Next</Badge>}
                      </Link>
                    </li>
                  );
                })}
                {g.labs.map((lab) => (
                  <li key={lab.id}>
                    <Link
                      to={`/labs/${lab.id}`}
                      className="flex items-center gap-3 rounded-lg border border-dashed border-border-strong bg-bg p-3 hover:border-accent"
                    >
                      <FlaskConical size={20} className="ml-9 shrink-0 text-accent" aria-hidden="true" />
                      <Done done={labDone(awarded, lab.id)} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">
                          Mini-Lab {lab.letter}: {lab.title}
                        </span>
                        <span className="text-sm text-muted">{lab.summary}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          </li>
        );
      })}
    </ol>
  );
}
