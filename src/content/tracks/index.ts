import type { TrackDefinition } from '../schema';
import { databasesTrack } from './databases';
import { devopsTrack } from './devops';
import { cloudOpsTrack } from './cloud-ops';
import { devsecopsTrack } from './devsecops';
import { cloudSecurityTrack } from './cloud-security';
import { sreTrack } from './sre';

/**
 * All six tracks. Shipping a planned track means switching its module to `status: 'available'`
 * and adding lessons, glossary terms and widget catalog entries. No UI changes.
 */
export const TRACK_DEFINITIONS: TrackDefinition[] = [
  databasesTrack,
  devopsTrack,
  cloudOpsTrack,
  devsecopsTrack,
  cloudSecurityTrack,
  sreTrack,
];
