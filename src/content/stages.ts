import type { StageNumber, SymptomId } from './schema';

export interface StageMeta {
  stage: StageNumber;
  title: string;
  goal: string;
  topics: string[];
}

/** The vendor-agnostic beginner ladder. Lessons and labs declare their stage; this is only the framing. */
export const STAGES: StageMeta[] = [
  {
    stage: 1,
    title: 'Foundation',
    goal: 'Get around a Linux server, read its logs, follow one request across the network, and keep work safe in Git.',
    topics: ['Linux, SSH and logs', 'Networking: DNS, TLS, ports, load balancers', 'Subnets and CIDR', 'Git'],
  },
  {
    stage: 2,
    title: 'Early Ingress & Drift Guard',
    goal: 'Put Traefik in front of a service with TLS, let Ansible keep servers as declared, and lock down SSH and the firewall.',
    topics: ['Traefik routing and TLS', 'Ansible reconcile and drift', 'SSH keys and UFW firewall hygiene'],
  },
  {
    stage: 3,
    title: 'Containers & GitOps',
    goal: 'Package services as images, run them on Kubernetes, deliver them with CI and GitOps, and gate what reaches production.',
    topics: ['Docker', 'Kubernetes: pods, services, probes, kubectl logs/describe', 'Helm and Argo CD', 'CI pipelines and security gates'],
  },
  {
    stage: 4,
    title: 'Parallel Telemetry & Data',
    goal: 'Read dashboards and SLOs, and learn the SQL, indexing and backup basics behind ShopStack data.',
    topics: ['Reading Prometheus and Grafana', 'SLOs and cardinality', 'Basic SQL and modeling', 'Postgres backups and object storage'],
  },
  {
    stage: 5,
    title: 'Deep Internals & Scale',
    goal: 'Debug what breaks under load: Postgres locks and connections, Kubernetes limits and volumes, caches, sessions and queues.',
    topics: ['Postgres locks, slow queries, PgBouncer, PITR', 'Kubernetes limits, OOM, PVCs, node failure', 'Redis, auth sessions and event pipelines', 'Cost leaks at scale'],
  },
  {
    stage: 6,
    title: 'Hardening & Survival',
    goal: 'Protect secrets and access, script reliable operations, recover from zero, and run an incident alone.',
    topics: ['Secrets and least privilege', 'Bash for backups and automation', 'Detection and log triage', 'Disaster recovery and solo incident command'],
  },
];

export interface SymptomMeta {
  id: SymptomId;
  label: string;
  hint: string;
}

export const SYMPTOMS: SymptomMeta[] = [
  { id: 'pod-oom-restarts', label: 'Pod OOM / restarts', hint: 'CrashLoopBackOff, exit code 137, pods restarting' },
  { id: 'db-locks', label: 'DB locks', hint: 'Writes stall, lock waits, too many connections' },
  { id: '502-tls', label: '502 / TLS', hint: 'Bad gateway, certificate errors, connection refused' },
  { id: 'config-reverted', label: 'Config reverted', hint: 'A manual change keeps coming back' },
  { id: 'cost-leak', label: 'Cost leak', hint: 'The bill grows but traffic does not' },
  { id: 'slo-timeout', label: 'SLO / timeouts', hint: 'Latency high, error budget burning' },
  { id: 'secret-leak', label: 'Secret leak', hint: 'Credentials in Git, images or logs' },
  { id: 'bad-deploy', label: 'Bad deploy', hint: 'Errors started right after a release' },
];

export function getStage(n: number): StageMeta | undefined {
  return STAGES.find((s) => s.stage === n);
}
