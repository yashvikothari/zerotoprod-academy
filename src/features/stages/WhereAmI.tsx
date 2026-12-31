import { Link } from 'react-router';
import { STAGES } from '../../content/stages';
import type { StageNumber } from '../../content/schema';
import { cn } from '../../ui/cn';

/** "Where am I? Stage X of 6" bar. Segments before the current stage are filled. */
export function WhereAmI({ stage, label = 'Where am I?' }: { stage: StageNumber; label?: string }) {
  const meta = STAGES.find((s) => s.stage === stage);
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <p className="text-sm">
        <span className="font-semibold">{label}</span>{' '}
        <span>
          Stage {stage} of 6: {meta?.title}
        </span>
      </p>
      <ol className="mt-2 grid grid-cols-6 gap-1" aria-label="Stage ladder">
        {STAGES.map((s) => (
          <li key={s.stage}>
            <Link
              to={`/path#stage-${s.stage}`}
              aria-current={s.stage === stage ? 'step' : undefined}
              className={cn(
                'block h-2.5 rounded-full',
                s.stage < stage ? 'bg-success' : s.stage === stage ? 'bg-accent' : 'bg-surface-2',
              )}
            >
              <span className="sr-only">
                Stage {s.stage}: {s.title}
                {s.stage < stage ? ' (behind you)' : s.stage === stage ? ' (you are here)' : ''}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
