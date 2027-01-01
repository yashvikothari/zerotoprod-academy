import type { AvailableTrack } from '../../schema';
import { cloudSecurityLessonIndex } from './summaries';

export const cloudSecurityTrack: AvailableTrack = {
  id: 'cloud-security',
  order: 5,
  title: 'Cloud Security',
  shortTitle: 'Cloud Security',
  description:
    'Protect ShopStack in the cloud: shared responsibility, locked-down SSH and segmentation, least-privilege identity, encryption, detection and compliance.',
  icon: 'lock',
  status: 'available',
  lessonIndex: cloudSecurityLessonIndex,
  loadLessons: () => import('./lessons').then((m) => m.cloudSecurityLessons),
};
