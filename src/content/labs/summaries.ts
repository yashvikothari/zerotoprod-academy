import type { StageNumber, SymptomId, TrackId } from '../schema';

/** Light, eagerly loaded lab metadata for menus, the stage ladder and symptom search. Content tests keep it in sync. */
export interface LabSummary {
  id: string;
  letter: string;
  title: string;
  summary: string;
  stage: StageNumber;
  trackId: TrackId;
  symptoms: SymptomId[];
}

export const LAB_SUMMARIES: LabSummary[] = [
  { id: 'lab-a-lock-storm', letter: 'A', title: 'The 2 AM Lock Queue & Connection Storm', summary: 'Checkout writes stall on a single-node Postgres primary while PgBouncer clients pile up.', stage: 5, trackId: 'databases', symptoms: ['db-locks', 'slo-timeout'] },
  { id: 'lab-b-oom-pvc', letter: 'B', title: 'OOMKill Cascade & Stuck StatefulSet PVC', summary: 'catalog-svc pods are OOMKilled in a loop, a node is NotReady, and the search StatefulSet cannot attach its volume.', stage: 5, trackId: 'devops', symptoms: ['pod-oom-restarts', '502-tls'] },
  { id: 'lab-c-redis-boundary', letter: 'C', title: 'Redis, Auth & Event Boundary: Infra or App?', summary: 'Users are logged out at random and analytics events lag 40 minutes, while database CPU looks fine.', stage: 5, trackId: 'databases', symptoms: ['slo-timeout'] },
  { id: 'lab-d-backup-secrets', letter: 'D', title: 'Broken Backup Cron & Plaintext Secret Leak', summary: 'The nightly backup reports OK while uploading empty files, and a shared admin password sits in Helm values.', stage: 6, trackId: 'devsecops', symptoms: ['secret-leak'] },
  { id: 'lab-e-control-plane', letter: 'E', title: 'Control Plane Down at 3 AM: Rollback, Rebuild, or Hold?', summary: 'The GitOps VM is gone, a bad release is throwing 5xx, and a teammate wants to roll back the database schema.', stage: 6, trackId: 'sre', symptoms: ['bad-deploy', 'config-reverted'] },
];
