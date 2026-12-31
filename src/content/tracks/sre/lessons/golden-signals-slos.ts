import type { Lesson } from '../../../schema';
import { goldenSignalsSlosSummary } from '../summaries';

export const goldenSignalsSlos: Lesson = {
  ...goldenSignalsSlosSummary,

  mentalModel: {
    headline: 'Measure what users feel, agree how much failure is acceptable, and spend that allowance on purpose. Page a human only when it is running out fast.',
    body: [
      {
        type: 'p',
        text: 'Start every dashboard with the four [[golden-signals|golden signals]]: latency (how slow), traffic (how much), errors (how often it fails) and saturation (how full: CPU, memory, connection pools). In Grafana, read p95 or p99 latency, never only the average; an average of 120 ms can hide 5% of checkouts taking 4 seconds.',
      },
      {
        type: 'p',
        text: 'An [[sli|SLI]] is a measured ratio, such as "share of checkout requests that succeed in under 500 ms". An [[slo|SLO]] is the target for it, such as 99.9% over 30 days. An SLA is a contract with customers, with money attached, and is always looser than the SLO.',
      },
      {
        type: 'p',
        text: 'The [[error-budget|error budget]] is what the SLO leaves over: 0.1% of 30 days is 43.2 minutes of full outage, or the same number of failed requests spread out. While budget remains, ship. When it runs low, slow releases and fix reliability.',
      },
      {
        type: 'p',
        text: '[[burn-rate|Burn rate]] is how fast you spend it: error rate divided by the allowed rate. At burn rate 1 you use exactly the budget in 30 days. At 14.4 you spend 2% of it in one hour, so that pages someone. Checking a long and a short window together means the alert fires fast and stops soon after recovery.',
      },
      {
        type: 'table',
        headers: ['Alert', 'Windows', 'Burn rate', 'Action'],
        rows: [
          ['Fast burn', '1 h and 5 min', '14.4x', 'Page'],
          ['Medium burn', '6 h and 30 min', '6x', 'Page'],
          ['Slow burn', '3 days and 6 h', '1x', 'Ticket'],
        ],
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'From raw requests to a page',
    description:
      'Prometheus scrapes request counts from checkout. A recording rule turns them into an SLI. The SLI is compared with the SLO to compute burn rate over a long and a short window. Only when both are above the threshold does Alertmanager page on-call.',
    nodes: [
      { id: 'svc', label: 'checkout', sublabel: '/metrics', row: 0, col: 0, kind: 'service' },
      { id: 'prom', label: 'Prometheus', sublabel: 'scrape 15 s', row: 0, col: 1, kind: 'process' },
      { id: 'sli', label: 'SLI', sublabel: 'good / total', row: 0, col: 2, kind: 'data' },
      { id: 'burn', label: 'Burn rate', sublabel: 'long + short window', row: 1, col: 2, kind: 'decision' },
      { id: 'am', label: 'Alertmanager', row: 1, col: 1, kind: 'process' },
      { id: 'oncall', label: 'On-call', row: 1, col: 0, kind: 'actor' },
    ],
    edges: [
      { from: 'svc', to: 'prom', step: 1 },
      { from: 'prom', to: 'sli', step: 2 },
      { from: 'sli', to: 'burn', label: 'vs SLO', step: 3 },
      { from: 'burn', to: 'am', label: 'both windows hot', step: 4 },
      { from: 'am', to: 'oncall', label: 'page', step: 4 },
    ],
    steps: [
      { step: 1, text: 'Prometheus pulls counters from every pod.' },
      { step: 2, text: 'A recording rule computes the share of good requests.' },
      { step: 3, text: 'Burn rate compares the error rate with the budget.' },
      { step: 4, text: 'Both windows above threshold means a page.' },
    ],
  },

  widget: {
    widgetId: 'slo-calculator',
    intro: [{ type: 'p', text: 'Set an SLO and observed error rates for each window. The calculator shows the budget, burn rates, which alerts fire and when the budget runs out.' }],
    tasks: [
      'How many minutes of budget does 99.9% over 30 days give? What about 99.99%?',
      'With the default numbers, which alert fires, and why does the 6-hour one not?',
      'Find an error rate that pages on the fast rule only during a short spike.',
    ],
  },

  trap: {
    title: 'The average that hid the outage',
    scenario: [{ type: 'p', text: 'The checkout dashboard shows average latency, and the only alert is "average latency above 1 s for 10 minutes".' }],
    symptom: [{ type: 'p', text: 'Support tickets pile up about checkout timing out, but the graph shows a calm 180 ms and nothing pages.' }],
    rootCause: [{ type: 'p', text: 'Fast cached requests dominate the average. 4% of checkouts hitting a slow payment path take 6 s, but the mean barely moves. The alert measured a cause-shaped number, not what users feel.' }],
    fix: [{ type: 'p', text: 'Define an [[sli|SLI]] of "checkouts under 500 ms that succeed", set a 99.5% [[slo|SLO]], and alert on [[burn-rate|burn rate]] with long and short windows.' }],
    prevention: [{ type: 'list', items: ['Dashboards show p50, p95 and p99, not just averages.', 'Alert on SLO burn, not on CPU or averages.', 'Review SLOs with the people who own the user experience.'] }],
  },

  quickCheck: [
    {
      id: 'q1-budget',
      type: 'numeric',
      prompt: [{ type: 'p', text: 'How many minutes of error budget does a 99.9% SLO allow over 30 days?' }],
      unit: 'minutes',
      answer: 43.2,
      tolerance: 0.5,
      hints: ['The budget is 100% minus the SLO.', '30 days is 43,200 minutes.', '0.1% of 43,200.'],
      explanation: [{ type: 'p', text: '30 × 24 × 60 = 43,200 minutes, and 0.1% of that is 43.2 minutes.' }],
    },
    {
      id: 'q2-burn',
      type: 'numeric',
      prompt: [{ type: 'p', text: 'The SLO is 99.9% and the last hour had a 1.44% error rate. What is the burn rate?' }],
      unit: 'x',
      answer: 14.4,
      tolerance: 0.1,
      hints: ['Burn rate = error rate / allowed error rate.', 'The allowed error rate is 0.1%.', '1.44 / 0.1.'],
      explanation: [{ type: 'p', text: '1.44% divided by the allowed 0.1% is 14.4x, the fast-burn paging threshold.' }],
    },
    {
      id: 'q3-golden',
      type: 'multi',
      prompt: [{ type: 'p', text: 'Which are golden signals? Select all that apply.' }],
      options: [
        { id: 'a', text: 'Latency' },
        { id: 'b', text: 'Traffic' },
        { id: 'c', text: 'Errors' },
        { id: 'd', text: 'Saturation' },
        { id: 'e', text: 'Number of deploys' },
      ],
      correct: ['a', 'b', 'c', 'd'],
      hints: ['There are four.', 'They describe what a service is experiencing right now.', 'Deploys are events, not a signal of health.'],
      explanation: [{ type: 'p', text: 'Latency, traffic, errors and saturation. Deploys are useful annotations on the graph but not a golden signal.' }],
    },
    {
      id: 'q4-sla',
      type: 'single',
      prompt: [{ type: 'p', text: 'How should the SLA relate to the SLO?' }],
      options: [
        { id: 'a', text: 'The SLA should be looser than the SLO, so you see trouble before you owe money.' },
        { id: 'b', text: 'They should be identical.' },
        { id: 'c', text: 'The SLA should be stricter than the SLO.' },
      ],
      correct: 'a',
      hints: ['Which one has penalties attached?', 'You want a warning before the penalty.', 'Internal target tighter, external promise looser.'],
      explanation: [{ type: 'p', text: 'The SLO is the internal target. Keeping the SLA looser gives you room to react before breaking a contract.' }],
    },
  ],

  glossaryTerms: ['golden-signals', 'sli', 'slo', 'error-budget', 'burn-rate'],
};
