import { TRACKS } from '../../content/registry';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PageHeader } from '../../ui/PageHeader';
import { TrackCard } from '../shared/TrackCard';
import { usePrs } from '../shared/useProgress';

export default function TracksPage() {
  useDocumentTitle('Tracks');
  const prs = usePrs();
  return (
    <div>
      <PageHeader title="Tracks" subtitle="Six tracks, each from Beginner to Production-Ready." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {TRACKS.map((t) => (
          <TrackCard key={t.id} track={t} score={prs.tracks.find((s) => s.trackId === t.id)} />
        ))}
      </div>
    </div>
  );
}
