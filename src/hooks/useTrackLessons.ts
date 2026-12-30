import { useEffect, useState } from 'react';
import type { AvailableTrack, Lesson } from '../content/schema';
import { loadTrackLessons } from '../content/registry';

type Status =
  { state: 'loading' } | { state: 'ready'; lessons: Lesson[] } | { state: 'error'; error: Error };

export function useTrackLessons(track: AvailableTrack | undefined): Status {
  const [status, setStatus] = useState<Status>({ state: 'loading' });
  useEffect(() => {
    if (!track) return;
    let alive = true;
    setStatus({ state: 'loading' });
    loadTrackLessons(track).then(
      (lessons) => alive && setStatus({ state: 'ready', lessons }),
      (error: unknown) =>
        alive &&
        setStatus({
          state: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        }),
    );
    return () => {
      alive = false;
    };
  }, [track]);
  return status;
}
