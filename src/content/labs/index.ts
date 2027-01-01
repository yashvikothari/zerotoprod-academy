import type { DrillScenario } from '../../sim/drills/engine';
import { labALockStorm } from './lab-a-lock-storm';
import { labBOomPvc } from './lab-b-oom-pvc';
import { labCRedisBoundary } from './lab-c-redis-boundary';
import { labDBackupSecrets } from './lab-d-backup-secrets';
import { labEControlPlane } from './lab-e-control-plane';
import { drillTraefikDrift } from './drill-traefik-drift';

/** All drills. Those with miniLab: true appear in the Production Mini-Labs section. */
export const DRILLS: DrillScenario[] = [labALockStorm, labBOomPvc, labCRedisBoundary, labDBackupSecrets, labEControlPlane, drillTraefikDrift];

export function getDrill(id: string | undefined): DrillScenario | undefined {
  return DRILLS.find((d) => d.id === id);
}
