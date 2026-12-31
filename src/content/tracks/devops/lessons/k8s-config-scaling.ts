import type { Lesson } from '../../../schema';
import { k8sConfigScalingSummary } from '../summaries';

export const k8sConfigScaling: Lesson = {
  ...k8sConfigScalingSummary,

  mentalModel: {
    headline:
      'Production Kubernetes is about change: config that changes, traffic that changes, and nodes that go away. Each has its own object.',
    body: [
      {
        type: 'p',
        text: 'Images should be the same in every environment, so settings live outside them. A [[configmap|ConfigMap]] holds plain settings such as feature flags; a [[k8s-secret|Secret]] holds passwords and tokens. Pods read them as environment variables or as mounted files. Environment variables are read once at start: editing the ConfigMap does not change running pods until they restart. Mounted files update after a minute or so, but the app must re-read them.',
      },
      {
        type: 'p',
        text: 'Secrets are only base64-encoded. That is a text format, not encryption: anyone who can read the Secret can decode it in one command. Access control (RBAC) and encryption at rest protect it; both come up again in the Cloud Security track.',
      },
      {
        type: 'p',
        text: 'Traffic changes too. The [[hpa|Horizontal Pod Autoscaler]] checks average CPU every 15 seconds and sets replicas to `ceil(current x currentCPU / targetCPU)`. CPU is measured against each pod’s [[resource-requests|request]]. New pods need time to start, so the HPA always lags a sudden spike; a [[stabilization-window|stabilization window]] stops it from scaling down too eagerly afterwards.',
      },
      {
        type: 'p',
        text: 'Nodes go away for patching. A [[node-drain|drain]] evicts pods one by one, and a [[pdb|PodDisruptionBudget]] says how many may be missing at once. With 3 replicas and `minAvailable: 2`, one pod can move at a time. With 2 replicas and `minAvailable: 2`, none can, and the drain hangs forever.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'HPA cannot create capacity from nothing',
        text: 'maxReplicas, node capacity and pod startup time limit how fast you can absorb a spike. For known events like a flash sale, raise minReplicas ahead of time.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Who changes what in a running Deployment',
    description:
      'A ConfigMap and a Secret feed configuration into the catalog-svc pods. The HPA reads CPU metrics and changes the Deployment replica count. A node drain asks to evict pods, and the PodDisruptionBudget allows or blocks each eviction.',
    nodes: [
      { id: 'cm', label: 'ConfigMap', sublabel: 'SEARCH_V2=off', row: 0, col: 0, kind: 'data' },
      {
        id: 'secret',
        label: 'Secret',
        sublabel: 'DB password (base64)',
        row: 1,
        col: 0,
        kind: 'data',
      },
      {
        id: 'pods',
        label: 'catalog-svc pods',
        sublabel: 'env + mounted files',
        row: 0,
        col: 1,
        kind: 'service',
      },
      { id: 'hpa', label: 'HPA', sublabel: 'target 60% CPU', row: 0, col: 2, kind: 'process' },
      { id: 'drain', label: 'kubectl drain', sublabel: 'node-b', row: 1, col: 2, kind: 'actor' },
      { id: 'pdb', label: 'PDB', sublabel: 'minAvailable 2', row: 1, col: 1, kind: 'decision' },
    ],
    edges: [
      { from: 'cm', to: 'pods', label: 'env / file', step: 1 },
      { from: 'secret', to: 'pods', label: 'env / file', step: 1 },
      { from: 'pods', to: 'hpa', label: 'CPU metrics', step: 2 },
      { from: 'hpa', to: 'pods', label: 'set replicas', step: 3 },
      { from: 'drain', to: 'pdb', label: 'evict?', step: 4 },
      { from: 'pdb', to: 'pods', label: 'allow one', step: 5 },
    ],
    steps: [
      {
        step: 1,
        text: 'Configuration enters pods from ConfigMaps and Secrets at start (env) or via files.',
      },
      { step: 2, text: 'The metrics pipeline reports CPU use relative to each pod’s request.' },
      { step: 3, text: 'The HPA computes the desired replicas and updates the Deployment.' },
      { step: 4, text: 'A node drain asks the API to evict each pod on the node.' },
      { step: 5, text: 'The PDB allows an eviction only if enough pods stay healthy.' },
    ],
  },

  widget: {
    widgetId: 'scaling-lab',
    intro: [
      {
        type: 'p',
        text: 'Three tabs: autoscale catalog-svc through a flash sale, drain node-b against a PodDisruptionBudget, and see how ConfigMap changes and Secrets reach a pod.',
      },
    ],
    tasks: [
      'HPA tab: with the flash sale, how long is the service overloaded? Raise minReplicas to 6 and compare.',
      'Set maxReplicas to 4. What happens during the sale?',
      'Drain tab: why does the default drain never finish? Fix it two different ways.',
      'Config tab: flip the flag, wait, then restart. Which value updates when?',
      'Decode the Secret value. What does that tell you about who should be able to read Secrets?',
    ],
  },

  trap: {
    title: 'The node patch that waited all weekend',
    scenario: [
      {
        type: 'p',
        text: 'A security patch needs every node rebooted. The platform team runs `kubectl drain` on each node during the Friday maintenance window.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'The drain of node-b never finishes. On Monday the node is still unpatched and cordoned, so the cluster has been running with one node less capacity all weekend.',
      },
      {
        type: 'code',
        lang: 'text',
        code: 'evicting pod shop/catalog-svc-7d9f8-2xkq4\nerror when evicting pods/"catalog-svc-7d9f8-2xkq4" -n "shop" (will retry after 5s):\nCannot evict pod as it would violate the pod\'s disruption budget.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'catalog-svc had 2 replicas and a [[pdb|PDB]] with `minAvailable: 2`. Allowed disruptions = healthy - minAvailable = 0, always. The budget could never be satisfied, so the [[node-drain|drain]] retried forever.',
      },
    ],
    fix: [
      {
        type: 'code',
        lang: 'yaml',
        code: 'apiVersion: policy/v1\nkind: PodDisruptionBudget\nmetadata:\n  name: catalog-svc\nspec:\n  maxUnavailable: 1\n  selector:\n    matchLabels:\n      app: catalog',
        caption:
          'Allow one pod down at a time, and run at least 3 replicas so one missing pod is safe.',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Never set minAvailable equal to the replica count. Prefer maxUnavailable: 1.',
          'Run at least 3 replicas for anything with a PDB.',
          'Alert on drains that take longer than expected, and on PDBs with zero allowed disruptions.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-hpa-formula',
      type: 'numeric',
      prompt: [
        {
          type: 'p',
          text: 'catalog-svc has 4 replicas at 90% average CPU. The HPA target is 60%. How many replicas does the HPA want?',
        },
      ],
      unit: 'replicas',
      answer: 6,
      tolerance: 0,
      hints: [
        'Use the HPA formula from the lesson.',
        'desired = ceil(current x currentCPU / targetCPU)',
        'ceil(4 x 90 / 60) = ceil(6)',
      ],
      explanation: [
        {
          type: 'p',
          text: '4 x 90 / 60 = 6. The ratio 1.5 is well outside the 10% tolerance, so the HPA scales to 6.',
        },
      ],
    },
    {
      id: 'q2-configmap-env',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'You edit a ConfigMap that pods read as an environment variable. When do running pods see the new value?',
        },
      ],
      options: [
        { id: 'a', text: 'Within a few seconds.' },
        { id: 'b', text: 'Only after the pods restart, for example with kubectl rollout restart.' },
        { id: 'c', text: 'Never; ConfigMaps are read-only.' },
      ],
      correct: 'b',
      hints: [
        'When does a process read its environment variables?',
        'Environment is fixed when the container starts.',
        'You need new containers.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Environment variables are set when the container starts. Running pods keep the old value until they are restarted. Mounted files do update, after a delay.',
        },
      ],
    },
    {
      id: 'q3-secret',
      type: 'single',
      prompt: [
        { type: 'p', text: 'A Secret value is cGFzc3dvcmQ= . What protection does base64 give?' },
      ],
      options: [
        { id: 'a', text: 'It is encrypted with the cluster key.' },
        { id: 'b', text: 'None: base64 is an encoding that anyone can reverse.' },
        { id: 'c', text: 'It can only be decoded inside a pod.' },
      ],
      correct: 'b',
      hints: [
        'Try decoding it in the lab.',
        'Encoding changes the format; encryption needs a key.',
        'base64 has no key.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'base64 is reversible by anyone. Protect Secrets with RBAC so few can read them, and with encryption at rest in the cluster datastore.',
        },
      ],
    },
    {
      id: 'q4-pdb',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'catalog-svc has 2 replicas and a PDB with minAvailable: 2, so drains hang. Which changes let a drain complete? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'Scale to 3 replicas.' },
        { id: 'b', text: 'Change the PDB to maxUnavailable: 1.' },
        { id: 'c', text: 'Change the PDB to minAvailable: 1.' },
        { id: 'd', text: 'Lower the HPA target CPU.' },
      ],
      correct: ['a', 'b', 'c'],
      hints: [
        'Allowed disruptions = healthy pods - minAvailable.',
        'Either have more healthy pods than the minimum, or lower the minimum.',
        'The HPA target does not touch the budget.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Three replicas give 3 - 2 = 1 allowed disruption. maxUnavailable: 1 and minAvailable: 1 both allow one pod down. The HPA target does not change the budget (and may not even add replicas).',
        },
      ],
    },
  ],

  glossaryTerms: ['configmap', 'k8s-secret', 'hpa', 'stabilization-window', 'pdb', 'node-drain'],
};
