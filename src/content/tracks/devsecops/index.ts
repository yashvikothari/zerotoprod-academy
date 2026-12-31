import type { AvailableTrack } from '../../schema';
import { devsecopsLessonIndex } from './summaries';

export const devsecopsTrack: AvailableTrack = {
  id: 'devsecops',
  order: 4,
  title: 'DevSecOps',
  shortTitle: 'DevSecOps',
  description:
    'Build security into delivery: scanners at the right step, protected branches, short-lived CI credentials, hardened and signed images, and secrets that never touch Git.',
  icon: 'shield-check',
  status: 'available',
  lessonIndex: devsecopsLessonIndex,
  loadLessons: () => import('./lessons').then((m) => m.devsecopsLessons),
};
