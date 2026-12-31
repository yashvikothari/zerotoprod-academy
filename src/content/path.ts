import type { PathEntry } from './schema';

/**
 * The recommended "Start from Zero" order across tracks (design 4.6).
 * The content test checks that every lesson comes after its prerequisites.
 */
export const START_FROM_ZERO: PathEntry[] = [
  { ref: 'devops/linux-fundamentals' },
  { ref: 'devops/git-workflows' },
  { ref: 'databases/relational-modeling' },
  { ref: 'databases/acid-transactions' },
  { ref: 'databases/indexes-query-plans' },
  { ref: 'devops/docker-builds' },
  { ref: 'devops/cicd-pipelines' },
  { ref: 'databases/mvcc-vacuum-bloat' },
  { ref: 'databases/connection-pooling' },
  { ref: 'databases/object-storage' },
  { ref: 'devops/k8s-core' },
  { ref: 'databases/redis-caching' },
  { ref: 'databases/replication-pitr' },
  { ref: 'devops/k8s-config-scaling' },
  { ref: 'devops/helm-gitops' },
  { ref: 'devops/progressive-rollouts' },
  { plannedTrack: 'cloud-ops' },
  { plannedTrack: 'devsecops' },
  { plannedTrack: 'cloud-security' },
  { plannedTrack: 'sre' },
];

export const PATH_REFS: string[] = START_FROM_ZERO.flatMap((e) => ('ref' in e ? [e.ref] : []));
