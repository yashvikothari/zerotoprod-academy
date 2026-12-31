import type { PathEntry } from './schema';

/**
 * The recommended "Start from Zero" order: Stage 1 to Stage 6, then within a stage in teaching order.
 * Content tests check that stages never go backwards and that every lesson comes after its prerequisites.
 */
export const START_FROM_ZERO: PathEntry[] = [
  // Stage 1: Foundation
  { ref: 'devops/linux-fundamentals' },
  { ref: 'devops/git-workflows' },
  { ref: 'cloud-ops/request-path' },
  { ref: 'cloud-ops/vpc-cidr' },
  // Stage 2: Early Ingress & Drift Guard
  { ref: 'cloud-security/ssh-firewall-trust' },
  { ref: 'cloud-ops/traefik-ansible' },
  // Stage 3: Containers & GitOps
  { ref: 'devops/docker-builds' },
  { ref: 'devops/cicd-pipelines' },
  { ref: 'devsecops/shift-left-gates' },
  { ref: 'devops/k8s-core' },
  { ref: 'devops/k8s-config-scaling' },
  { ref: 'devops/helm-gitops' },
  { ref: 'devsecops/container-supply-chain' },
  { ref: 'devops/progressive-rollouts' },
  // Stage 4: Parallel Telemetry & Data
  { ref: 'sre/golden-signals-slos' },
  { ref: 'sre/cardinality-retention' },
  { ref: 'databases/relational-modeling' },
  { ref: 'databases/acid-transactions' },
  { ref: 'databases/indexes-query-plans' },
  { ref: 'databases/object-storage' },
  // Stage 5: Deep Internals & Scale
  { ref: 'databases/mvcc-vacuum-bloat' },
  { ref: 'databases/connection-pooling' },
  { ref: 'databases/redis-caching' },
  { ref: 'databases/replication-pitr' },
  { ref: 'cloud-ops/finops-cost-leaks' },
  // Stage 6: Hardening & Survival
  { ref: 'devsecops/secrets-bash-ops' },
  { ref: 'cloud-security/iam-least-privilege' },
  { ref: 'cloud-security/detection-log-triage' },
  { ref: 'sre/incident-postmortems' },
  { ref: 'sre/incident-command' },
];

export const PATH_REFS: string[] = START_FROM_ZERO.flatMap((e) => ('ref' in e ? [e.ref] : []));
