import type { LessonSummary } from '../../schema';

/** Eagerly loaded lesson summaries for the DevOps track, in teaching order. */
export const linuxFundamentalsSummary: LessonSummary = {
  id: 'linux-fundamentals',
  trackId: 'devops',
  title: 'Linux Fundamentals: Processes, Ports, Permissions, systemd',
  summary:
    'Find what is listening on a port, fix "permission denied", and make a service restart itself when it crashes.',
  tier: 'beginner',
  minutes: 40,
  tags: ['linux', 'shell', 'process', 'port', 'permissions', 'chmod', 'systemd', 'journalctl'],
  prerequisites: [],
  questionCount: 4,
  stage: 1,
  symptoms: ['502-tls'],
};

export const gitWorkflowsSummary: LessonSummary = {
  id: 'git-workflows',
  trackId: 'devops',
  title: 'Git Workflows & Safe Reverts',
  summary:
    'Branches, merges and rebases as a graph, and how to undo a bad commit on main without breaking your teammates.',
  tier: 'beginner',
  minutes: 30,
  tags: ['git', 'branch', 'merge', 'rebase', 'revert', 'reset', 'force push'],
  prerequisites: ['devops/linux-fundamentals'],
  questionCount: 4,
  stage: 1,
  symptoms: ['bad-deploy'],
};

export const dockerBuildsSummary: LessonSummary = {
  id: 'docker-builds',
  trackId: 'devops',
  title: 'Docker Multi-Stage Builds & Layer Caching',
  summary:
    'Make catalog-svc rebuild in seconds instead of minutes, ship a 200 MB image instead of 1.5 GB, and keep secrets out of it.',
  tier: 'intermediate',
  minutes: 35,
  tags: ['docker', 'container', 'image', 'layer', 'cache', 'multi-stage', 'dockerfile'],
  prerequisites: ['devops/linux-fundamentals'],
  questionCount: 4,
  stage: 3,
  symptoms: ['secret-leak'],
};

export const cicdPipelinesSummary: LessonSummary = {
  id: 'cicd-pipelines',
  trackId: 'devops',
  title: 'CI/CD Pipelines',
  summary:
    'Turn every commit into a tested, scanned, deployable image, with gates that keep broken code out of production.',
  tier: 'intermediate',
  minutes: 30,
  tags: ['ci', 'cd', 'pipeline', 'dag', 'tests', 'deploy', 'approval'],
  prerequisites: ['devops/git-workflows', 'devops/docker-builds'],
  questionCount: 4,
  stage: 3,
  symptoms: ['bad-deploy'],
};

export const k8sCoreSummary: LessonSummary = {
  id: 'k8s-core',
  trackId: 'devops',
  title: 'Kubernetes Primitives I: Pods, Deployments, Services, Ingress',
  summary:
    'Describe what you want, let controllers make it so, and trace a request from the internet to a pod.',
  tier: 'intermediate',
  minutes: 40,
  tags: ['kubernetes', 'pod', 'deployment', 'service', 'ingress', 'labels', 'selector'],
  prerequisites: ['devops/docker-builds'],
  questionCount: 4,
  stage: 3,
  symptoms: ['502-tls', 'pod-oom-restarts'],
};

export const k8sConfigScalingSummary: LessonSummary = {
  id: 'k8s-config-scaling',
  trackId: 'devops',
  title: 'Kubernetes Primitives II: ConfigMaps, Secrets, HPA, PDB',
  summary:
    'Inject configuration safely, autoscale through a flash sale, and drain nodes without dropping traffic.',
  tier: 'production',
  minutes: 40,
  tags: ['kubernetes', 'configmap', 'secret', 'hpa', 'autoscaling', 'pdb', 'drain'],
  prerequisites: ['devops/k8s-core'],
  questionCount: 4,
  stage: 3,
  symptoms: ['pod-oom-restarts', 'slo-timeout'],
};

export const helmGitopsSummary: LessonSummary = {
  id: 'helm-gitops',
  trackId: 'devops',
  title: 'Helm & GitOps Reconciliation',
  summary:
    'Template manifests with Helm, let a controller keep the cluster equal to Git, and decide what happens to manual changes.',
  tier: 'production',
  minutes: 35,
  tags: ['helm', 'gitops', 'argo cd', 'flux', 'drift', 'sync', 'prune'],
  prerequisites: ['devops/k8s-core', 'devops/cicd-pipelines'],
  questionCount: 4,
  stage: 3,
  symptoms: ['config-reverted'],
};

export const progressiveRolloutsSummary: LessonSummary = {
  id: 'progressive-rollouts',
  trackId: 'devops',
  title: 'Blue-Green & Canary Rollouts',
  summary:
    'Release to 5% of users first, let metrics decide, and roll back automatically before most customers notice.',
  tier: 'production',
  minutes: 35,
  tags: ['canary', 'blue-green', 'rollout', 'rollback', 'progressive delivery', 'analysis'],
  prerequisites: ['devops/k8s-config-scaling', 'devops/cicd-pipelines'],
  questionCount: 4,
  stage: 3,
  symptoms: ['bad-deploy', 'slo-timeout'],
};

export const devopsLessonIndex: LessonSummary[] = [
  linuxFundamentalsSummary,
  gitWorkflowsSummary,
  dockerBuildsSummary,
  cicdPipelinesSummary,
  k8sCoreSummary,
  k8sConfigScalingSummary,
  helmGitopsSummary,
  progressiveRolloutsSummary,
];
