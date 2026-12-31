import type { WidgetMeta } from './types';
import {
  DEFAULT_QUERY_PLAN_STATE,
  queryPlanStateSchema,
} from './databases/queryPlanAnalyzer.state';
import * as db from './databases/states';
import * as ops from './devops/states';

/**
 * Every interactive widget, by id. Components are lazy-loaded so each widget is its own chunk.
 * `standaloneTool: true` lists the widget in the Tools Hub. Adding a widget means adding an
 * entry here; no UI code changes.
 */
export const WIDGETS: WidgetMeta[] = [
  {
    id: 'normalization-lab',
    trackId: 'databases',
    title: 'Normalization Lab',
    description:
      'Split a messy orders sheet into tables and watch update, insert and delete anomalies disappear.',
    lessonRef: 'databases/relational-modeling',
    standaloneTool: false,
    stateSchema: db.normalizationStateSchema,
    defaultState: db.DEFAULT_NORMALIZATION_STATE,
    load: () => import('./databases/NormalizationLab'),
  },
  {
    id: 'transaction-timeline',
    trackId: 'databases',
    title: 'Transaction Timeline',
    description:
      'Interleave two checkouts and see lost updates appear or disappear by isolation level.',
    lessonRef: 'databases/acid-transactions',
    standaloneTool: false,
    stateSchema: db.transactionStateSchema,
    defaultState: db.DEFAULT_TRANSACTION_STATE,
    load: () => import('./databases/TransactionTimeline'),
  },
  {
    id: 'query-plan-analyzer',
    trackId: 'databases',
    title: 'Query Plan Analyzer',
    description:
      'See when PostgreSQL picks Seq Scan, Index Scan, Index Only Scan or Bitmap Heap Scan, and why.',
    lessonRef: 'databases/indexes-query-plans',
    standaloneTool: true,
    stateSchema: queryPlanStateSchema,
    defaultState: DEFAULT_QUERY_PLAN_STATE,
    load: () => import('./databases/QueryPlanAnalyzer'),
  },
  {
    id: 'bloat-simulator',
    trackId: 'databases',
    title: 'MVCC Bloat Simulator',
    description:
      'Watch dead row versions pile up when autovacuum is late or blocked by an open transaction.',
    lessonRef: 'databases/mvcc-vacuum-bloat',
    standaloneTool: false,
    stateSchema: db.bloatStateSchema,
    defaultState: db.DEFAULT_BLOAT_STATE,
    load: () => import('./databases/BloatSimulator'),
  },
  {
    id: 'pool-simulator',
    trackId: 'databases',
    title: 'PgBouncer Pool Simulator',
    description:
      'Size app pools, max_connections and PgBouncer so checkout never sees "too many clients".',
    lessonRef: 'databases/connection-pooling',
    standaloneTool: true,
    stateSchema: db.poolStateSchema,
    defaultState: db.DEFAULT_POOL_STATE,
    load: () => import('./databases/PoolSimulator'),
  },
  {
    id: 'rpo-rto-calculator',
    trackId: 'databases',
    title: 'RPO/RTO Calculator',
    description:
      'Work out worst-case data loss and recovery time for failover, PITR and off-site restores.',
    lessonRef: 'databases/replication-pitr',
    standaloneTool: true,
    stateSchema: db.recoveryStateSchema,
    defaultState: db.DEFAULT_RECOVERY_STATE,
    load: () => import('./databases/RpoRtoCalculator'),
  },
  {
    id: 'bucket-lab',
    trackId: 'databases',
    title: 'Bucket Lab',
    description:
      'Upload, overwrite and delete objects with and without versioning, then try to get them back.',
    lessonRef: 'databases/object-storage',
    standaloneTool: false,
    stateSchema: db.bucketStateSchema,
    defaultState: db.DEFAULT_BUCKET_STATE,
    load: () => import('./databases/BucketLab'),
  },
  {
    id: 'cache-simulator',
    trackId: 'databases',
    title: 'Redis Cache Simulator',
    description: 'Tune TTL, memory and eviction policy, and stop a cache stampede on a hot key.',
    lessonRef: 'databases/redis-caching',
    standaloneTool: true,
    stateSchema: db.cacheStateSchema,
    defaultState: db.DEFAULT_CACHE_STATE,
    load: () => import('./databases/CacheSimulator'),
  },
  {
    id: 'linux-sandbox',
    trackId: 'devops',
    title: 'Linux Sandbox',
    description:
      'A simulated shell on app-01: find a port, fix permissions, and make a service restart itself.',
    lessonRef: 'devops/linux-fundamentals',
    standaloneTool: false,
    stateSchema: ops.linuxStateSchema,
    defaultState: ops.DEFAULT_HISTORY_STATE,
    load: () => import('./devops/LinuxSandbox'),
  },
  {
    id: 'git-graph-lab',
    trackId: 'devops',
    title: 'Git Graph Lab',
    description:
      'Run git commands on a visual commit graph and undo a bad commit without rewriting history.',
    lessonRef: 'devops/git-workflows',
    standaloneTool: false,
    stateSchema: ops.gitStateSchema,
    defaultState: ops.DEFAULT_HISTORY_STATE,
    load: () => import('./devops/GitGraphLab'),
  },
  {
    id: 'dockerfile-optimizer',
    trackId: 'devops',
    title: 'Dockerfile Optimizer',
    description:
      'Edit a Dockerfile and see cache hits, rebuild time, image size and security findings.',
    lessonRef: 'devops/docker-builds',
    standaloneTool: true,
    stateSchema: ops.dockerfileStateSchema,
    defaultState: ops.DEFAULT_DOCKERFILE_STATE,
    load: () => import('./devops/DockerfileOptimizer'),
  },
  {
    id: 'pipeline-builder',
    trackId: 'devops',
    title: 'Pipeline Builder',
    description:
      'Arrange CI/CD stages, check the dependency graph for safety, and run it with injected failures.',
    lessonRef: 'devops/cicd-pipelines',
    standaloneTool: true,
    stateSchema: ops.pipelineStateSchema,
    defaultState: ops.DEFAULT_PIPELINE_STATE,
    load: () => import('./devops/PipelineBuilder'),
  },
  {
    id: 'cluster-visualizer',
    trackId: 'devops',
    title: 'Cluster Visualizer',
    description:
      'Edit a Deployment, Service and Ingress and watch Kubernetes reconcile pods and route a request.',
    lessonRef: 'devops/k8s-core',
    standaloneTool: false,
    stateSchema: ops.clusterStateSchema,
    defaultState: ops.DEFAULT_CLUSTER_STATE,
    load: () => import('./devops/ClusterVisualizer'),
  },
  {
    id: 'scaling-lab',
    trackId: 'devops',
    title: 'Scaling & Disruption Lab',
    description:
      'Autoscale through a flash sale, drain a node against a PodDisruptionBudget, and see how config reaches pods.',
    lessonRef: 'devops/k8s-config-scaling',
    standaloneTool: false,
    stateSchema: ops.scalingStateSchema,
    defaultState: ops.DEFAULT_SCALING_STATE,
    load: () => import('./devops/ScalingLab'),
  },
  {
    id: 'gitops-simulator',
    trackId: 'devops',
    title: 'GitOps Drift Simulator',
    description:
      'Render Helm values, make a manual change in the cluster, and see how sync policies react.',
    lessonRef: 'devops/helm-gitops',
    standaloneTool: false,
    stateSchema: ops.gitopsStateSchema,
    defaultState: ops.DEFAULT_GITOPS_STATE,
    load: () => import('./devops/GitOpsSimulator'),
  },
  {
    id: 'rollout-simulator',
    trackId: 'devops',
    title: 'Rollout Simulator',
    description:
      'Ship a bad release with canary, blue-green or big-bang and compare how many users it hurts.',
    lessonRef: 'devops/progressive-rollouts',
    standaloneTool: true,
    stateSchema: ops.rolloutStateSchema,
    defaultState: ops.DEFAULT_ROLLOUT_STATE,
    load: () => import('./devops/RolloutSimulator'),
  },
];
