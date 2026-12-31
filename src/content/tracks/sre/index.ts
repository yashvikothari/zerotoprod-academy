import type { AvailableTrack } from '../../schema';
import { sreLessonIndex } from './summaries';

export const sreTrack: AvailableTrack = {
  id: 'sre',
  order: 6,
  title: 'Site Reliability Engineering',
  shortTitle: 'SRE',
  description:
    'Run ShopStack reliably: golden signals, SLOs and burn-rate alerts, observability that does not bankrupt you, runbooks, blameless postmortems and solo incident command.',
  icon: 'activity',
  status: 'available',
  lessonIndex: sreLessonIndex,
  loadLessons: () => import('./lessons').then((m) => m.sreLessons),
};
