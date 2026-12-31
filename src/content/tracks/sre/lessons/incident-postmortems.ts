import type { Lesson } from '../../../schema';
import { incidentPostmortemsSummary } from '../summaries';

export const incidentPostmortems: Lesson = {
  ...incidentPostmortemsSummary,

  mentalModel: {
    headline: 'People make mistakes when systems let them. Write down how to respond, learn from every outage without blame, and break things on purpose before they break on their own.',
    body: [
      {
        type: 'p',
        text: 'A [[runbook|runbook]] is a step-by-step response for one alert: what it means, how to confirm it, how to mitigate, and when to escalate. Link it from the alert itself. A good runbook is executable by someone half asleep who has never seen the service.',
      },
      {
        type: 'p',
        text: 'A [[blameless-postmortem|blameless postmortem]] asks "how did the system allow this?" instead of "who did it?". "Sam ran the wrong command" ends learning. "The migration tool defaulted to the production profile" leads to a fix. People who fear blame hide details, and hidden details repeat outages.',
      },
      {
        type: 'p',
        text: 'List [[contributing-factors|contributing factors]], not one root cause: complex outages need several things to go wrong at once. Every action item needs an owner, a due date, and a type: prevent, detect or mitigate. "Be more careful" is not an action item.',
      },
      {
        type: 'p',
        text: '[[capacity-planning|Capacity planning]] uses load tests and growth trends to find the limit before a sale does: if checkout saturates the database pool at 900 requests per second, and Black Friday is forecast at 1,200, you know what to fix in October. [[chaos-engineering|Chaos experiments]] and game days kill a pod, a node or a dependency on purpose, with a small blast radius, to prove that failover and runbooks work.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'The reliability learning loop',
    description:
      'An alert links to a runbook. The responder mitigates and the incident ends. A blameless postmortem lists contributing factors and owned action items. Game days and load tests check the fixes, which feed back into alerts and runbooks.',
    nodes: [
      { id: 'alert', label: 'Alert', row: 0, col: 0, kind: 'process' },
      { id: 'runbook', label: 'Runbook', row: 0, col: 1, kind: 'data' },
      { id: 'mitigate', label: 'Mitigate', row: 0, col: 2, kind: 'process' },
      { id: 'pm', label: 'Blameless postmortem', row: 1, col: 2, kind: 'process' },
      { id: 'actions', label: 'Action items', sublabel: 'owner + date', row: 1, col: 1, kind: 'data' },
      { id: 'gameday', label: 'Game day / load test', row: 1, col: 0, kind: 'process' },
    ],
    edges: [
      { from: 'alert', to: 'runbook', step: 1 },
      { from: 'runbook', to: 'mitigate', step: 1 },
      { from: 'mitigate', to: 'pm', step: 2 },
      { from: 'pm', to: 'actions', step: 3 },
      { from: 'actions', to: 'gameday', step: 4 },
      { from: 'gameday', to: 'alert', label: 'better alerts', step: 4 },
    ],
    steps: [
      { step: 1, text: 'The alert links straight to its runbook.' },
      { step: 2, text: 'After mitigation, write the postmortem within days.' },
      { step: 3, text: 'Each contributing factor gets an owned action item.' },
      { step: 4, text: 'Game days prove the fixes and improve alerts and runbooks.' },
    ],
  },

  widget: {
    widgetId: 'postmortem-builder',
    intro: [{ type: 'p', text: 'Build the postmortem for the 14 May checkout outage. Rewrite blameful statements, choose the real contributing factors, and pick action items with owners and dates.' }],
    tasks: [
      'Find every blameful statement and use the system-focused rewrite.',
      'Select all contributing factors, and none of the distractors.',
      'Choose action items that cover prevent, detect and mitigate.',
    ],
  },

  trap: {
    title: 'The postmortem that fixed a person',
    scenario: [{ type: 'p', text: 'After a migration dropped a production table, the postmortem says "Root cause: human error. Action: Sam to attend training."' }],
    symptom: [{ type: 'p', text: 'Three months later a different engineer runs a staging migration against production. Same outage, longer, because the WAL archive was also still broken.' }],
    rootCause: [{ type: 'p', text: 'The system still defaulted to the production profile and nothing alerted on archive failures. Blaming one person left every [[contributing-factors|contributing factor]] in place, and engineers learned to report less.' }],
    fix: [{ type: 'p', text: 'Rewrite it as a [[blameless-postmortem|blameless postmortem]]: separate credentials per environment, an explicit `--env` flag, an alert on archive failures, and a weekly restore test, each with an owner and a date.' }],
    prevention: [{ type: 'list', items: ['Ban "human error" as a root cause in the template.', 'Track action items to completion in planning.', 'Run a game day that replays the incident.'] }],
  },

  quickCheck: [
    {
      id: 'q1-blameless',
      type: 'single',
      prompt: [{ type: 'p', text: 'Which statement belongs in a blameless postmortem?' }],
      options: [
        { id: 'a', text: 'Sam was careless and ran the wrong command.' },
        { id: 'b', text: 'The migration tool used production because both environments share one default profile.' },
        { id: 'c', text: 'On-call should have noticed sooner.' },
      ],
      correct: 'b',
      hints: ['Look for statements about systems, not people.', 'Which one leads to a code or config change?', 'Avoid "should have".'],
      explanation: [{ type: 'p', text: 'It describes the system condition that made the mistake easy, which is something you can change.' }],
    },
    {
      id: 'q2-actions',
      type: 'multi',
      prompt: [{ type: 'p', text: 'Which are good action items? Select all that apply.' }],
      options: [
        { id: 'a', text: 'Alert when pg_stat_archiver.failed_count increases (owner: Priya, due 30 May)' },
        { id: 'b', text: 'Remind everyone to be more careful' },
        { id: 'c', text: 'Weekly automated restore test with row-count checks (owner: Lee, due 6 June)' },
        { id: 'd', text: 'Send the engineer to training' },
      ],
      correct: ['a', 'c'],
      hints: ['Good actions change the system.', 'They have an owner and a date.', 'Exhortations and blame change nothing.'],
      explanation: [{ type: 'p', text: 'The alert and the restore test change the system and are owned and dated. Reminders and training for one person leave the conditions unchanged.' }],
    },
    {
      id: 'q3-chaos',
      type: 'single',
      prompt: [{ type: 'p', text: 'What makes a chaos experiment safe to run?' }],
      options: [
        { id: 'a', text: 'A hypothesis, a small blast radius, a way to stop it, and people watching' },
        { id: 'b', text: 'Running it at random times without telling anyone' },
        { id: 'c', text: 'Only running it in production on peak days' },
      ],
      correct: 'a',
      hints: ['It is an experiment.', 'Experiments are planned and bounded.', 'You need an abort button.'],
      explanation: [{ type: 'p', text: 'State what you expect, limit the blast radius, have a stop switch and observers. Surprise outages teach less and hurt customers.' }],
    },
    {
      id: 'q4-capacity',
      type: 'numeric',
      prompt: [{ type: 'p', text: 'Load tests show checkout saturates at 900 req/s. Peak is forecast at 1,200 req/s and you want 25% headroom. What capacity do you need, in req/s?' }],
      unit: 'req/s',
      answer: 1500,
      tolerance: 0,
      hints: ['Headroom is on top of the forecast.', '25% more than 1,200.', '1,200 × 1.25.'],
      explanation: [{ type: 'p', text: '1,200 × 1.25 = 1,500 req/s, so checkout needs about 67% more capacity than today.' }],
    },
  ],

  glossaryTerms: ['runbook', 'blameless-postmortem', 'contributing-factors', 'capacity-planning', 'chaos-engineering'],
};
