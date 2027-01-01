import type { AvailableTrack } from '../../schema';
import { cloudOpsLessonIndex } from './summaries';

export const cloudOpsTrack: AvailableTrack = {
  id: 'cloud-ops',
  order: 3,
  title: 'Cloud Ops & Networking',
  shortTitle: 'Cloud Ops',
  description: 'Follow requests across DNS, TLS, CDNs and load balancers, design subnets, route with Traefik, guard against drift with Ansible, and stop cost leaks.',
  icon: 'cloud',
  status: 'available',
  lessonIndex: cloudOpsLessonIndex,
  loadLessons: () => import('./lessons').then((m) => m.cloudOpsLessons),
};
