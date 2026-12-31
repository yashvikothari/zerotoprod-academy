/**
 * Persisted input schemas and defaults for the DevOps widgets.
 * Engine imports are type-only so the registry does not pull simulators into the main bundle.
 */
import { z } from 'zod';
import type { Pipeline, StageId } from '../../sim/devops/pipeline';
import type { ClusterSpec } from '../../sim/devops/cluster';
import type { HpaConfig } from '../../sim/devops/hpaPdb';
import type { RolloutConfig } from '../../sim/devops/rollout';

const commandHistory = z.object({ history: z.array(z.string().max(300)).max(200) });
export type HistoryState = z.infer<typeof commandHistory>;

/* 2.1 Linux Sandbox and 2.2 Git Graph Lab: the command history is replayed on load. */
export const linuxStateSchema = commandHistory;
export const gitStateSchema = commandHistory;
export const DEFAULT_HISTORY_STATE: HistoryState = { history: [] };

/* 2.3 Dockerfile Optimizer */
export const dockerfileStateSchema = z.object({
  text: z.string().max(8000),
  scenario: z.enum(['none', 'source', 'deps']),
  dockerignore: z.boolean(),
});
export type DockerfileState = z.infer<typeof dockerfileStateSchema>;
export const DEFAULT_DOCKERFILE_STATE: DockerfileState = {
  text: `FROM node:latest
WORKDIR /app
ENV NPM_TOKEN=EXAMPLE-NOT-A-SECRET-001
COPY . .
RUN npm install
RUN npm run build
EXPOSE 8080
CMD ["node", "dist/server.js"]
`,
  scenario: 'source',
  dockerignore: false,
};

/* 2.4 Pipeline Builder */
const STAGES = [
  'lint',
  'unit-test',
  'integration-test',
  'build-image',
  'image-scan',
  'push-image',
  'deploy-staging',
  'smoke-test',
  'manual-approval',
  'deploy-prod',
] as const;
const stageId = z.enum(STAGES);
export interface PipelineWidgetState {
  stages: Pipeline;
  failing: StageId[];
}
export const pipelineStateSchema: z.ZodType<PipelineWidgetState, z.ZodTypeDef, unknown> = z.object({
  stages: z
    .array(z.object({ id: stageId, needs: z.array(stageId).max(10) }))
    .max(10)
    .refine(
      (s) => new Set(s.map((x) => x.id)).size === s.length,
      'Each stage can appear only once',
    ),
  failing: z.array(stageId).max(10),
});
export const DEFAULT_PIPELINE_STATE: PipelineWidgetState = {
  stages: [
    { id: 'lint', needs: [] },
    { id: 'unit-test', needs: [] },
    { id: 'build-image', needs: [] },
    { id: 'push-image', needs: ['build-image'] },
    { id: 'deploy-staging', needs: ['push-image'] },
    { id: 'deploy-prod', needs: ['push-image'] },
  ],
  failing: [],
};

/* 2.5 Cluster Visualizer */
export const clusterStateSchema: z.ZodType<ClusterSpec, z.ZodTypeDef, unknown> = z.object({
  replicas: z.number().int().min(0).max(10),
  podLabelApp: z.enum(['catalog', 'catalogue']),
  imageTag: z.enum(['v1', 'v2', 'v9-typo']),
  cpuRequestM: z.number().int().min(100).max(2000),
  containerPort: z.number().int().min(1).max(65535),
  serviceSelectorApp: z.enum(['catalog', 'catalogue']),
  serviceTargetPort: z.number().int().min(1).max(65535),
  ingressPath: z.enum(['/catalog', '/products']),
});
export const DEFAULT_CLUSTER_STATE: ClusterSpec = {
  replicas: 3,
  podLabelApp: 'catalog',
  imageTag: 'v1',
  cpuRequestM: 500,
  containerPort: 8080,
  serviceSelectorApp: 'catalog',
  serviceTargetPort: 8080,
  ingressPath: '/catalog',
};

