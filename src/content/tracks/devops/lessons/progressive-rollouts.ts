import type { Lesson } from '../../../schema';
import { progressiveRolloutsSummary } from '../summaries';

export const progressiveRollouts: Lesson = {
  ...progressiveRolloutsSummary,

  mentalModel: {
    headline:
      'Every release is an experiment. Expose it to a few users first, let the numbers decide, and make rollback automatic.',
    body: [
      {
        type: 'p',
        text: 'Tests and staging catch most bugs, not all. Some only show up with real customers, real cards and real traffic. A plain rolling update replaces every pod within minutes, so a bad payments-svc release reaches everyone before a human even reads the alert. The size of that damage is the [[blast-radius|blast radius]].',
      },
      {
        type: 'p',
        text: '[[progressive-delivery|Progressive delivery]] limits it. A [[canary-release|canary]] runs the new version next to the old one and sends it 5% of traffic, then 25%, 50% and 100%, pausing at each step. During each pause an analysis compares [[release-metrics|error rate and p95 latency]] against thresholds. Fail too many checks in a row and an [[automated-rollback|automatic rollback]] sends all traffic back to the stable version.',
      },
      {
        type: 'p',
        text: '[[blue-green|Blue-green]] takes another route: run a full copy of the new version (green), test it, then switch all traffic at once. Rollback is instant, but every user meets a bad release together, and you pay for double capacity during the switch.',
      },
      {
        type: 'p',
        text: 'A canary at 5% gives you less data, so its error rate is noisier. That is why analysis waits for several checks before deciding, and why very small canaries need enough traffic to be meaningful.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Decide the thresholds before you ship',
        text: 'Write down what "bad" means (for example error rate above 2% or p95 above 400 ms for two checks) before the release starts. Deciding during an incident is how bad releases get "just a few more minutes".',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'A canary release with automatic analysis',
    description:
      'The ingress splits traffic: 95% to the stable payments-svc v1 and 5% to the canary v2. An analysis step checks the canary’s error rate and p95 latency. If the checks pass, traffic moves to 25%, 50% and 100%. If they fail twice in a row, traffic returns to v1.',
    nodes: [
      {
        id: 'users',
        label: 'Checkout traffic',
        sublabel: 'via 203.0.113.20',
        row: 0,
        col: 0,
        kind: 'actor',
      },
      { id: 'split', label: 'Traffic split', sublabel: '95 / 5', row: 0, col: 1, kind: 'process' },
      {
        id: 'stable',
        label: 'payments-svc v1',
        sublabel: 'stable',
        row: 1,
        col: 2,
        kind: 'service',
      },
      {
        id: 'canary',
        label: 'payments-svc v2',
        sublabel: 'canary',
        row: 0,
        col: 2,
        kind: 'service',
      },
      {
        id: 'analysis',
        label: 'Analysis',
        sublabel: 'errors < 2%, p95 < 400 ms',
        row: 0,
        col: 3,
        kind: 'decision',
      },
    ],
    edges: [
      { from: 'users', to: 'split', step: 1 },
      { from: 'split', to: 'stable', label: '95%', step: 1 },
      { from: 'split', to: 'canary', label: '5%', step: 1 },
      { from: 'canary', to: 'analysis', label: 'metrics', step: 2 },
      { from: 'analysis', to: 'split', label: 'promote or roll back', step: 3 },
    ],
    steps: [
      {
        step: 1,
        text: 'Most traffic stays on the stable version; a small slice reaches the canary.',
      },
      {
        step: 2,
        text: 'During each pause, the canary’s metrics are checked against the thresholds.',
      },
      { step: 3, text: 'Pass: shift more traffic. Fail repeatedly: send 100% back to stable.' },
    ],
  },

  widget: {
    widgetId: 'rollout-simulator',
    intro: [
      {
        type: 'p',
        text: 'Release a new payments-svc version. Pick a strategy and a release quality, then compare how many requests hit a broken version in each strategy.',
      },
    ],
    tasks: [
      'With a bad release and the canary strategy, at what traffic weight is it rolled back?',
      'Switch to blue-green and then big-bang. Compare the requests on a broken version in the table.',
      'Make the release slow instead of bad. Which threshold catches it?',
      'Pick a good release, canary steps 1% → 10% → 50% → 100% and 1 failed check before rollback. Press "New random traffic" ten times: how often is a good release rolled back? Now try 2 failed checks.',
    ],
  },

  trap: {
    title: 'The canary that promoted itself',
    scenario: [
      {
        type: 'p',
        text: 'A payments-svc release breaks one card type, about 6% of payments. The team uses a canary with steps of 5%, 25%, 50% and 100%, but the analysis only checks pod health ("is it running?") and ignores request metrics.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'Every step passes. Thirty minutes later the release is at 100%, and support tickets about failed payments pile up. The rollback is manual and takes another 20 minutes.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'The canary limited the [[blast-radius|blast radius]] in theory, but its analysis could not see the failure. Pods were healthy; requests were not. Without [[release-metrics|error-rate and latency]] checks, a canary is just a slow rolling update.',
      },
    ],
    fix: [
      {
        type: 'code',
        lang: 'yaml',
        code: 'analysis:\n  interval: 1m\n  failureLimit: 2\n  metrics:\n    - name: error-rate\n      condition: result < 0.02\n    - name: p95-latency-ms\n      condition: result < 400',
        caption: 'Generic analysis spec: judge the canary on the requests it serves.',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Analyse request-level signals (errors, latency, and a business metric such as payment success), not only pod health.',
          'Set thresholds and failure limits before the release, and test the rollback path regularly.',
          'Make sure each canary step gets enough traffic for its metrics to mean something.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-blast-radius',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'A release fails 6% of requests. Which strategy exposes the fewest customers before an automatic rollback?',
        },
      ],
      options: [
        { id: 'a', text: 'Big-bang rolling update' },
        { id: 'b', text: 'Blue-green switch' },
        { id: 'c', text: 'Canary starting at 5%' },
      ],
      correct: 'c',
      hints: [
        'Who sees the new version in the first minutes?',
        'Blue-green and big-bang both send 100% of traffic to the new version at once.',
        'Only one strategy starts with a small slice.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The canary exposes 5% of traffic while it is being judged, so a failing release is caught after hurting a small share. Blue-green and big-bang expose everyone immediately.',
        },
      ],
    },
    {
      id: 'q2-blue-green-cost',
      type: 'multi',
      prompt: [
        { type: 'p', text: 'What are the trade-offs of blue-green? Select all that apply.' },
      ],
      options: [
        { id: 'a', text: 'Rollback is an instant traffic switch.' },
        { id: 'b', text: 'It needs capacity for two full versions during the switch.' },
        { id: 'c', text: 'Every user meets a bad release at the same moment.' },
        { id: 'd', text: 'It cannot be automated.' },
      ],
      correct: ['a', 'b', 'c'],
      hints: [
        'Both versions run fully at the same time.',
        'Switching is all-or-nothing.',
        'One option is simply false: switches are easy to automate.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Blue-green gives instant rollback at the cost of double capacity and an all-at-once exposure. It is commonly automated.',
        },
      ],
    },
    {
      id: 'q3-noise',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Why does the analysis wait for 2 failed checks in a row instead of rolling back on the first one?',
        },
      ],
      options: [
        { id: 'a', text: 'To give the bad release more time.' },
        {
          id: 'b',
          text: 'Small canaries see few requests, so one noisy measurement could wrongly roll back a good release.',
        },
        { id: 'c', text: 'Kubernetes requires it.' },
      ],
      correct: 'b',
      hints: [
        'How many requests does a 5% canary get per minute?',
        'Fewer samples mean more random variation in the error rate.',
        'Requiring consecutive failures filters out one-off spikes.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'With few requests, a handful of unlucky errors can cross the threshold by chance. Requiring consecutive failures trades a little speed for far fewer false rollbacks.',
        },
      ],
    },
    {
      id: 'q4-canary-order',
      type: 'order',
      prompt: [{ type: 'p', text: 'Put the canary steps for a good release in order.' }],
      items: [
        { id: 'promote', text: 'Promote: the new version becomes stable.' },
        { id: 'five', text: 'Send 5% of traffic to the new version.' },
        { id: 'deploy', text: 'Start the new version beside the stable one with 0% traffic.' },
        { id: 'analyse', text: 'Pause and check error rate and p95 against the thresholds.' },
      ],
      correctOrder: ['deploy', 'five', 'analyse', 'promote'],
      hints: [
        'Nothing can receive traffic before it is running.',
        'Analysis needs traffic to analyse.',
        'Deploy, small slice, judge, promote (repeating the middle steps for each weight).',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Start the canary with no traffic, give it a small slice, analyse, and promote once every step has passed.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'progressive-delivery',
    'canary-release',
    'blue-green',
    'automated-rollback',
    'blast-radius',
    'release-metrics',
  ],
};
