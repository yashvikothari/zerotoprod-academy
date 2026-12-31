import type { LessonRef, TrackId } from './schema';

export interface ExamOption {
  id: string;
  text: string;
}

/** One scenario question. `study` points at the lesson (and optionally a mini-lab) that teaches it. */
export interface ExamQuestion {
  id: string;
  trackId: TrackId;
  scenario: string;
  options: ExamOption[];
  correct: string;
  explanation: string;
  study: LessonRef;
  labId?: string;
}

const q = (x: ExamQuestion) => x;

/** The Production Readiness Diagnostic: 3 ShopStack scenarios per track, 18 in total. */
export const EXAM_QUESTIONS: ExamQuestion[] = [
  // Databases
  q({
    id: 'db-lock-storm',
    trackId: 'databases',
    scenario: 'At 02:00 checkout writes hang. pg_stat_activity shows one session "idle in transaction" for 40 minutes and 300 sessions waiting on its row lock. The database is a single-node primary. What do you do first?',
    options: [
      { id: 'a', text: 'Restart Postgres to clear every lock at once.' },
      { id: 'b', text: 'Terminate only the idle-in-transaction blocker with pg_terminate_backend, then set idle_in_transaction_session_timeout.' },
      { id: 'c', text: 'Raise max_connections so the waiting sessions can get in.' },
    ],
    correct: 'b',
    explanation: 'One blocker holds the queue. Ending just that session releases the lock without the outage and crash-recovery risk of restarting the only primary. More connections only lengthen the queue.',
    study: 'databases/connection-pooling',
    labId: 'lab-a-lock-storm',
  }),
  q({
    id: 'db-seq-scan',
    trackId: 'databases',
    scenario: 'The order history page takes 4 s. EXPLAIN ANALYZE shows a Seq Scan on orders (8 million rows) filtering by customer_id and sorting by created_at. What is the best fix?',
    options: [
      { id: 'a', text: 'A composite index on (customer_id, created_at).' },
      { id: 'b', text: 'An index on created_at only.' },
      { id: 'c', text: 'Run VACUUM FULL on orders.' },
    ],
    correct: 'a',
    explanation: 'The query filters by customer_id and orders by created_at. A composite index with the equality column first serves both the filter and the sort.',
    study: 'databases/indexes-query-plans',
  }),
  q({
    id: 'db-pitr',
    trackId: 'databases',
    scenario: 'A bad migration dropped order_items at 14:02. You have a nightly base backup from 01:00 and continuous WAL archiving. How do you get the data back with the least loss?',
    options: [
      { id: 'a', text: 'Restore the 01:00 backup and accept 13 hours of loss.' },
      { id: 'b', text: 'Restore the base backup and replay WAL to 14:01 (point-in-time recovery) into a new instance, then copy the table back.' },
      { id: 'c', text: 'Promote the streaming replica; it still has the table.' },
    ],
    correct: 'b',
    explanation: 'PITR replays WAL to just before the mistake. A replica applies the DROP within seconds, so it lost the table too.',
    study: 'databases/replication-pitr',
  }),
  // DevOps
  q({
    id: 'devops-oom',
    trackId: 'devops',
    scenario: 'catalog-svc pods restart every few minutes. kubectl describe shows "Last State: Terminated, Reason: OOMKilled, Exit Code: 137". What does this tell you?',
    options: [
      { id: 'a', text: 'The container exceeded its memory limit and the kernel killed it; check memory usage against limits.' },
      { id: 'b', text: 'The readiness probe failed.' },
      { id: 'c', text: 'CPU throttling is too high.' },
    ],
    correct: 'a',
    explanation: 'Exit code 137 with OOMKilled means the memory limit was hit. CPU over its limit is throttled, not killed; a failing readiness probe removes the pod from the Service without restarting it.',
    study: 'devops/k8s-config-scaling',
    labId: 'lab-b-oom-pvc',
  }),
  q({
    id: 'devops-gitops-drift',
    trackId: 'devops',
    scenario: 'You scaled payments-svc to 6 replicas with kubectl during a sale. Ten minutes later it is back at 3. Why?',
    options: [
      { id: 'a', text: 'The HPA crashed.' },
      { id: 'b', text: 'Argo CD self-heal reconciled the Deployment back to the 3 replicas declared in Git.' },
      { id: 'c', text: 'Kubernetes limits manual scaling to 10 minutes.' },
    ],
    correct: 'b',
    explanation: 'With GitOps self-heal, Git is the source of truth and manual changes are reverted. Change the value in Git, or let an HPA own the replica count.',
    study: 'devops/helm-gitops',
  }),
  q({
    id: 'devops-readiness',
    trackId: 'devops',
    scenario: 'During every rollout, customers see a burst of 502s for about 20 seconds while new pods start. What is the most likely missing piece?',
    options: [
      { id: 'a', text: 'A readiness probe, so new pods get traffic only once the app can serve it.' },
      { id: 'b', text: 'A bigger CPU limit.' },
      { id: 'c', text: 'More replicas in the old ReplicaSet.' },
    ],
    correct: 'a',
    explanation: 'Without a readiness probe, a pod receives traffic as soon as its container starts, before the app listens. The probe holds traffic until it passes.',
    study: 'devops/k8s-core',
  }),
  // Cloud Ops
  q({
    id: 'cloudops-nat',
    trackId: 'cloud-ops',
    scenario: 'After a route-table clean-up, browsing works but every checkout times out calling the card processor. Pods run in a private subnet. What broke?',
    options: [
      { id: 'a', text: 'DNS for the storefront.' },
      { id: 'b', text: 'The private subnet lost its default route to the NAT gateway, so outbound calls cannot leave.' },
      { id: 'c', text: 'The TLS certificate on the load balancer.' },
    ],
    correct: 'b',
    explanation: 'Inbound traffic still arrives through the edge, but outbound calls from private subnets need the 0.0.0.0/0 route to the NAT gateway.',
    study: 'cloud-ops/vpc-cidr',
  }),
  q({
    id: 'cloudops-acme',
    trackId: 'cloud-ops',
    scenario: 'You need a wildcard certificate for *.shopstack.example on an internal Traefik that the internet cannot reach. Which ACME challenge works?',
    options: [
      { id: 'a', text: 'HTTP-01' },
      { id: 'b', text: 'DNS-01, which proves control with a TXT record' },
      { id: 'c', text: 'TLS-ALPN-01' },
    ],
    correct: 'b',
    explanation: 'Wildcards require DNS-01, and DNS-01 does not need the server to be reachable from the internet.',
    study: 'cloud-ops/request-path',
  }),
  q({
    id: 'cloudops-drift',
    trackId: 'cloud-ops',
    scenario: 'You hand-edited a Traefik route on edge-01 to fix a 404. Every morning it is broken again. What is the lasting fix?',
    options: [
      { id: 'a', text: 'Make the file immutable with chattr +i.' },
      { id: 'b', text: 'Put the fix in the Ansible template in Git, preview with --check --diff, and let the nightly run apply it.' },
      { id: 'c', text: 'Turn off the nightly Ansible run.' },
    ],
    correct: 'b',
    explanation: 'Ansible reconciles the server to the declared state each night, reverting hand edits. Fix the source so the reconcile applies your change.',
    study: 'cloud-ops/traefik-ansible',
  }),
  // DevSecOps
  q({
    id: 'devsecops-leak',
    trackId: 'devsecops',
    scenario: 'A database password was committed to values-prod.yaml last week. What must happen?',
    options: [
      { id: 'a', text: 'Delete the line and commit "remove secret".' },
      { id: 'b', text: 'Rotate the credential, revoke the old one, then move the value to a vault-backed Secret reference.' },
      { id: 'c', text: 'Make the repository private.' },
    ],
    correct: 'b',
    explanation: 'Git history and every clone keep the old value. Only rotation makes the leaked value useless.',
    study: 'devsecops/secrets-bash-ops',
    labId: 'lab-d-backup-secrets',
  }),
  q({
    id: 'devsecops-token',
    trackId: 'devsecops',
    scenario: 'CI deploys with a long-lived cluster-admin kubeconfig stored as a CI variable. What reduces the damage if it leaks?',
    options: [
      { id: 'a', text: 'OIDC federation for a 15-minute credential that can only update Deployments in one namespace.' },
      { id: 'b', text: 'Masking the variable in logs.' },
      { id: 'c', text: 'Rotating it once a year.' },
    ],
    correct: 'a',
    explanation: 'Short lifetime and narrow scope shrink the blast radius. Masking hides the value but a stolen copy still controls the whole cluster.',
    study: 'devsecops/shift-left-gates',
  }),
  q({
    id: 'devsecops-pin',
    trackId: 'devsecops',
    scenario: 'The Dockerfile uses FROM node:latest. A rebuild with no code change breaks production. What prevents this?',
    options: [
      { id: 'a', text: 'Pin the base image by digest and bump it through reviewed PRs.' },
      { id: 'b', text: 'Rebuild less often.' },
      { id: 'c', text: 'Run the container as root so native modules load.' },
    ],
    correct: 'a',
    explanation: 'A digest always means the same bytes, so builds are reproducible and upgrades become deliberate, reviewed changes.',
    study: 'devsecops/container-supply-chain',
  }),
  // Cloud Security
  q({
    id: 'cloudsec-wildcard',
    trackId: 'cloud-security',
    scenario: 'orders-svc has storage:* on *. Ninety days of logs show only PutObject and GetObject on assets/invoices/. What should its policy be?',
    options: [
      { id: 'a', text: 'Keep the wildcard; it works.' },
      { id: 'b', text: 'PutObject and GetObject on assets/invoices/ only.' },
      { id: 'c', text: 'storage:* on assets/*.' },
    ],
    correct: 'b',
    explanation: 'Least privilege grants exactly what is used. The wildcard also allowed policy changes and deletes that an attacker could use.',
    study: 'cloud-security/iam-least-privilege',
  }),
  q({
    id: 'cloudsec-chain',
    trackId: 'cloud-security',
    scenario: 'The audit log shows: console login without MFA from a new IP, then CreateAccessKey, then PutBucketPolicy making invoices public. What is your first step?',
    options: [
      { id: 'a', text: 'Delete the bucket.' },
      { id: 'b', text: 'Disable the user, revoke the new key and sessions, and revert the bucket policy.' },
      { id: 'c', text: 'Reboot the Kubernetes nodes.' },
    ],
    correct: 'b',
    explanation: 'Contain the actor and stop the leak while keeping evidence. Deleting the bucket destroys data and evidence.',
    study: 'cloud-security/detection-log-triage',
  }),
  q({
    id: 'cloudsec-ufw',
    trackId: 'cloud-security',
    scenario: 'Over SSH you run: ufw default deny incoming, ufw allow 443/tcp, ufw enable. What happens?',
    options: [
      { id: 'a', text: 'Nothing changes for SSH.' },
      { id: 'b', text: 'Your SSH session is cut off because port 22 was never allowed.' },
      { id: 'c', text: 'UFW refuses to enable without an SSH rule.' },
    ],
    correct: 'b',
    explanation: 'Default deny applies as soon as UFW is enabled. Add the SSH allow rule, ideally from the bastion only, before enabling.',
    study: 'cloud-security/ssh-firewall-trust',
  }),
  // SRE
  q({
    id: 'sre-burn',
    trackId: 'sre',
    scenario: 'Checkout has a 99.9% SLO over 30 days. In the last hour 1.44% of requests failed, and 1.5% in the last 5 minutes. What should happen?',
    options: [
      { id: 'a', text: 'Nothing; 1.44% is small.' },
      { id: 'b', text: 'Page on-call: both windows are above a 14.4x burn rate.' },
      { id: 'c', text: 'Open a ticket for next week.' },
    ],
    correct: 'b',
    explanation: '1.44% / 0.1% = 14.4x, which spends 2% of the monthly budget per hour. Fast burn in both windows pages.',
    study: 'sre/golden-signals-slos',
  }),
  q({
    id: 'sre-cardinality',
    trackId: 'sre',
    scenario: 'After a deploy, Prometheus is OOM-killed every 20 minutes. The deploy added a user_id label to http_requests_total. What is going on?',
    options: [
      { id: 'a', text: 'Scrape interval too short.' },
      { id: 'b', text: 'Cardinality explosion: each user creates new series. Remove the label and drop those series.' },
      { id: 'c', text: 'Retention is too long.' },
    ],
    correct: 'b',
    explanation: 'Each unique label combination is a series. Unbounded IDs as labels explode memory. Put them in logs or traces instead.',
    study: 'sre/cardinality-retention',
  }),
  q({
    id: 'sre-solo',
    trackId: 'sre',
    scenario: '03:00, alone on call: 5xx started with the payments-svc v2.4.0 deploy, and the VM running Argo CD is dead. What is the right order?',
    options: [
      { id: 'a', text: 'Rebuild Argo CD first, then let it roll back.' },
      { id: 'b', text: 'Roll back with break-glass kubectl, hold risky changes, then rebuild Argo CD with sync off and pin the rollback in Git before syncing.' },
      { id: 'c', text: 'Run the schema down migration, then roll back the app.' },
    ],
    correct: 'b',
    explanation: 'Mitigate first with the fastest reversible action. Rebuild the controller only once impact stops, and make Git match the fix before it syncs.',
    study: 'sre/incident-command',
    labId: 'lab-e-control-plane',
  }),
];
