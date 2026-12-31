import { Link } from 'react-router';
import type { TrackDefinition } from '../../content/schema';
import type { TrackScore } from '../../domain/prs';
import { Badge } from '../../ui/Badge';
import { ProgressRing } from '../../ui/ProgressRing';
import { TrackIcon, trackColor } from '../../ui/icons';

export function TrackCard({
  track,
  score,
}: {
  track: TrackDefinition;
  score: TrackScore | undefined;
}) {
  const total = track.status === 'available' ? track.lessonIndex.length : track.outline.length;
  const done = score?.completedLessons ?? 0;
  const fraction = total ? done / total : 0;
  const status =
    track.status === 'planned' ? (
      <Badge>Coming in Sprint {track.plannedSprint}</Badge>
    ) : total === 0 ? (
      <Badge tone="warning">Lessons in progress</Badge>
    ) : (
      <Badge tone="success">Available</Badge>
    );
  return (
    <Link
      to={`/tracks/${track.id}`}
      className="group flex min-w-0 items-center gap-4 rounded-xl border border-border bg-surface p-4 hover:border-border-strong"
    >
      <ProgressRing
        value={fraction}
        color={trackColor(track.id)}
        label={`${track.title}: ${done} of ${total} lessons complete, ${Math.round(fraction * 100)}%`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <TrackIcon name={track.icon} size={18} style={{ color: trackColor(track.id) }} />
          <h3 className="truncate font-semibold group-hover:underline">{track.title}</h3>
        </div>
        <p className="mt-0.5 text-sm text-muted">
          {track.order}. {total} {total === 1 ? 'lesson' : 'lessons'}
          {track.status === 'available' && total > 0
            ? ` · ${done} done`
            : track.status === 'planned'
              ? ' planned'
              : ''}
        </p>
        <div className="mt-2">{status}</div>
      </div>
    </Link>
  );
}
