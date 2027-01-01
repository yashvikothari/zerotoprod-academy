import type { Lesson } from '../../../schema';
import { secretsBashOpsSummary } from '../summaries';

export const secretsBashOps: Lesson = {
  ...secretsBashOpsSummary,

  mentalModel: {
    headline: 'A secret that reached Git is already leaked; only rotation fixes it. A script that can fail silently will, usually on the night you need the backup.',
    body: [
      {
        type: 'p',
        text: 'Git keeps history forever, in every clone and fork. So the rule is simple: no plaintext secrets in Git, ever. Two common patterns: [[sops|SOPS]] encrypts the values inside a YAML file so Git only holds ciphertext, and [[external-secrets|External Secrets]] syncs a Kubernetes Secret from a vault so Git only holds a reference.',
      },
      {
        type: 'p',
        text: 'If a secret does leak, deleting the line is not enough. [[secret-rotation|Rotate]] it: create a new credential, roll it out, then revoke the old one. While you are there, replace shared admin accounts with per-service roles so the next leak exposes one service, not all of them.',
      },
      {
        type: 'p',
        text: 'Ops scripts run unattended from [[cron-job|cron]], so nobody sees errors. By default Bash keeps going after a failed command, and a pipeline reports only the last command’s exit code. `pg_dump | gzip > file` “succeeds” when pg_dump fails, because gzip happily compresses nothing. [[bash-strict-mode|Strict mode]] fixes that.',
      },
      {
        type: 'code',
        lang: 'bash',
        caption: '/opt/ops/backup.sh with strict mode and a size check',
        code: '#!/usr/bin/env bash\nset -euo pipefail\nout="/var/backups/orders/orders-$(date +%F).dump.gz"\npg_dump --format=custom orders | gzip > "$out"\nsize=$(stat -c %s "$out")\nif [ "$size" -lt 1000000000 ]; then\n  echo "backup too small: $size bytes" >&2\n  exit 1\nfi',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Verify, do not trust',
        text: 'Exit codes prove the script finished, not that the backup restores. Check the size, run `pg_restore --list` on the file, and test a full restore on a schedule.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Where a secret should live',
    description:
      'The secret value lives in a vault. External Secrets syncs it into a Kubernetes Secret. The pod reads it through secretKeyRef. Git holds only the reference, or SOPS ciphertext.',
    nodes: [
      { id: 'git', label: 'Git', sublabel: 'reference or ciphertext', row: 0, col: 0, kind: 'data' },
      { id: 'vault', label: 'Vault', sublabel: 'real value', row: 0, col: 2, kind: 'data' },
      { id: 'eso', label: 'External Secrets', row: 0, col: 1, kind: 'process' },
      { id: 'secret', label: 'K8s Secret', row: 1, col: 1, kind: 'data' },
      { id: 'pod', label: 'orders-svc pod', sublabel: 'secretKeyRef', row: 1, col: 0, kind: 'service' },
    ],
    edges: [
      { from: 'git', to: 'eso', label: 'ExternalSecret spec', step: 1 },
      { from: 'vault', to: 'eso', label: 'value', step: 2 },
      { from: 'eso', to: 'secret', step: 3 },
      { from: 'secret', to: 'pod', step: 4 },
    ],
    steps: [
      { step: 1, text: 'Git declares which secret is needed, not its value.' },
      { step: 2, text: 'The controller reads the value from the vault.' },
      { step: 3, text: 'It writes a Kubernetes Secret and refreshes it on rotation.' },
      { step: 4, text: 'The pod reads it at start-up; rotation means a rolling restart.' },
    ],
  },

  widget: {
    widgetId: 'lab-d-backup-secrets',
    intro: [{ type: 'p', text: 'The nightly backup says OK but the files are tiny, and the production values file has a shared admin password in plain text. Investigate, then fix both at the source.' }],
    tasks: [
      'Prove the backup is broken before you change anything.',
      'Make the script fail loudly when the dump fails or is too small.',
      'Handle the leaked password the way a security reviewer would accept.',
    ],
  },

  trap: {
    title: '"Remove secret" is not a fix',
    scenario: [{ type: 'p', text: 'A reviewer spots `dbPassword` in `values-prod.yaml`. The author deletes the line and commits "remove secret". The PR merges.' }],
    symptom: [{ type: 'p', text: 'A month later, the database audit log shows logins as `db_admin` from an address outside the cluster.' }],
    rootCause: [{ type: 'p', text: 'The old commit still contained the password, in every clone and fork. The credential was never [[secret-rotation|rotated]], and it was shared by four services, so it worked everywhere.' }],
    fix: [{ type: 'p', text: 'Rotate `db_admin` now and limit it to break-glass use. Give each service its own role with only the grants it needs. Move the value to a vault and reference it with secretKeyRef.' }],
    prevention: [{ type: 'list', items: ['Secret scanning on every push.', 'Treat any secret that touched Git as leaked: rotate first, then clean up.', 'Per-service credentials so one leak has one service of blast radius.'] }],
  },

  quickCheck: [
    {
      id: 'q1-pipefail',
      type: 'single',
      prompt: [{ type: 'p', text: '`pg_dump orders | gzip > out.gz` runs in cron. pg_dump fails to connect. What exit code does the line return without pipefail?' }],
      options: [
        { id: 'a', text: 'pg_dump’s error code' },
        { id: 'b', text: '0, because gzip succeeded' },
        { id: 'c', text: 'It depends on the size of out.gz' },
      ],
      correct: 'b',
      hints: ['A pipeline has several commands but one exit code.', 'By default, which command’s exit code wins?', 'The last one in the pipe.'],
      explanation: [{ type: 'p', text: 'Without pipefail a pipeline returns the exit code of its last command. gzip succeeded at compressing empty input, so the line returns 0.' }],
    },
    {
      id: 'q2-leak-order',
      type: 'order',
      prompt: [{ type: 'p', text: 'A database password was committed to Git. Put the response in order.' }],
      items: [
        { id: 'ref', text: 'Replace the value with a secretKeyRef to a vault-synced Secret' },
        { id: 'rotate', text: 'Create a new credential and roll it out' },
        { id: 'revoke', text: 'Revoke the old credential' },
        { id: 'scan', text: 'Turn on secret scanning so it cannot happen again' },
      ],
      correctOrder: ['rotate', 'revoke', 'ref', 'scan'],
      hints: ['What stops an attacker from using the leaked value?', 'You cannot revoke the old one before services have the new one.', 'Clean-up and prevention come after the risk is gone.'],
      explanation: [{ type: 'p', text: 'Rotate first, then revoke the old value once services use the new one. Then fix how the value is stored, and add scanning to prevent a repeat.' }],
    },
    {
      id: 'q3-sops',
      type: 'single',
      prompt: [{ type: 'p', text: 'What does SOPS put in Git?' }],
      options: [
        { id: 'a', text: 'The YAML structure with values encrypted' },
        { id: 'b', text: 'Plain values, protected by repo permissions' },
        { id: 'c', text: 'Nothing; it stores everything in a vault' },
      ],
      correct: 'a',
      hints: ['SOPS edits files you commit.', 'Keys stay readable so diffs are useful.', 'Only the values become ciphertext.'],
      explanation: [{ type: 'p', text: 'SOPS keeps keys readable and encrypts the values, so Git holds ciphertext. External Secrets is the pattern that keeps only a reference in Git.' }],
    },
    {
      id: 'q4-strict',
      type: 'multi',
      prompt: [{ type: 'p', text: 'What does `set -euo pipefail` do? Select all that apply.' }],
      options: [
        { id: 'a', text: 'Exit when a command fails' },
        { id: 'b', text: 'Treat unset variables as errors' },
        { id: 'c', text: 'Fail a pipeline if any command in it fails' },
        { id: 'd', text: 'Prove the backup can be restored' },
      ],
      correct: ['a', 'b', 'c'],
      hints: ['Each letter is one option: e, u and pipefail.', 'None of them inspects your data.', 'A restore test is still needed.'],
      explanation: [{ type: 'p', text: '-e exits on errors, -u rejects unset variables, and pipefail fails the pipe if any part fails. None of them checks that the backup is usable.' }],
    },
  ],

  glossaryTerms: ['sops', 'external-secrets', 'secret-rotation', 'bash-strict-mode', 'cron-job'],
};
