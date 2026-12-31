import type { Lesson } from '../../../schema';
import { replicationPitrSummary } from '../summaries';

export const replicationPitr: Lesson = {
  ...replicationPitrSummary,

  mentalModel: {
    headline:
      'A replica protects you from losing a server. A backup protects you from yourself. You need both, and you need numbers for each.',
    body: [
      {
        type: 'p',
        text: 'Two numbers define "good enough" recovery. [[rpo|RPO]] is how much data you may lose, measured in time. [[rto|RTO]] is how long you may be down. ShopStack targets an RPO of 5 minutes and an RTO of 60 minutes for orders-db. Every design choice in this lesson moves one of those two numbers.',
      },
      {
        type: 'p',
        text: 'You already know the [[wal|WAL]]. [[streaming-replication|Streaming replication]] sends it to a standby server (orders-db-replica on 10.60.2.11) that replays it continuously. If the primary dies, you [[failover|fail over]]: promote the replica and point clients at it. That takes minutes. With asynchronous replication you lose whatever was in flight, the [[replication-lag|replication lag]], usually a second or two.',
      },
      {
        type: 'p',
        text: 'A replica copies every change, including `DROP TABLE orders`, a few milliseconds later. For mistakes and corruption you need history. A [[base-backup|base backup]] is a full copy taken, say, nightly. Archiving every WAL segment as well lets you do [[pitr|point-in-time recovery]]: restore the base backup and replay WAL up to one second before the mistake.',
      },
      {
        type: 'p',
        text: 'Restores are slow because they move a lot of data. 500 GB at 2 GB/min is over 4 hours before WAL replay even starts. That is why RTO must be calculated and rehearsed, not assumed.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'An untested backup is a hope',
        text: 'Schedule restore drills. Measure the real restore throughput, check the restored data, and write down the steps. The drill is where you find the missing permission or the expired key.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Two protection paths for orders-db',
    description:
      'The primary orders-db on 10.60.2.10 streams WAL to orders-db-replica on 10.60.2.11 for fast failover. It also archives WAL segments and nightly base backups to off-site object storage, which is the only way to recover from a bad migration or a lost region.',
    nodes: [
      {
        id: 'primary',
        label: 'orders-db primary',
        sublabel: '10.60.2.10',
        row: 0,
        col: 0,
        kind: 'data',
      },
      {
        id: 'replica',
        label: 'orders-db-replica',
        sublabel: '10.60.2.11',
        row: 0,
        col: 1,
        kind: 'data',
      },
      {
        id: 'clients',
        label: 'PgBouncer',
        sublabel: 'repoint on failover',
        row: 0,
        col: 2,
        kind: 'process',
      },
      {
        id: 'archive',
        label: 'WAL archive',
        sublabel: 'every 5 min or 16 MB',
        row: 1,
        col: 0,
        kind: 'data',
      },
      {
        id: 'backup',
        label: 'Base backups',
        sublabel: 'nightly, off-site',
        row: 1,
        col: 1,
        kind: 'data',
      },
      {
        id: 'restore',
        label: 'PITR restore',
        sublabel: 'to any second',
        row: 1,
        col: 2,
        kind: 'decision',
      },
    ],
    edges: [
      { from: 'primary', to: 'replica', label: 'stream WAL', step: 1 },
      { from: 'replica', to: 'clients', label: 'promote', step: 2 },
      { from: 'primary', to: 'archive', label: 'archive_command', step: 3 },
      { from: 'primary', to: 'backup', label: 'pg_basebackup', step: 3 },
      { from: 'backup', to: 'restore', label: 'restore + replay', step: 4 },
      { from: 'archive', to: 'restore', step: 4 },
    ],
    steps: [
      { step: 1, text: 'Every change streams to the replica within milliseconds to seconds.' },
      {
        step: 2,
        text: 'If the primary dies: detect, promote the replica, repoint PgBouncer. Minutes of downtime.',
      },
      { step: 3, text: 'In parallel, WAL segments and nightly base backups are copied off-site.' },
      {
        step: 4,
        text: 'After a bad migration: restore the last base backup and replay WAL to just before the mistake. Hours, but nothing older is lost.',
      },
    ],
  },

  widget: {
    widgetId: 'rpo-rto-calculator',
    intro: [
      {
        type: 'p',
        text: 'Pick a disaster, describe your setup, and get the worst-case RPO and RTO with a step-by-step timeline. Targets are 5 minutes and 60 minutes.',
      },
    ],
    tasks: [
      'With "Primary server dies", compare async, sync and no replica.',
      'Switch to "Bad migration drops a table". Why does the replica stop helping, and what dominates the RTO?',
      'Turn off WAL archiving. What happens to RPO for the bad migration?',
      'Find a combination of backup interval and restore throughput that meets the 60-minute RTO for a bad migration.',
    ],
  },

  trap: {
    title: 'The DROP TABLE that replicated in 40 milliseconds',
    scenario: [
      {
        type: 'p',
        text: 'A migration meant for staging runs against production and executes `DROP TABLE order_items;` at 14:02:11. The team relaxes for a second: "we have a replica".',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'Order pages fail with `relation "order_items" does not exist`, on the primary and on the replica. The last full backup is from 01:00. WAL archiving was enabled but had been failing silently for three days.',
      },
      {
        type: 'code',
        lang: 'text',
        code: 'archiver process: archive command failed with exit code 1\nDETAIL: The failed archive command was: copy-wal "pg_wal/000000010000004A0000003C"',
        caption: 'Warnings in the PostgreSQL log that no alert was watching.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: '[[streaming-replication|Replication]] copies mistakes as faithfully as good changes, so failover cannot help. Point-in-time recovery needed the WAL from 01:00 to 14:02, which never reached the archive. The real RPO was 13 hours, and the restore took 5.',
      },
    ],
    fix: [
      {
        type: 'p',
        text: "Restore the 01:00 base backup to a new server, recover what you can of today's orders from application logs and the payment provider's records, and fix archiving before anything else.",
      },
      {
        type: 'code',
        lang: 'ini',
        code: "# postgresql.conf on the restored server (PostgreSQL 12 or newer)\nrestore_command = 'fetch-wal %f %p'\nrecovery_target_time = '2026-05-14 14:02:10'\nrecovery_target_action = 'promote'",
        caption:
          'With a working WAL archive this would have restored to one second before the DROP.',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Alert on WAL archiving failures (`pg_stat_archiver.failed_count`) and on the age of the last archived segment.',
          'Keep a replica for node failures and PITR for mistakes. Neither replaces the other.',
          'Run a monthly restore drill and record the measured RTO.',
          'Protect production from staging scripts: separate credentials, and migrations reviewed in CI.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-replica-vs-backup',
      type: 'single',
      prompt: [{ type: 'p', text: 'Which failure does a streaming replica NOT protect you from?' }],
      options: [
        { id: 'a', text: "The primary server's disk dies." },
        { id: 'b', text: 'A migration accidentally drops a table.' },
        { id: 'c', text: "The primary's operating system crashes." },
      ],
      correct: 'b',
      hints: [
        'What does the replica do with every change it receives?',
        'It replays the WAL, including destructive statements.',
        'Mistakes need history, which only backups and archived WAL provide.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The replica applies the DROP TABLE within moments. Hardware and OS failures are exactly what a replica is for. Mistakes need point-in-time recovery from backups.',
        },
      ],
    },
    {
      id: 'q2-async-rpo',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'The primary dies. The async replica was 2 seconds behind. What is the RPO of failing over?',
        },
      ],
      options: [
        { id: 'a', text: '0: replication guarantees no loss.' },
        { id: 'b', text: 'About 2 seconds of committed transactions.' },
        { id: 'c', text: 'Everything since the last base backup.' },
      ],
      correct: 'b',
      hints: [
        'Asynchronous means the primary does not wait for the replica.',
        'Transactions committed in the lag window never reached the replica.',
        'The data lost equals the replication lag.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'With async replication the primary confirms a commit before the replica has it, so the last ~2 seconds are lost. Synchronous replication brings this to 0 at the cost of slower commits.',
        },
      ],
    },
    {
      id: 'q3-restore-time',
      type: 'numeric',
      prompt: [
        {
          type: 'p',
          text: 'orders-db is 600 GB and restores at 3 GB/min. How many minutes does the base restore alone take?',
        },
      ],
      unit: 'minutes',
      answer: 200,
      tolerance: 1,
      hints: ['Time = amount / rate.', 'Divide the size in GB by GB per minute.', '600 / 3.'],
      explanation: [
        {
          type: 'p',
          text: '600 / 3 = 200 minutes, over three hours, before WAL replay and verification. A 60-minute RTO for this scenario needs a different design, such as faster storage or delayed replicas.',
        },
      ],
    },
    {
      id: 'q4-failover-order',
      type: 'order',
      prompt: [{ type: 'p', text: 'Put the failover steps in order.' }],
      items: [
        { id: 'repoint', text: 'Repoint PgBouncer (or DNS) to the new primary.' },
        { id: 'detect', text: 'Detect that the primary is really down, not just slow.' },
        { id: 'promote', text: 'Promote the replica so it accepts writes.' },
        { id: 'rebuild', text: 'Rebuild a new replica from the new primary.' },
      ],
      correctOrder: ['detect', 'promote', 'repoint', 'rebuild'],
      hints: [
        'You cannot act on a failure you have not confirmed.',
        'Clients should only move once there is something writable to move to.',
        'Detect, promote, repoint, then restore redundancy.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Confirm the failure, promote the replica, move clients, and then rebuild a new replica, because until then you have no standby.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'rpo',
    'rto',
    'streaming-replication',
    'replication-lag',
    'failover',
    'base-backup',
    'pitr',
  ],
};
