import type { AvailableTrack } from '../../schema';

/** DevOps lessons are added in Phase 6 (tasks 26 to 33). */
export const devopsTrack: AvailableTrack = {
  id: 'devops',
  order: 2,
  title: 'DevOps & Delivery',
  shortTitle: 'DevOps',
  description:
    'Run Linux services, version and ship code safely, build lean containers, and deploy to Kubernetes with GitOps and progressive rollouts.',
  icon: 'rocket',
  status: 'available',
  lessonIndex: [],
  loadLessons: () => Promise.resolve([]),
};
