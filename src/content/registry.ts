import type {
  AvailableTrack,
  GlossaryTerm,
  Lesson,
  LessonSummary,
  TrackDefinition,
  TrackId,
} from './schema';
import { lessonRef } from './schema';
import { databasesTrack } from './tracks/databases';
import { devopsTrack } from './tracks/devops';
import { cloudOpsTrack } from './tracks/cloud-ops';
import { devsecopsTrack } from './tracks/devsecops';
import { cloudSecurityTrack } from './tracks/cloud-security';
import { sreTrack } from './tracks/sre';
import { databasesGlossary } from './glossary/databases';
import { devopsGlossary } from './glossary/devops';

export const TRACKS: TrackDefinition[] = [
  databasesTrack,
  devopsTrack,
  cloudOpsTrack,
  devsecopsTrack,
  cloudSecurityTrack,
  sreTrack,
].sort((a, b) => a.order - b.order);

export const GLOSSARY: GlossaryTerm[] = [...databasesGlossary, ...devopsGlossary].sort((a, b) =>
  a.term.localeCompare(b.term),
);

export function getTrack(id: string | undefined): TrackDefinition | undefined {
  return TRACKS.find((t) => t.id === id);
}

export function getTerm(id: string | undefined): GlossaryTerm | undefined {
  return GLOSSARY.find((t) => t.id === id);
}

export function trackLessons(track: TrackDefinition): LessonSummary[] {
  return track.status === 'available' ? track.lessonIndex : track.outline;
}

export function findLessonSummary(trackId: string, lessonId: string): LessonSummary | undefined {
  const t = getTrack(trackId);
  return t?.status === 'available' ? t.lessonIndex.find((l) => l.id === lessonId) : undefined;
}

export function allAvailableLessonRefs(tracks: TrackDefinition[] = TRACKS): string[] {
  return tracks.flatMap((t) =>
    t.status === 'available' ? t.lessonIndex.map((l) => lessonRef(t.id, l.id)) : [],
  );
}

const lessonCache = new Map<TrackId, Promise<Lesson[]>>();

export function loadTrackLessons(track: AvailableTrack): Promise<Lesson[]> {
  let p = lessonCache.get(track.id);
  if (!p) {
    p = track.loadLessons();
    lessonCache.set(track.id, p);
    p.catch(() => lessonCache.delete(track.id));
  }
  return p;
}