/* 2.6 Scaling & Disruption Lab */
export interface ScalingState {
  hpa: HpaConfig;
  pdb: { replicas: number; kind: 'minAvailable' | 'maxUnavailable'; value: number };
}
export const scalingStateSchema: z.ZodType<ScalingState, z.ZodTypeDef, unknown> = z.object({
  hpa: z.object({
    minReplicas: z.number().int().min(1).max(50),
    maxReplicas: z.number().int().min(1).max(100),
    targetCpuPct: z.number().int().min(10).max(100),
    cpuRequestM: z.number().int().min(50).max(4000),
    cpuPerRpsM: z.number().min(0.1).max(100),
    traffic: z.enum(['steady', 'morning-ramp', 'flash-sale']),
    startupTicks: z.number().int().min(0).max(40),
    stabilizationTicks: z.number().int().min(1).max(80),
    ticks: z.number().int().min(10).max(400),
  }),
  pdb: z.object({
    replicas: z.number().int().min(1).max(10),
    kind: z.enum(['minAvailable', 'maxUnavailable']),
    value: z.number().int().min(0).max(10),
  }),
});
export const DEFAULT_SCALING_STATE: ScalingState = {
  hpa: {
    minReplicas: 2,
    maxReplicas: 10,
    targetCpuPct: 60,
    cpuRequestM: 500,
    cpuPerRpsM: 2,
    traffic: 'flash-sale',
    startupTicks: 4,
    stabilizationTicks: 20,
    ticks: 120,
  },
  pdb: { replicas: 2, kind: 'minAvailable', value: 2 },
};

/* 2.7 GitOps Drift Simulator: persisted as a list of learner actions. */
export const gitopsActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('commit'),
    replicaCount: z.number().int().min(0).max(20),
    imageTag: z.enum(['v1', 'v2', 'v3']),
    cpu: z.enum(['', '250m', '500m', '1000m']),
    searchV2: z.boolean(),
  }),
  z.object({ type: z.literal('remove-configmap') }),
  z.object({ type: z.literal('drift-replicas'), value: z.number().int().min(0).max(20) }),
  z.object({ type: z.literal('drift-image'), value: z.enum(['v1', 'v2', 'v3', 'hotfix']) }),
  z.object({
    type: z.literal('policy'),
    automated: z.boolean(),
    selfHeal: z.boolean(),
    prune: z.boolean(),
  }),
  z.object({ type: z.literal('sync'), prune: z.boolean() }),
  z.object({ type: z.literal('wait') }),
]);
export type GitOpsWidgetAction = z.infer<typeof gitopsActionSchema>;
export const gitopsStateSchema = z.object({ actions: z.array(gitopsActionSchema).max(200) });
export type GitOpsWidgetState = z.infer<typeof gitopsStateSchema>;
export const DEFAULT_GITOPS_STATE: GitOpsWidgetState = { actions: [] };

/* 2.8 Rollout Simulator */
export const rolloutStateSchema: z.ZodType<RolloutConfig, z.ZodTypeDef, unknown> = z.object({
  strategy: z.enum(['canary', 'blue-green', 'big-bang']),
  steps: z.array(z.number().int().min(1).max(100)).min(1).max(8),
  pauseTicks: z.number().int().min(1).max(30),
  maxErrorRatePct: z.number().min(0.1).max(50),
  maxP95Ms: z.number().int().min(50).max(10_000),
  failureLimit: z.number().int().min(1).max(10),
  rps: z.number().int().min(1).max(10_000),
  release: z.enum(['good', 'bad', 'slow']),
  humanDetectTicks: z.number().int().min(1).max(120),
  ticks: z.number().int().min(5).max(240),
  seed: z.number().int().min(0).max(1_000_000),
});
export const DEFAULT_ROLLOUT_STATE: RolloutConfig = {
  strategy: 'canary',
  steps: [5, 25, 50, 100],
  pauseTicks: 3,
  maxErrorRatePct: 2,
  maxP95Ms: 400,
  failureLimit: 2,
  rps: 50,
  release: 'bad',
  humanDetectTicks: 10,
  ticks: 30,
  seed: 11,
};
