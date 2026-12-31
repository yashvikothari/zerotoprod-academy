import type { Lesson } from '../../../schema';
import { mvccVacuumBloatSummary } from '../summaries';

export const mvccVacuumBloat: Lesson = {
  ...mvccVacuumBloatSummary,

  mentalModel: {
    headline:
      'PostgreSQL never edits a row in place. It writes a new version and leaves the old one for someone to sweep up.',
    body: [
      {
        type: 'p',
        text: 'In the last lesson, a Repeatable Read transaction kept seeing stock = 10 while another session changed it to 9. How can two answers exist at once? Because the old row is still there. This is [[mvcc|MVCC]]: an UPDATE writes a new row version and marks the old one as ended, and each transaction reads the versions its [[snapshot]] allows.',
      },
      {
        type: 'p',
        text: 'Once no running transaction can see an old version, it becomes a [[dead-tuple|dead tuple]]. It still sits in the table file. ShopStack updates every active cart on each click, so the `carts` table produces dead tuples by the thousand every minute.',
      },
      {
        type: 'p',
        text: '[[vacuum|VACUUM]] walks the table and marks dead tuples as free space that new versions can reuse. [[autovacuum|Autovacuum]] starts it automatically when dead tuples pass a trigger: `50 + 0.2 x live rows` by default. For a 100,000-row table, that means 20,050 dead rows before anything happens.',
      },
      {
        type: 'p',
        text: 'Two things lead to [[table-bloat|bloat]]. Autovacuum may run too rarely for a busy table. Or it runs but cannot remove anything, because some session still holds an old snapshot. The oldest snapshot is the [[xmin-horizon|xmin horizon]], and a session left [[idle-in-transaction|idle in transaction]] pins it for as long as it stays open.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Vacuum frees space but does not give it back',
        text: 'Plain VACUUM makes space reusable inside the file. It never shrinks the file. Only a rewrite (VACUUM FULL, which locks the table, or an online tool such as pg_repack) returns disk space.',
      },
    ],
  },

  diagram: {
    kind: 'custom',
    componentId: 'mvcc-version-chain',
    title: 'One cart row, three versions',
    description:
      'Cart 7 is updated twice. Version 1 (2 items) and version 2 (3 items) are dead; version 3 (4 items) is live. A transaction that started before the updates still sees version 1, so vacuum may only remove versions older than that transaction.',
  },

  widget: {
    widgetId: 'bloat-simulator',
    intro: [
      {
        type: 'p',
        text: 'This simulates two hours of the carts table: 100,000 live carts and 2,000 updates per minute. Each update leaves one dead version. Change autovacuum settings and leave a transaction open, then watch dead versions, free space and file size.',
      },
    ],
    tasks: [
      'Press Restart, then Play (or Step). Where do vacuum runs happen, and why there?',
      'Untick the open transaction. How much smaller is the final table?',
      'Lower autovacuum_vacuum_scale_factor to 0.02. What happens to peak dead versions and table size?',
      'Tick the open transaction again and keep it open until minute 120. Read the "removed nothing" count.',
    ],
  },

  trap: {
    title: 'The analytics session that held the database hostage',
    scenario: [
      {
        type: 'p',
        text: 'An analyst connects to orders-db from a SQL console, runs BEGIN, a few queries, and leaves for the weekend with the tab open. The session sits idle in transaction.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'By Monday the `carts` table has grown from 19 MB to 4 GB. Cart page p95 latency rises from 30 ms to 900 ms. The logs show autovacuum running every minute and finishing quickly.',
      },
      {
        type: 'code',
        lang: 'text',
        code: 'automatic vacuum of table "shopstack.public.carts": index scans: 0\n    tuples: 0 removed, 100000 remain, 5760000 are dead but not yet removable\n    removable cutoff: 18233411, which was 5761203 XIDs old when operation ended',
        caption: 'Vacuum runs, but "dead but not yet removable" keeps growing.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'The idle session holds a snapshot from Friday. Every cart version that died since then might still be visible to it, so VACUUM must keep them all: the [[xmin-horizon]] is stuck. The file grows to hold them, and plain vacuum never shrinks it again.',
      },
    ],
    fix: [
      {
        type: 'code',
        lang: 'sql',
        code: "SELECT pid, usename, state, now() - xact_start AS open_for\nFROM pg_stat_activity\nWHERE state = 'idle in transaction'\nORDER BY xact_start;",
        caption: 'Find the oldest open transactions.',
      },
      {
        type: 'code',
        lang: 'sql',
        code: 'SELECT pg_terminate_backend(12345);  -- the pid from the query above',
        caption: 'Ends that session and rolls back its transaction. Confirm with its owner first.',
        destructive: true,
      },
      {
        type: 'p',
        text: 'Vacuum can now clean up. To return the 4 GB, rebuild the table online with pg_repack during a quiet period.',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          "Set `idle_in_transaction_session_timeout` (for example '15min') for human and app roles.",
          'Alert on the age of the oldest transaction in `pg_stat_activity`, not only on CPU and disk.',
          'Give hot tables their own autovacuum settings: `ALTER TABLE carts SET (autovacuum_vacuum_scale_factor = 0.02);`',
          'Run analytics on a replica or a separate warehouse, not on the primary.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-update-creates-version',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'What happens to the old row when ShopStack runs UPDATE carts SET items = 4 WHERE cart_id = 7?',
        },
      ],
      options: [
        { id: 'a', text: 'It is overwritten in place.' },
        {
          id: 'b',
          text: 'A new version is written; the old one stays until vacuum can reclaim it.',
        },
        { id: 'c', text: 'It is moved to the WAL and deleted from the table.' },
      ],
      correct: 'b',
      hints: [
        'Think about how a Repeatable Read transaction can still see the old value.',
        'MVCC keeps multiple versions so readers never wait for writers.',
        'The old version becomes a dead tuple once nobody can see it.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'PostgreSQL writes a new version and marks the old one as ended. Transactions with older snapshots can still read it. When no one can, it is a dead tuple waiting for vacuum.',
        },
      ],
    },
    {
      id: 'q2-trigger',
      type: 'numeric',
      prompt: [
        {
          type: 'p',
          text: 'A table has 1,000,000 live rows and the default autovacuum settings (threshold 50, scale factor 0.2). How many dead tuples must it have before autovacuum starts?',
        },
      ],
      unit: 'dead tuples',
      answer: 200050,
      tolerance: 50,
      hints: [
        'The trigger is a fixed part plus a part that grows with the table.',
        'dead tuples > threshold + scale_factor x live rows',
        '50 + 0.2 x 1,000,000',
      ],
      explanation: [
        {
          type: 'p',
          text: '50 + 0.2 x 1,000,000 = 200,050. On big tables that is a lot of garbage, which is why busy tables often get a smaller per-table scale factor.',
        },
      ],
    },
    {
      id: 'q3-blocked-vacuum',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'Autovacuum runs every minute but reports "0 removed, many dead but not yet removable". Which could cause this? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'A session left idle in transaction since yesterday.' },
        { id: 'b', text: 'A very long-running report query on the primary.' },
        { id: 'c', text: 'autovacuum_vacuum_scale_factor set too high.' },
        { id: 'd', text: 'Too many indexes on the table.' },
      ],
      correct: ['a', 'b'],
      hints: [
        'Vacuum is running, so the trigger settings are not the problem.',
        'Vacuum cannot remove versions that an open snapshot might still need.',
        'Look for options that hold an old snapshot open.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Both an idle-in-transaction session and a long query hold an old snapshot, pinning the xmin horizon. A high scale factor delays vacuum but would not make a run remove nothing. Indexes slow vacuum down but do not block it.',
        },
      ],
    },
    {
      id: 'q4-shrink',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'The carts table bloated to 4 GB. The open transaction is gone and autovacuum has caught up. Why is the file still 4 GB?',
        },
      ],
      options: [
        { id: 'a', text: 'Autovacuum is still running.' },
        {
          id: 'b',
          text: 'Plain VACUUM only marks space reusable inside the file. Shrinking needs a rewrite such as VACUUM FULL or pg_repack.',
        },
        { id: 'c', text: 'The WAL is holding the space.' },
      ],
      correct: 'b',
      hints: [
        'Compare "free space" with "file size" in the simulator after the transaction ends.',
        'Vacuum turns dead tuples into free space that new rows can reuse.',
        'Returning space to the operating system requires writing a new, compact copy of the table.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'VACUUM reclaims space for reuse but never truncates the middle of a file. The table will fill that space again over time, or you rewrite it with VACUUM FULL (locks the table) or pg_repack (online).',
        },
      ],
    },
  ],

  glossaryTerms: [
    'mvcc',
    'dead-tuple',
    'vacuum',
    'autovacuum',
    'table-bloat',
    'xmin-horizon',
    'idle-in-transaction',
  ],
};
