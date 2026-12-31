import type { AvailableTrack } from '../../schema';
import { devopsLessonIndex } from './summaries';

export const devopsTrack: AvailableTrack = {
  id: 'devops',
  order: 2,
  title: 'DevOps & Delivery',
  shortTitle: 'DevOps',
  description:
    'Run Linux services, version and ship code safely, build lean containers, and deploy to Kubernetes with GitOps and progressive rollouts.',
  icon: 'rocket',
  status: 'available',
  lessonIndex: devopsLessonIndex,
  loadLessons: () => import('./lessons').then((m) => m.devopsLessons),
};
