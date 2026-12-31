import type { LessonSummary } from '../../schema';

export const shiftLeftGatesSummary: LessonSummary = {
  id: 'shift-left-gates',
  trackId: 'devsecops',
  title: 'Shift-Left Gates: SAST, DAST, SCA & CI Token Blast Radius',
  summary: 'Put the right scanner at the right step, protect main, and make a stolen CI credential worth almost nothing.',
  tier: 'intermediate',
  minutes: 35,
  tags: ['sast', 'dast', 'sca', 'semgrep', 'trivy', 'owasp zap', 'secret scanning', 'branch protection', 'oidc', 'ci token'],
  prerequisites: ['devops/cicd-pipelines', 'devops/git-workflows'],
  questionCount: 4,
  stage: 3,
  symptoms: ['secret-leak', 'bad-deploy'],
};

export const containerSupplyChainSummary: LessonSummary = {
  id: 'container-supply-chain',
  trackId: 'devsecops',
  title: 'Container Hardening & Supply Chain: SBOM, Pinning, Signing',
  summary: 'Run images as non-root with no extra powers, pin them by digest, and prove where they came from.',
  tier: 'intermediate',
  minutes: 35,
  tags: ['sbom', 'digest', 'pinning', 'cosign', 'signing', 'securitycontext', 'capabilities', 'non-root', 'read-only filesystem'],
  prerequisites: ['devops/docker-builds', 'devops/helm-gitops', 'devsecops/shift-left-gates'],
  questionCount: 4,
  stage: 3,
  symptoms: ['secret-leak', 'bad-deploy'],
};

export const secretsBashOpsSummary: LessonSummary = {
  id: 'secrets-bash-ops',
  trackId: 'devsecops',
  title: 'Secrets, Rotation & Bash for Ops',
  summary: 'Keep secrets out of Git with SOPS or External Secrets, rotate after a leak, and write backup scripts that fail loudly.',
  tier: 'production',
  minutes: 40,
  tags: ['sops', 'external secrets', 'rotation', 'bash', 'set -euo pipefail', 'cron', 'backup script', 'per-service roles'],
  prerequisites: ['devsecops/container-supply-chain', 'databases/replication-pitr', 'devops/linux-fundamentals'],
  questionCount: 4,
  stage: 6,
  symptoms: ['secret-leak'],
};

export const devsecopsLessonIndex: LessonSummary[] = [shiftLeftGatesSummary, containerSupplyChainSummary, secretsBashOpsSummary];
