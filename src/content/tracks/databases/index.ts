import type { AvailableTrack } from '../../schema';
import { databasesLessonIndex } from './summaries';

export const databasesTrack: AvailableTrack = {
  id: 'databases',
  order: 1,
  title: 'Databases & Storage',
  shortTitle: 'Databases',
  description:
    'Model data, keep it correct under concurrency, make it fast, and get it back after a disaster: PostgreSQL, PgBouncer, object storage and Redis.',
  icon: 'database',
  status: 'available',
  lessonIndex: databasesLessonIndex,
  loadLessons: () => import('./lessons').then((m) => m.databasesLessons),
};
