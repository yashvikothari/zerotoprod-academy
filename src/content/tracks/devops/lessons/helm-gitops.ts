import type { Lesson } from '../../../schema';
import { helmGitopsSummary } from '../summaries';

export const helmGitops: Lesson = {
  ...helmGitopsSummary,

  mentalModel: {
    headline:
      'Git holds the truth, a controller in the cluster makes reality match it, and manual changes are drift to be noticed or erased.',
    body: [
      {
        type: 'p',
        text: 'ShopStack runs catalog-svc in staging and production with slightly different settings: replicas, CPU, the image tag. Copy-pasting manifests per environment drifts apart quickly. A [[helm|Helm chart]] keeps one set of templates with placeholders such as `{{ .Values.replicaCount }}`, and [[helm-values|values files]] fill them in. `values-prod.yaml` overrides the chart defaults for production.',
      },
      {
        type: 'p',
        text: '[[gitops|GitOps]] changes who applies the result. Instead of a person or a CI job running kubectl, a controller inside the cluster (Argo CD and Flux are common ones) watches the Git repository, renders the chart, compares it with the live cluster, and applies the difference. To change production, you merge a pull request.',
      },
      {
        type: 'p',
        text: 'When live state differs from Git, the application is OutOfSync: that is [[config-drift|drift]]. The controller’s [[self-heal|sync policy]] decides what happens next:',
      },
      {
        type: 'list',
        items: [
          '**Manual**: report the drift and wait for someone to press Sync.',
          '**Automated**: apply every new commit, but leave manual changes in place until the next commit.',
          '**selfHeal**: also revert manual changes, minutes after they happen.',
          '**prune**: also delete live resources that were removed from Git. Without it, deleted resources linger.',
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'selfHeal and incident fixes',
        text: 'With selfHeal on, a hand-made hotfix (kubectl scale, kubectl set image) disappears at the next reconcile. During incidents, make the change in Git, or pause sync on purpose and say so.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'The GitOps reconcile loop',
    description:
      'An engineer merges a change to values-prod.yaml. The GitOps controller pulls the repository, renders the Helm chart, diffs the result against the live cluster and applies it. A manual kubectl edit changes the cluster directly and shows up as drift on the next reconcile.',
    nodes: [
      {
        id: 'dev',
        label: 'Pull request',
        sublabel: 'values-prod.yaml',
        row: 0,
        col: 0,
        kind: 'actor',
      },
      { id: 'git', label: 'Git repo', sublabel: 'source of truth', row: 0, col: 1, kind: 'data' },
      {
        id: 'ctrl',
        label: 'GitOps controller',
        sublabel: 'every 3 min',
        row: 0,
        col: 2,
        kind: 'process',
      },
      {
        id: 'cluster',
        label: 'Live cluster',
        sublabel: 'catalog-svc',
        row: 1,
        col: 2,
        kind: 'service',
      },
      {
        id: 'kubectl',
        label: 'kubectl edit',
        sublabel: 'manual change',
        row: 1,
        col: 1,
        kind: 'actor',
      },
    ],
    edges: [
      { from: 'dev', to: 'git', label: 'merge', step: 1 },
      { from: 'git', to: 'ctrl', label: 'pull + helm template', step: 2 },
      { from: 'ctrl', to: 'cluster', label: 'diff + apply', step: 3 },
      { from: 'kubectl', to: 'cluster', label: 'drift', step: 4 },
    ],
    steps: [
      { step: 1, text: 'A reviewed change to the values is merged.' },
      { step: 2, text: 'The controller fetches the commit and renders the chart with the values.' },
      { step: 3, text: 'It compares desired and live state and applies the difference.' },
      {
        step: 4,
        text: 'A manual change makes the cluster differ from Git. selfHeal would undo it on the next pass.',
      },
    ],
  },

  widget: {
    widgetId: 'gitops-simulator',
    intro: [
      {
        type: 'p',
        text: 'catalog-prod is synced from the catalog-svc chart with values-prod.yaml. Commit changes, make manual changes, switch sync options, and press Wait to run the controller.',
      },
    ],
    tasks: [
      'Scale to 8 replicas by hand and press Wait. Why does it stay OutOfSync?',
      'Turn on selfHeal and Wait again. What happened to your manual change?',
      'Delete the ConfigMap template from the chart and Wait twice. Is the ConfigMap gone from the cluster?',
      'Turn on prune and Wait. Then unset resources.cpu, commit, and look at the rendered Deployment.',
    ],
  },

  trap: {
    title: 'The hotfix that kept disappearing',
    scenario: [
      {
        type: 'p',
        text: 'During a traffic spike, on-call runs `kubectl scale deployment catalog-svc --replicas=12`. The GitOps application has automated sync with selfHeal enabled; Git says 4 replicas.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'Pods scale up, latency recovers, and three minutes later pods are terminated back to 4. Latency spikes again. On-call scales up again. The cycle repeats every few minutes until someone notices the controller’s sync history.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'With [[self-heal|selfHeal]], the controller treats any difference from Git as [[config-drift|drift]] and reverts it on the next reconcile. The hotfix was correct but lived only in the cluster.',
      },
    ],
    fix: [
      {
        type: 'code',
        lang: 'yaml',
        code: '# values-prod.yaml\nreplicaCount: 12',
        caption:
          'Commit the change to Git (an emergency fast-track review is fine). The controller then keeps 12.',
      },
      {
        type: 'p',
        text: 'Better still, let an HPA own replicas and remove replicaCount from what the controller compares, so scaling never fights GitOps.',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Make Git the only way to change production, including during incidents, with a documented fast path.',
          'Let autoscalers own fields like replicas, and configure the GitOps tool to ignore those fields.',
          'Enable prune deliberately, and review what will be deleted before turning it on.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-values',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'The chart default says replicaCount: 2 and values-prod.yaml says replicaCount: 4. What does the production Deployment get?',
        },
      ],
      options: [
        { id: 'a', text: '2' },
        { id: 'b', text: '4' },
        { id: 'c', text: '6' },
      ],
      correct: 'b',
      hints: [
        'Environment values files exist to override defaults.',
        'Later values files win over earlier ones.',
        'values-prod.yaml is applied on top of the chart defaults.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Values are merged with later files taking precedence, so the production override of 4 wins.',
        },
      ],
    },
    {
      id: 'q2-drift-policy',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Automated sync is on, selfHeal is off. Someone runs kubectl set image catalog-svc=...:hotfix. What happens at the next reconcile?',
        },
      ],
      options: [
        { id: 'a', text: 'The image is reverted to the one in Git.' },
        {
          id: 'b',
          text: 'The app shows OutOfSync and the hotfix image stays until the next commit is synced.',
        },
        { id: 'c', text: 'The controller deletes the Deployment.' },
      ],
      correct: 'b',
      hints: [
        'Automated sync reacts to new commits.',
        'Reverting manual changes is a separate option.',
        'Without selfHeal, drift is reported, not fixed.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Automated sync applies new commits only. With selfHeal off, manual changes stay and the app is marked OutOfSync until a new commit overwrites them.',
        },
      ],
    },
    {
      id: 'q3-prune',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'You delete a ConfigMap template from the chart. prune is off. What happens to the ConfigMap in the cluster?',
        },
      ],
      options: [
        { id: 'a', text: 'It is deleted at the next sync.' },
        { id: 'b', text: 'It stays running and the app reports it as needing pruning.' },
        { id: 'c', text: 'It is renamed.' },
      ],
      correct: 'b',
      hints: [
        'Syncing applies what is in Git. Does it delete what is not?',
        'Deleting live resources is a separate, opt-in behaviour.',
        'That option is called prune.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Without prune, the controller never deletes live resources, so removed ones linger and show as OutOfSync. Turn on prune (or sync with prune) to remove them.',
        },
      ],
    },
    {
      id: 'q4-incident',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'selfHeal is on and you need more replicas right now. Which approaches avoid fighting the controller? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'Commit the new replicaCount to Git through a fast-track review.' },
        {
          id: 'b',
          text: 'Let an HPA manage replicas and tell the GitOps tool to ignore that field.',
        },
        { id: 'c', text: 'Run kubectl scale every three minutes.' },
        { id: 'd', text: 'Pause sync for this app on purpose, and record that you did.' },
      ],
      correct: ['a', 'b', 'd'],
      hints: [
        'The controller enforces whatever Git says.',
        'Either change Git, take the field out of its hands, or knowingly pause it.',
        'Repeating a manual change just loses the race again.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Changing Git, handing the field to an autoscaler, or pausing sync deliberately all work. Re-running kubectl scale fights selfHeal forever.',
        },
      ],
    },
  ],

  glossaryTerms: ['helm', 'helm-values', 'gitops', 'config-drift', 'self-heal'],
};
