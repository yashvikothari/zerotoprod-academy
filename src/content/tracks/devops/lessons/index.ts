import type { Lesson } from '../../../schema';
import { linuxFundamentals } from './linux-fundamentals';
import { gitWorkflows } from './git-workflows';
import { dockerBuilds } from './docker-builds';
import { cicdPipelines } from './cicd-pipelines';
import { k8sCore } from './k8s-core';
import { k8sConfigScaling } from './k8s-config-scaling';
import { helmGitops } from './helm-gitops';
import { progressiveRollouts } from './progressive-rollouts';

export const devopsLessons: Lesson[] = [
  linuxFundamentals,
  gitWorkflows,
  dockerBuilds,
  cicdPipelines,
  k8sCore,
  k8sConfigScaling,
  helmGitops,
  progressiveRollouts,
];
