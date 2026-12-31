import type { GlossaryTerm } from '../schema';

const t = (term: Omit<GlossaryTerm, 'trackIds'>): GlossaryTerm => ({
  ...term,
  trackIds: ['devops'],
});

export const devopsGlossary: GlossaryTerm[] = [
  // 2.1 Linux
  t({
    id: 'process',
    term: 'Process and PID',
    aliases: ['pid', 'ps', 'daemon'],
    definition:
      'A running program, identified by a process ID (PID) and running as a user. Services are long-running processes that start at boot.',
    example: 'cart-svc runs as user cart with its own PID.',
    related: ['signal', 'systemd'],
  }),
  t({
    id: 'network-port',
    term: 'Port and listening socket',
    aliases: ['port', 'socket', 'ss', 'netstat', 'address already in use'],
    definition:
      'A number from 1 to 65535 that, together with an IP address, identifies where a program accepts connections. Only one process can listen on a given address and port, so a second one fails with "Address already in use".',
    example: 'cart-svc listens on 0.0.0.0:8080; ss -tlnp shows who holds a port.',
    related: ['process'],
  }),
  t({
    id: 'file-permissions',
    term: 'File permissions (rwx, chmod, chown)',
    aliases: ['chmod', 'chown', 'rwx', 'octal mode', '640', 'permission denied'],
    definition:
      'Every file has an owner, a group and read/write/execute bits for owner, group and everyone else, often written as octal like 640. chmod changes the bits and chown changes the owner and group.',
    example:
      'root:cart 640 lets root write and the cart group read a config file, and nobody else.',
    related: ['least-privilege', 'sudo'],
  }),
  t({
    id: 'least-privilege',
    term: 'Least privilege',
    aliases: ['principle of least privilege'],
    definition:
      'Give each user, service or credential only the access it needs, and nothing more. When something is compromised, the damage stays small.',
    related: ['file-permissions'],
  }),
  t({
    id: 'sudo',
    term: 'sudo and root',
    aliases: ['root', 'superuser'],
    definition:
      'root is the all-powerful administrator account. sudo runs a single command as root, so you are only all-powerful for that command and it is logged.',
    related: ['file-permissions'],
  }),
  t({
    id: 'signal',
    term: 'Signals (SIGTERM, SIGKILL)',
    aliases: ['kill', 'kill -9', 'sigterm', 'sigkill'],
    definition:
      'Messages the kernel delivers to a process. SIGTERM (kill) asks it to shut down cleanly; SIGKILL (kill -9) ends it immediately with no chance to clean up.',
    related: ['process', 'systemd-restart'],
  }),
  t({
    id: 'systemd',
    term: 'systemd and unit files',
    aliases: ['systemctl', 'unit', 'service unit', 'drop-in'],
    definition:
      'The service manager that starts, stops and supervises services on most Linux systems. Each service is described by a unit file, and drop-in files in name.service.d/ override parts of it.',
    related: ['systemd-restart', 'daemon-reload', 'journald'],
  }),
  t({
    id: 'systemd-restart',
    term: 'Restart= policy',
    aliases: ['restart=on-failure', 'restart=always'],
    definition:
      'The systemd setting that decides whether a service is started again after it stops. on-failure restarts it after crashes and kills, but not after a clean stop.',
    related: ['systemd', 'signal'],
  }),
  t({
    id: 'daemon-reload',
    term: 'systemctl daemon-reload',
    aliases: ['daemon-reload'],
    definition:
      'Tells systemd to re-read unit files from disk. Edits to unit files do nothing until you run it.',
    related: ['systemd'],
  }),
  t({
    id: 'journald',
    term: 'journalctl (systemd journal)',
    aliases: ['journal', 'logs', 'journalctl -u'],
    definition:
      'systemd collects the output of every service in a journal. journalctl -u cart-svc shows that service’s recent log lines, which is the first place to look when it fails to start.',
    related: ['systemd'],
  }),

  // 2.2 Git
  t({
    id: 'git-commit',
    term: 'Commit',
    aliases: ['commit', 'sha', 'commit id'],
    definition:
      'A saved snapshot of the project with a message, an author and a pointer to its parent commit. Commits form a graph that is the project’s history.',
    related: ['git-branch', 'git-head'],
  }),
  t({
    id: 'git-branch',
    term: 'Branch',
    aliases: ['branch', 'feature branch', 'main'],
    definition:
      'A movable name that points at a commit. Making a new commit on a branch moves the name forward.',
    related: ['git-commit', 'git-merge', 'remote-tracking-branch'],
  }),
  t({
    id: 'git-head',
    term: 'HEAD',
    aliases: ['detached head'],
    definition:
      'Git’s pointer to what you have checked out, usually a branch. New commits go wherever HEAD points.',
    related: ['git-branch'],
  }),
  t({
    id: 'remote-tracking-branch',
    term: 'origin/main (remote-tracking branch)',
    aliases: ['origin', 'remote', 'push', 'pull'],
    definition:
      'Your local record of where a branch is on the shared remote. Once commits are on origin/main, teammates may have them, so they are shared history.',
    related: ['force-push', 'git-branch'],
  }),
  t({
    id: 'git-merge',
    term: 'Merge',
    aliases: ['merge commit', 'fast-forward', '--no-ff'],
    definition:
      'Combining another branch into the current one. If the current branch has no new commits, git just moves it forward (fast-forward); otherwise it creates a merge commit with two parents.',
    related: ['git-rebase'],
  }),
  t({
    id: 'git-rebase',
    term: 'Rebase',
    aliases: ['rebase', 'replay commits'],
    definition:
      'Replaying your commits on top of another branch to get a straight history. The replayed commits get new ids, so never rebase commits others already have.',
    related: ['git-merge', 'force-push'],
  }),
  t({
    id: 'git-revert',
    term: 'git revert',
    aliases: ['revert', 'revert commit'],
    definition:
      'Creates a new commit that undoes the changes of an earlier one. History is kept intact, so it is the safe way to undo something on a shared branch.',
    related: ['git-reset'],
  }),
  t({
    id: 'git-reset',
    term: 'git reset (soft, mixed, hard)',
    aliases: ['reset', 'reset --hard', 'reset --soft'],
    definition:
      'Moves the current branch back to an earlier commit. --soft keeps the changes staged, --mixed keeps them unstaged, and --hard throws them away.',
    related: ['git-revert', 'force-push'],
  }),
  t({
    id: 'force-push',
    term: 'Force push',
    aliases: ['push --force', '--force-with-lease', 'non-fast-forward'],
    definition:
      'Overwriting a remote branch with history that does not contain what is already there. On a shared branch it deletes commits from under your teammates.',
    related: ['remote-tracking-branch', 'git-reset'],
  }),

  // 2.3 Docker
  t({
    id: 'container-image',
    term: 'Container image',
    aliases: ['docker image', 'image', 'oci image'],
    definition:
      'A packaged file system plus metadata (command, user, ports) that a container starts from. The same image runs the same way on a laptop, in CI and in production.',
    related: ['image-layer', 'base-image'],
  }),
  t({
    id: 'base-image',
    term: 'Base image and tag',
    aliases: ['from', 'tag', 'latest', 'digest', 'alpine', 'slim'],
    definition:
      'The image named in FROM that yours builds on, such as node:20-alpine. The :latest tag can change at any time, so pin a version or a digest.',
    related: ['container-image'],
  }),
  t({
    id: 'image-layer',
    term: 'Image layer',
    aliases: ['layer'],
    definition:
      'Each Dockerfile instruction that changes files adds a read-only layer on top of the previous ones. Deleting a file in a later layer hides it but does not make the image smaller.',
    related: ['build-cache', 'container-image'],
  }),
  t({
    id: 'build-cache',
    term: 'Build cache',
    aliases: ['layer cache', 'cache hit', 'cache miss'],
    definition:
      'Docker reuses a layer if the instruction and its inputs are unchanged. After the first miss, every later layer is rebuilt, so put rarely changing steps first.',
    related: ['image-layer'],
  }),
  t({
    id: 'multi-stage-build',
    term: 'Multi-stage build',
    aliases: ['multi-stage', 'build stage', 'copy --from'],
    definition:
      'A Dockerfile with several FROM stages, where later stages copy only the files they need from earlier ones. Compilers and dev dependencies stay in the build stage and never ship.',
    related: ['container-image'],
  }),
  t({
    id: 'dockerignore',
    term: '.dockerignore',
    aliases: ['build context'],
    definition:
      'A file listing paths Docker must not send into the build, such as node_modules, .git and .env. Without it, copying the whole folder can put secrets and gigabytes of junk into the image.',
    related: ['build-secret'],
  }),
  t({
    id: 'build-secret',
    term: 'Build secret',
    aliases: ['--mount=type=secret', 'secret mount'],
    definition:
      'A credential mounted into a single RUN step during the build and never written to a layer. Secrets passed with ENV or ARG end up readable in the image history.',
    related: ['dockerignore'],
  }),
  t({
    id: 'non-root-container',
    term: 'Non-root container (USER)',
    aliases: ['user', 'runs as root'],
    definition:
      'The USER instruction makes the container’s process run as an unprivileged user. If an attacker breaks in, they do not start as root.',
    related: ['least-privilege'],
  }),

  // 2.4 CI/CD
  t({
    id: 'ci',
    term: 'Continuous integration (CI)',
    aliases: ['ci', 'build pipeline'],
    definition:
      'Automatically building and testing every change as soon as it is pushed. Problems are found minutes after they are written, not weeks later.',
    related: ['cd', 'pipeline-dag'],
  }),
  t({
    id: 'cd',
    term: 'Continuous delivery and deployment (CD)',
    aliases: ['cd', 'continuous deployment', 'release pipeline'],
    definition:
      'Keeping every tested change ready to release (delivery), or releasing it automatically (deployment). Small, frequent releases are easier to check and to roll back.',
    related: ['ci', 'deployment-gate'],
  }),
  t({
    id: 'pipeline-dag',
    term: 'Pipeline as a DAG',
    aliases: ['dag', 'stage', 'job', 'needs', 'depends on'],
    definition:
      'A pipeline is a set of stages connected by "runs after" arrows with no loops (a directed acyclic graph). Stages without a path between them can run in parallel.',
    related: ['critical-path'],
  }),
  t({
    id: 'critical-path',
    term: 'Critical path',
    aliases: ['longest path', 'wall-clock time'],
    definition:
      'The longest chain of dependent stages in a pipeline. It sets the total time, so speeding up anything off that chain does not help.',
    related: ['pipeline-dag'],
  }),
  t({
    id: 'build-artifact',
    term: 'Build artifact',
    aliases: ['artifact', 'image tag', 'build once'],
    definition:
      'The output of a build, such as a container image tagged with the commit id. Build it once and promote the same artifact through staging and production.',
    related: ['container-image', 'cd'],
  }),
  t({
    id: 'deployment-gate',
    term: 'Deployment gate',
    aliases: ['approval', 'manual approval', 'smoke test', 'gate'],
    definition:
      'A check that must pass before a deploy proceeds, such as tests, a vulnerability scan, a smoke test on staging or a human approval. Gates turn "please remember to" into "cannot skip".',
    related: ['cd'],
  }),

  // 2.5 Kubernetes core
  t({
    id: 'kubernetes',
    term: 'Kubernetes',
    aliases: ['k8s', 'cluster', 'node', 'kubectl'],
    definition:
      'A system that runs containers across a group of machines (nodes) and keeps them running. You describe what you want in manifests; controllers work continuously to make it true.',
    related: ['reconciliation', 'k8s-pod'],
  }),
  t({
    id: 'reconciliation',
    term: 'Reconciliation loop',
    aliases: ['controller', 'desired state', 'actual state', 'declarative'],
    definition:
      'A controller repeatedly compares desired state (what you declared) with actual state (what is running) and acts to close the gap. Delete a pod and the loop simply creates another.',
    related: ['k8s-deployment', 'gitops'],
  }),
  t({
    id: 'k8s-pod',
    term: 'Pod',
    aliases: ['pod', 'pods', 'pending', 'imagepullbackoff'],
    definition:
      'The smallest unit Kubernetes runs: one or more containers sharing an IP address. Pods are disposable and get a new IP when replaced.',
    related: ['k8s-deployment', 'k8s-service'],
  }),
  t({
    id: 'k8s-deployment',
    term: 'Deployment and ReplicaSet',
    aliases: ['deployment', 'replicaset', 'replicas', 'rolling update'],
    definition:
      'A Deployment declares how many identical pods to run from a template. It manages ReplicaSets and replaces pods gradually (a rolling update) when the template changes.',
    related: ['k8s-pod', 'reconciliation'],
  }),
  t({
    id: 'label-selector',
    term: 'Labels and selectors',
    aliases: ['label', 'selector', 'matchlabels'],
    definition:
      'Labels are key=value tags on objects, such as app=catalog. A selector picks every object with matching labels, which is how Services find their pods.',
    related: ['k8s-service'],
  }),
  t({
    id: 'k8s-service',
    term: 'Service and endpoints',
    aliases: ['service', 'clusterip', 'endpoints', 'targetport'],
    definition:
      'A stable name and virtual IP in front of a changing set of pods chosen by a label selector. Traffic goes to the Ready pods (the endpoints) on the targetPort.',
    related: ['label-selector', 'k8s-ingress', 'readiness-probe'],
  }),
  t({
    id: 'k8s-ingress',
    term: 'Ingress',
    aliases: ['ingress', 'ingress controller', 'host rule', 'path rule'],
    definition:
      'Rules that route outside HTTP requests by host name and path to Services inside the cluster. An ingress controller (a reverse proxy) applies them.',
    example: 'shop.shopstack.example/catalog routes to Service catalog-svc.',
    related: ['k8s-service'],
  }),
  t({
    id: 'readiness-probe',
    term: 'Readiness probe',
    aliases: ['ready', 'liveness probe', 'health check'],
    definition:
      'A check Kubernetes runs against each pod to decide whether it may receive traffic. A pod that is running but not ready is left out of the Service endpoints.',
    related: ['k8s-service'],
  }),
  t({
    id: 'resource-requests',
    term: 'Resource requests and limits',
    aliases: ['requests', 'limits', 'cpu request', 'millicores', 'insufficient cpu'],
    definition:
      'A request is the CPU and memory the scheduler reserves for a container; a limit is the most it may use. If no node has enough unreserved CPU, the pod stays Pending.',
    example: '500m means half a CPU core.',
    related: ['k8s-pod', 'hpa'],
  }),

  // 2.6 Kubernetes config and scaling
  t({
    id: 'configmap',
    term: 'ConfigMap',
    aliases: ['configmap', 'env from configmap', 'mounted config'],
    definition:
      'A Kubernetes object holding non-secret settings as key-value pairs, given to pods as environment variables or files. Environment variables are read only at container start, so changes need a restart.',
    related: ['k8s-secret'],
  }),
  t({
    id: 'k8s-secret',
    term: 'Secret',
    aliases: ['secret', 'base64', 'secretkeyref'],
    definition:
      'A Kubernetes object for sensitive values, delivered to pods like a ConfigMap. Values are only base64-encoded, so anyone who can read the object can read the secret unless RBAC and encryption at rest protect it.',
    related: ['configmap', 'least-privilege'],
  }),
  t({
    id: 'hpa',
    term: 'Horizontal Pod Autoscaler (HPA)',
    aliases: ['hpa', 'autoscaling', 'target utilization'],
    definition:
      'A controller that changes a Deployment’s replica count to keep average CPU (or another metric) near a target. It uses desired = ceil(current x current utilization / target), within min and max limits.',
    related: ['resource-requests', 'stabilization-window'],
  }),
  t({
    id: 'stabilization-window',
    term: 'Stabilization window',
    aliases: ['scale-down delay', 'flapping'],
    definition:
      'How long the HPA waits before scaling down, using the highest recommendation seen in that window (300 seconds by default). It stops replica counts from flapping when traffic is noisy.',
    related: ['hpa'],
  }),
  t({
    id: 'pdb',
    term: 'PodDisruptionBudget (PDB)',
    aliases: ['pdb', 'minavailable', 'maxunavailable', 'eviction'],
    definition:
      'A rule that limits how many pods of an app may be taken down on purpose at once, such as during a node drain. A budget that allows zero disruptions blocks the drain forever.',
    related: ['node-drain'],
  }),
  t({
    id: 'node-drain',
    term: 'Node drain',
    aliases: ['kubectl drain', 'cordon', 'evict'],
    definition:
      'Marking a node unschedulable and evicting its pods so it can be patched or removed. Evictions respect PodDisruptionBudgets.',
    related: ['pdb'],
  }),

  // 2.7 Helm and GitOps
  t({
    id: 'helm',
    term: 'Helm chart',
    aliases: ['helm', 'chart', 'template', 'release'],
    definition:
      'A package of Kubernetes manifest templates plus default values. helm template or helm install renders the templates with your values into real manifests.',
    related: ['helm-values', 'gitops'],
  }),
  t({
    id: 'helm-values',
    term: 'Values files',
    aliases: ['values.yaml', 'values-prod.yaml', 'overrides'],
    definition:
      'YAML files that fill in a chart’s templates. Environment files such as values-prod.yaml override the chart defaults, and later files win.',
    related: ['helm'],
  }),
  t({
    id: 'gitops',
    term: 'GitOps',
    aliases: ['argo cd', 'flux', 'git as source of truth'],
    definition:
      'Keeping the desired state of a cluster in Git and letting a controller in the cluster apply it continuously. You change production by merging a pull request, not by running kubectl.',
    related: ['config-drift', 'reconciliation'],
  }),
  t({
    id: 'config-drift',
    term: 'Drift (OutOfSync)',
    aliases: ['drift', 'outofsync', 'synced', 'manual change'],
    definition:
      'A difference between what Git says and what is actually running, usually from a manual kubectl change. A GitOps controller reports it as OutOfSync.',
    related: ['self-heal', 'gitops'],
  }),
  t({
    id: 'self-heal',
    term: 'Auto-sync, selfHeal and prune',
    aliases: ['selfheal', 'prune', 'auto-sync', 'sync policy', 'automated sync'],
    definition:
      'Sync policy options of a GitOps controller. Auto-sync applies new commits, selfHeal also reverts manual drift, and prune deletes live resources that were removed from Git.',
    related: ['config-drift'],
  }),

  // 2.8 Progressive delivery
  t({
    id: 'progressive-delivery',
    term: 'Progressive delivery',
    aliases: ['progressive rollout', 'automated analysis'],
    definition:
      'Releasing a new version to a small share of traffic first and widening it in steps while metrics stay healthy. A bad release then hurts few users and is rolled back automatically.',
    related: ['canary-release', 'blue-green'],
  }),
  t({
    id: 'canary-release',
    term: 'Canary release',
    aliases: ['canary', 'traffic weight', 'traffic split'],
    definition:
      'Running the new version beside the old one and sending it a growing share of traffic, such as 5%, 25%, 50%, then 100%. Each step waits for metrics to pass before going on.',
    related: ['progressive-delivery', 'automated-rollback'],
  }),
  t({
    id: 'blue-green',
    term: 'Blue-green deployment',
    aliases: ['blue green', 'switch traffic'],
    definition:
      'Running the new version (green) next to the old one (blue) and switching all traffic at once. Rollback is an instant switch back, but it needs double capacity and everyone sees a bad release at once.',
    related: ['canary-release'],
  }),
  t({
    id: 'automated-rollback',
    term: 'Automated rollback',
    aliases: ['rollback', 'abort', 'analysis template'],
    definition:
      'Moving traffic back to the stable version when release metrics break a threshold, without waiting for a human. The thresholds and how many failed checks to allow are set before the release.',
    related: ['canary-release', 'blast-radius'],
  }),
  t({
    id: 'blast-radius',
    term: 'Blast radius',
    aliases: ['impact', 'affected users'],
    definition:
      'How many users or requests a failure reaches before it is contained. Canaries keep it small by limiting exposure while the release is unproven.',
    related: ['canary-release'],
  }),
  t({
    id: 'release-metrics',
    term: 'Error rate and p95 latency',
    aliases: ['error rate', 'p95', 'percentile', 'latency'],
    definition:
      'The share of requests that fail, and the response time that 95% of requests beat. Together they are the usual health signals a rollout is judged on.',
    related: ['automated-rollback'],
  }),
];
