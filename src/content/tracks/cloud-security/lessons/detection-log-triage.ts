import type { Lesson } from '../../../schema';
import { detectionLogTriageSummary } from '../summaries';

export const detectionLogTriage: Lesson = {
  ...detectionLogTriageSummary,

  mentalModel: {
    headline: 'Prevention will fail one day. Detection is how you find out in minutes instead of months, and containment comes before investigation.',
    body: [
      {
        type: 'p',
        text: 'Every cloud API call lands in an [[audit-log|audit log]] (CloudTrail on AWS, Activity Logs on Azure), and the Kubernetes API server writes its own. A managed [[threat-detection|threat detector]] such as GuardDuty reads these logs and flags patterns like logins from new places or keys created at odd hours.',
      },
      {
        type: 'p',
        text: 'Single events rarely prove an attack. Chains do: a login without MFA from a new IP, then `CreateAccessKey` (persistence), then `PutBucketPolicy` to public (exfiltration), then bulk anonymous downloads. Read by actor and time, not by severity alone. Loud noise, such as SSH brute force against a key-only host, is usually failing harmlessly.',
      },
      {
        type: 'p',
        text: '[[containment|Containment]] stops the damage before you understand it fully: disable the actor, revoke their keys and sessions, and revert the change. Do not destroy evidence; deleting the bucket also deletes what you need to investigate.',
      },
      {
        type: 'p',
        text: '[[compliance-frameworks|Compliance frameworks]] ask you to prove these controls exist. SOC 2 and ISO 27001 audit that you have access reviews, logging and incident response; CIS Benchmarks give concrete settings such as "SSH root login disabled"; NIST CSF organises it all into identify, protect, detect, respond and recover.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'From log line to contained incident',
    description:
      'Cloud and Kubernetes audit logs feed a detector. An alert pages on-call, who reads the events by actor and time, contains by disabling the actor and reverting the change, and then investigates with the preserved evidence.',
    nodes: [
      { id: 'cloud', label: 'Cloud audit log', row: 0, col: 0, kind: 'data' },
      { id: 'k8s', label: 'K8s audit log', row: 1, col: 0, kind: 'data' },
      { id: 'detect', label: 'Detector', sublabel: 'GuardDuty-style', row: 0, col: 1, kind: 'process' },
      { id: 'triage', label: 'Triage', sublabel: 'actor + time', row: 0, col: 2, kind: 'decision' },
      { id: 'contain', label: 'Contain', sublabel: 'disable, revoke, revert', row: 1, col: 2, kind: 'process' },
      { id: 'investigate', label: 'Investigate', sublabel: 'evidence kept', row: 1, col: 1, kind: 'process' },
    ],
    edges: [
      { from: 'cloud', to: 'detect', step: 1 },
      { from: 'k8s', to: 'detect', step: 1 },
      { from: 'detect', to: 'triage', label: 'page', step: 2 },
      { from: 'triage', to: 'contain', step: 3 },
      { from: 'contain', to: 'investigate', step: 4 },
    ],
    steps: [
      { step: 1, text: 'Every API call is logged and analysed.' },
      { step: 2, text: 'Suspicious patterns page a human.' },
      { step: 3, text: 'Contain the actor first.' },
      { step: 4, text: 'Then investigate, with evidence intact.' },
    ],
  },

  widget: {
    widgetId: 'log-triage-drill',
    intro: [{ type: 'p', text: 'It is 02:30. Nine audit events arrived in the last half hour. Classify each one, then choose the first containment step.' }],
    tasks: [
      'Find the event chain that belongs to one actor.',
      'Which loud event is suspicious but not the real incident?',
      'Pick the containment step that stops the damage without destroying evidence.',
    ],
  },

  trap: {
    title: 'Chasing the loudest alert',
    scenario: [{ type: 'p', text: 'At 02:21 the SSH dashboard lights up: 240 failed root logins per minute. On-call spends 40 minutes blocking IPs.' }],
    symptom: [{ type: 'p', text: 'At 03:05 a customer reports their invoice is searchable on the internet. 4,120 invoice objects were downloaded anonymously between 02:18 and 02:40.' }],
    rootCause: [{ type: 'p', text: 'The brute force was failing harmlessly against key-only SSH. The real attack was a quiet chain in the [[audit-log|cloud audit log]]: a login without MFA, a new access key, and a public bucket policy.' }],
    fix: [{ type: 'p', text: '[[containment|Contain]]: disable the user, revoke the new key and sessions, revert the bucket policy. Then scope the data exposure for the breach notification.' }],
    prevention: [{ type: 'list', items: ['Page on chains such as new key after a no-MFA login, not just on volume.', 'Block public bucket policies account-wide.', 'Require MFA for every console login.'] }],
  },

  quickCheck: [
    {
      id: 'q1-chain',
      type: 'order',
      prompt: [{ type: 'p', text: 'Put this attack chain in the order it happened.' }],
      items: [
        { id: 'policy', text: 'PutBucketPolicy makes invoices public' },
        { id: 'login', text: 'Console login without MFA from a new IP' },
        { id: 'download', text: 'Bulk anonymous GetObject on invoices' },
        { id: 'key', text: 'CreateAccessKey for the same user' },
      ],
      correctOrder: ['login', 'key', 'policy', 'download'],
      hints: ['Every chain starts with getting in.', 'Attackers make sure they can come back.', 'Data leaves last.'],
      explanation: [{ type: 'p', text: 'Initial access, then persistence with a new key, then opening the bucket, then exfiltration.' }],
    },
    {
      id: 'q2-contain',
      type: 'single',
      prompt: [{ type: 'p', text: 'What is the right first containment step?' }],
      options: [
        { id: 'a', text: 'Delete the bucket' },
        { id: 'b', text: 'Disable the user, revoke the new key and sessions, revert the bucket policy' },
        { id: 'c', text: 'Reboot every node' },
      ],
      correct: 'b',
      hints: ['Stop the actor and the leak.', 'Do not destroy evidence or customer data.', 'Nodes were not involved.'],
      explanation: [{ type: 'p', text: 'Disabling the actor and reverting the policy stops the leak. Deleting the bucket destroys data and evidence; rebooting nodes does nothing.' }],
    },
    {
      id: 'q3-noise',
      type: 'single',
      prompt: [{ type: 'p', text: '240 failed root password attempts per minute hit a host with key-only SSH. How should you classify it?' }],
      options: [
        { id: 'a', text: 'Malicious, top priority' },
        { id: 'b', text: 'Suspicious but failing; note it and move on to the real chain' },
        { id: 'c', text: 'Benign' },
      ],
      correct: 'b',
      hints: ['Can a password attack succeed if passwords are off?', 'It is still someone attacking you.', 'Loud is not the same as successful.'],
      explanation: [{ type: 'p', text: 'It is hostile, so not benign, but it cannot succeed against key-only SSH. It should not pull attention from a working attack.' }],
    },
    {
      id: 'q4-compliance',
      type: 'single',
      prompt: [{ type: 'p', text: 'Which framework gives concrete settings such as "PermitRootLogin no"?' }],
      options: [
        { id: 'a', text: 'CIS Benchmarks' },
        { id: 'b', text: 'SOC 2' },
        { id: 'c', text: 'NIST CSF' },
      ],
      correct: 'a',
      hints: ['One of these is an audit report, one is a high-level framework.', 'Which one is a checklist of configuration?', 'Benchmarks benchmark settings.'],
      explanation: [{ type: 'p', text: 'CIS Benchmarks are concrete configuration checklists. SOC 2 is an audit of controls, and NIST CSF organises controls into functions.' }],
    },
  ],

  glossaryTerms: ['audit-log', 'threat-detection', 'containment', 'compliance-frameworks'],
};
