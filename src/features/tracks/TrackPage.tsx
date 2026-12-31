import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { BookOpen, Wrench } from 'lucide-react';
import { GLOSSARY, getTrack, trackLessons } from '../../content/registry';
import { TIERS, TIER_LABEL } from '../../content/schema';
import { normalize } from '../../domain/search';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { Badge } from '../../ui/Badge';
import { PageHeader } from '../../ui/PageHeader';
import { TrackIcon, trackColor } from '../../ui/icons';
import { LessonCard } from '../shared/LessonCard';
import NotFoundPage from '../shared/NotFoundPage';
import { liveTools } from '../tools/toolList';

export default function TrackPage() {
  const { trackId } = useParams();
  const track = getTrack(trackId);
  useDocumentTitle(track?.title ?? 'Not found');
  const [q, setQ] = useState('');
  const lessons = useMemo(() => (track ? trackLessons(track) : []), [track]);
  const filtered = useMemo(() => {
    const n = normalize(q);
    if (!n) return lessons;
    return lessons.filter((l) => normalize([l.title, l.summary, ...l.tags].join(' ')).includes(n));
  }, [lessons, q]);

  if (!track) return <NotFoundPage />;
  const planned = track.status === 'planned';
  const terms = GLOSSARY.filter((g) => g.trackIds.includes(track.id));
  const tools = liveTools().filter((w) => w.trackId === track.id);

  return (
    <div>
      <PageHeader
        title={track.title}
        subtitle={track.description}
        actions={planned ? <Badge>Coming in Sprint {track.plannedSprint}</Badge> : undefined}
      />
      <div className="mb-4 flex items-center gap-2 text-sm" style={{ color: trackColor(track.id) }}>
        <TrackIcon name={track.icon} size={18} />
        <span>
          Track {track.order} of 6 · {lessons.length} {planned ? 'planned ' : ''}
          {lessons.length === 1 ? 'lesson' : 'lessons'}
        </span>
      </div>

      {planned && (
        <p className="mb-4 max-w-prose rounded-lg border border-border bg-surface p-3 text-sm">
          This track is planned. Here is the outline so you can see where the path goes. Lessons,
          simulators and Quick Checks arrive in Sprint {track.plannedSprint}.
        </p>
      )}
      {!planned && lessons.length === 0 && (
        <p className="mb-4 max-w-prose rounded-lg border border-border bg-surface p-3 text-sm">
          Lessons for this track are being written in the current sprint.
        </p>
      )}

      {lessons.length > 0 && (
        <div className="mb-6">
          <label htmlFor="track-search" className="mb-1 block text-sm font-medium">
            Filter lessons
          </label>
          <input
            id="track-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Title, topic or tag"
            className="min-h-11 w-full max-w-md rounded-lg border border-border-strong bg-bg px-3"
          />
        </div>
      )}

      <div className="space-y-6">
        {TIERS.map((tier) => {
          const items = filtered.filter((l) => l.tier === tier);
          if (items.length === 0) return null;
          return (
            <section key={tier} aria-labelledby={`tier-${tier}`}>
              <h2 id={`tier-${tier}`} className="mb-2 text-lg font-semibold">
                {TIER_LABEL[tier]}
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {items.map((l) => (
                  <LessonCard key={l.id} lesson={l} planned={planned} />
                ))}
              </div>
            </section>
          );
        })}
        {q && filtered.length === 0 && <p className="text-muted">No lessons match “{q}”.</p>}
      </div>

      {!planned && (terms.length > 0 || tools.length > 0) && (
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {terms.length > 0 && (
            <Link
              to={`/glossary?track=${track.id}`}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4 hover:border-border-strong"
            >
              <BookOpen size={20} className="text-accent" aria-hidden="true" />
              <span>
                <span className="block font-semibold">Track glossary</span>
                <span className="text-sm text-muted">{terms.length} terms in plain English</span>
              </span>
            </Link>
          )}
          {tools.length > 0 && (
            <Link
              to={`/tools#${track.id}`}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4 hover:border-border-strong"
            >
              <Wrench size={20} className="text-accent" aria-hidden="true" />
              <span>
                <span className="block font-semibold">Track tools</span>
                <span className="text-sm text-muted">{tools.map((t) => t.title).join(', ')}</span>
              </span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
