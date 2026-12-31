import type { LessonSummary } from '../../schema';

export const goldenSignalsSlosSummary: LessonSummary = {
  id: 'golden-signals-slos',
  trackId: 'sre',
  title: 'Golden Signals, SLOs, Error Budgets & Burn-Rate Alerts',
  summary: 'Read latency, traffic, errors and saturation in Grafana, turn "reliable enough" into an SLO, and page only when the budget burns fast.',
  tier: 'beginner',
  minutes: 40,
  tags: ['golden signals', 'grafana', 'prometheus', 'sli', 'slo', 'sla', 'error budget', 'burn rate', 'alerting'],
  prerequisites: ['cloud-ops/request-path', 'devops/k8s-core'],
  questionCount: 4,
  stage: 4,
  symptoms: ['slo-timeout'],
};

export const cardinalityRetentionSummary: LessonSummary = {
  id: 'cardinality-retention',
  trackId: 'sre',
  title: 'Metrics, Logs, Traces: Cardinality & TSDB Retention',
  summary: 'Pick the right signal, know push from scrape, and keep labels from turning one metric into a million series.',
  tier: 'intermediate',
  minutes: 35,
  tags: ['metrics', 'logs', 'traces', 'opentelemetry', 'otel', 'push', 'scrape', 'cardinality', 'tsdb', 'retention'],
  prerequisites: ['sre/golden-signals-slos'],
  questionCount: 4,
  stage: 4,
  symptoms: ['cost-leak', 'slo-timeout'],
};

export const incidentPostmortemsSummary: LessonSummary = {
  id: 'incident-postmortems',
  trackId: 'sre',
  title: 'Runbooks, Blameless Postmortems, Capacity & Chaos',
  summary: 'Write runbooks people can follow at 3 AM, learn from outages without blame, and find limits before customers do.',
  tier: 'production',
  minutes: 35,
  tags: ['runbook', 'postmortem', 'blameless', 'contributing factors', 'action items', 'capacity planning', 'load test', 'chaos', 'game day'],
  prerequisites: ['sre/golden-signals-slos', 'databases/replication-pitr'],
  questionCount: 4,
  stage: 6,
  symptoms: ['slo-timeout', 'bad-deploy'],
};

export const incidentCommandSummary: LessonSummary = {
  id: 'incident-command',
  trackId: 'sre',
  title: 'Solo Incident Command & Disaster Recovery from Zero',
  summary: 'Handle a 3 AM outage alone: mitigate first, hold risky changes, communicate, then rebuild the control plane in a safe order.',
  tier: 'production',
  minutes: 40,
  tags: ['incident command', 'mitigation', 'rollback', 'disaster recovery', 'bootstrap', 'argo cd', 'break-glass', 'status update'],
  prerequisites: ['sre/incident-postmortems', 'devops/helm-gitops', 'devsecops/secrets-bash-ops'],
  questionCount: 4,
  stage: 6,
  symptoms: ['bad-deploy', 'config-reverted'],
};

export const sreLessonIndex: LessonSummary[] = [goldenSignalsSlosSummary, cardinalityRetentionSummary, incidentPostmortemsSummary, incidentCommandSummary];
