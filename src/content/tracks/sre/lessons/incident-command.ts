import type { Lesson } from '../../../schema';
import { incidentCommandSummary } from '../summaries';

export const incidentCommand: Lesson = {
  ...incidentCommandSummary,

  mentalModel: {
    headline: 'Stop the bleeding first, understand later. When the tools that fix things are down too, rebuild them in an order where each step can be checked before the next one can do damage.',
    body: [
      {
        type: 'p',
        text: 'Alone at 3 AM, you are the [[incident-commander|incident commander]], the investigator and the communicator. Keep a running timeline in the incident channel, post a short status update every 30 minutes, and call for help early if the plan needs a second pair of hands.',
      },
      {
        type: 'p',
        text: '[[mitigation-first|Mitigate first]]. If errors started with a deploy, roll back the deploy; you can debug the bad version later. Prefer reversible actions: `kubectl rollout undo` is reversible, a database down migration usually is not. If a risky action is not needed to stop the impact, hold it.',
      },
      {
        type: 'p',
        text: 'Keep a [[break-glass-access|break-glass]] path that does not depend on the normal tooling: an offline kubeconfig in the vault, and the age key for SOPS secrets stored offline. If the ops VM that runs Argo CD dies, you still need to reach the cluster.',
      },
      {
        type: 'p',
        text: '[[dr-bootstrap-order|Disaster recovery from zero]] follows dependencies: recreate the VM from IaC and Ansible, decrypt bootstrap secrets, install Argo CD with auto-sync off, pin anything you rolled back by hand in Git, diff every app, and only then turn sync on. A blind auto-sync with prune would undo your rollback and delete anything not in Git.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'GitOps will revert your hotfix',
        text: 'A manual rollback is a temporary truth. Write it to Git before the controller comes back, or the controller will "fix" it back to the broken version.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Rebuilding the control plane safely',
    description:
      'First mitigate live impact with a break-glass rollback. Then recreate the ops VM from code, decrypt bootstrap secrets with the offline key, bootstrap Argo CD with sync off, pin the rollback in Git, diff all apps, and finally enable sync.',
    nodes: [
      { id: 'mitigate', label: 'Break-glass rollback', row: 0, col: 0, kind: 'process' },
      { id: 'vm', label: 'Recreate ops-01', sublabel: 'IaC + Ansible', row: 0, col: 1, kind: 'process' },
      { id: 'secrets', label: 'Decrypt bootstrap', sublabel: 'offline age key', row: 0, col: 2, kind: 'data' },
      { id: 'argo', label: 'Argo CD', sublabel: 'sync OFF', row: 1, col: 2, kind: 'service' },
      { id: 'pin', label: 'Pin rollback in Git', sublabel: 'diff every app', row: 1, col: 1, kind: 'decision' },
      { id: 'sync', label: 'Enable sync', row: 1, col: 0, kind: 'process' },
    ],
    edges: [
      { from: 'mitigate', to: 'vm', step: 1 },
      { from: 'vm', to: 'secrets', step: 2 },
      { from: 'secrets', to: 'argo', step: 3 },
      { from: 'argo', to: 'pin', step: 4 },
      { from: 'pin', to: 'sync', label: 'clean diff', step: 5 },
    ],
    steps: [
      { step: 1, text: 'Customer impact stops before any rebuild starts.' },
      { step: 2, text: 'The VM comes back from code, not by hand.' },
      { step: 3, text: 'Bootstrap secrets come from the offline key.' },
      { step: 4, text: 'Argo CD returns with sync off, and Git is updated to match reality.' },
      { step: 5, text: 'Only a clean diff allows sync back on.' },
    ],
  },

  widget: {
    widgetId: 'lab-e-control-plane',
    intro: [{ type: 'p', text: 'It is 03:00. Checkout returns 5xx after the payments-svc v2.4.0 deploy, and the ops VM running Argo CD is dead. You are alone on call.' }],
    tasks: [
      'Stop customer impact using only break-glass access.',
      'Decide what to hold, and why.',
      'Rebuild the control plane in an order that cannot undo your fix.',
    ],
  },

  trap: {
    title: 'Auto-sync undid the rollback',
    scenario: [{ type: 'p', text: 'At 03:20 the on-call engineer rolls payments-svc back to v2.3.2 with kubectl. At 04:10 the rebuilt Argo CD comes up with auto-sync and prune on.' }],
    symptom: [{ type: 'p', text: 'At 04:12, checkout errors return. A debug Deployment created during the incident has also vanished.' }],
    rootCause: [{ type: 'p', text: 'Git still said v2.4.0. Argo CD did its job and reconciled the cluster back to Git, deleting resources not in Git. The manual rollback was never written down where the controller looks.' }],
    fix: [{ type: 'p', text: 'Roll back again, commit the pin to v2.3.2, and re-enable sync only after a clean diff. This is the [[dr-bootstrap-order|bootstrap order]] the lab practises.' }],
    prevention: [{ type: 'list', items: ['Bootstrap runbook: Argo CD starts with sync off.', 'Any manual change during an incident gets a Git PR before the controller resumes.', 'Rehearse the rebuild in a game day each quarter.'] }],
  },

  quickCheck: [
    {
      id: 'q1-first',
      type: 'single',
      prompt: [{ type: 'p', text: '5xx errors started right after a deploy, and the GitOps controller is down. What do you do first?' }],
      options: [
        { id: 'a', text: 'Roll back the deployment with break-glass access.' },
        { id: 'b', text: 'Rebuild the GitOps controller so it can roll back properly.' },
        { id: 'c', text: 'Debug the new version in production.' },
      ],
      correct: 'a',
      hints: ['Customers are hurting now.', 'Which option is fastest and reversible?', 'Fix the tooling after impact stops.'],
      explanation: [{ type: 'p', text: 'Mitigate first. A rollback stops the impact in minutes; rebuilding the controller can take an hour while checkout fails.' }],
    },
    {
      id: 'q2-hold',
      type: 'single',
      prompt: [{ type: 'p', text: 'The old app version works with the new schema. Should you run the untested down migration?' }],
      options: [
        { id: 'a', text: 'Yes, roll everything back for consistency.' },
        { id: 'b', text: 'No. Hold it: impact is already stopped and the down migration is risky and irreversible.' },
      ],
      correct: 'b',
      hints: ['Is the schema change causing the errors?', 'Can you undo a failed down migration?', 'Only take risks that stop impact.'],
      explanation: [{ type: 'p', text: 'With expand-then-contract the old version runs on the new schema. An untested down migration adds risk without stopping any impact.' }],
    },
    {
      id: 'q3-order',
      type: 'order',
      prompt: [{ type: 'p', text: 'Order the control-plane rebuild.' }],
      items: [
        { id: 'sync', text: 'Enable auto-sync' },
        { id: 'vm', text: 'Recreate the ops VM from IaC and Ansible' },
        { id: 'argo', text: 'Bootstrap Argo CD with sync off' },
        { id: 'pin', text: 'Pin the rollback in Git and diff every app' },
        { id: 'secrets', text: 'Decrypt bootstrap secrets with the offline key' },
      ],
      correctOrder: ['vm', 'secrets', 'argo', 'pin', 'sync'],
      hints: ['What does Argo CD need before it can start?', 'What must Git say before sync is safe?', 'Sync is always last.'],
      explanation: [{ type: 'p', text: 'Host, then secrets, then Argo CD with sync off, then make Git match the live fix, then sync.' }],
    },
    {
      id: 'q4-comms',
      type: 'multi',
      prompt: [{ type: 'p', text: 'What should a solo responder do during the incident? Select all that apply.' }],
      options: [
        { id: 'a', text: 'Keep a timeline in the incident channel' },
        { id: 'b', text: 'Post short status updates on a fixed schedule' },
        { id: 'c', text: 'Stay silent until the root cause is known' },
        { id: 'd', text: 'Escalate early if the plan needs a second person' },
      ],
      correct: ['a', 'b', 'd'],
      hints: ['Others need to know what is happening.', 'The postmortem needs a timeline.', 'Silence makes stakeholders guess.'],
      explanation: [{ type: 'p', text: 'A timeline, regular updates and early escalation keep others informed and give the postmortem facts. Waiting for the root cause leaves everyone guessing.' }],
    },
  ],

  glossaryTerms: ['incident-commander', 'mitigation-first', 'break-glass-access', 'dr-bootstrap-order'],
};
