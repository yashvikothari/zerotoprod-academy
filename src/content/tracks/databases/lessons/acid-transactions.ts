import type { Lesson } from '../../../schema';
import { acidTransactionsSummary } from '../summaries';

export const acidTransactions: Lesson = {
  ...acidTransactionsSummary,

  mentalModel: {
    headline:
      'A transaction is a promise: all of it happens, or none of it does, even when others are working at the same time.',
    body: [
      {
        type: 'p',
        text: 'Checkout at ShopStack does several things: insert the order, insert its items, take one unit off stock, record the payment. If the server crashes after step 2, you must not end up with an order and no payment. A [[transaction]] wraps the steps between BEGIN and COMMIT so they count as one.',
      },
      {
        type: 'p',
        text: 'The guarantees have a name, [[acid|ACID]]. Atomicity and consistency are mostly automatic. Durability comes from the [[wal|Write-Ahead Log]]: PostgreSQL writes every change to an append-only log and flushes it to disk before COMMIT returns. After a crash it replays the log, so a committed order is never lost.',
      },
      {
        type: 'p',
        text: 'Isolation is the hard part, because hundreds of checkouts run at once. Two customers buying the last mug read "stock = 1" at the same moment. If both subtract 1 in the app and write the result, you get a [[lost-update|lost update]]: two sales, stock 0, one mug.',
      },
      {
        type: 'list',
        items: [
          '**Read Committed** (default): each statement sees the latest committed data. Fast, but read-then-write logic in the app can lose updates.',
          '**Repeatable Read**: the whole transaction reads from one [[snapshot]]. If another transaction changed a row you then try to update, you get a [[serialization-failure|serialization failure]] instead of a silent loss.',
          '**Serializable**: also catches subtler patterns such as write skew, where two transactions each change a different row based on what they both read.',
        ],
      },
      {
        type: 'p',
        text: 'Two tools fix the checkout race at the default level. An atomic `UPDATE ... SET stock = stock - 1` lets the database do the arithmetic while it holds a [[row-lock|row lock]]. `SELECT ... FOR UPDATE` takes that lock while reading, so the second checkout waits its turn. Locks can wait on each other in a circle, which PostgreSQL resolves by aborting one side ([[deadlock]]).',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Stronger isolation means retries',
        text: 'Repeatable Read and Serializable do not make conflicts disappear; they turn them into errors. Your code must catch SQLSTATE 40001 and retry the whole transaction.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Two checkouts racing for the last units',
    description:
      'Session A and session B both read stock 10 for SKU-101. A writes 9 and commits. B, which also read 10, writes 9 and overwrites A. With an atomic update or a row lock, B waits for A and writes 8 instead.',
    nodes: [
      { id: 'a', label: 'Session A', sublabel: 'checkout 1', row: 0, col: 0, kind: 'actor' },
      { id: 'b', label: 'Session B', sublabel: 'checkout 2', row: 1, col: 0, kind: 'actor' },
      { id: 'row', label: 'stock SKU-101', sublabel: 'value 10', row: 0, col: 1, kind: 'data' },
      {
        id: 'wal',
        label: 'WAL on disk',
        sublabel: 'COMMIT flushes here',
        row: 1,
        col: 1,
        kind: 'data',
      },
      {
        id: 'result',
        label: 'Final stock',
        sublabel: '9 (lost update) or 8',
        row: 0,
        col: 2,
        kind: 'decision',
      },
    ],
    edges: [
      { from: 'a', to: 'row', label: 'read 10', step: 1 },
      { from: 'b', to: 'row', label: 'read 10', step: 1 },
      { from: 'a', to: 'wal', label: 'write 9, COMMIT', step: 2 },
      { from: 'b', to: 'wal', label: 'write 9?', step: 3 },
      { from: 'row', to: 'result', step: 4 },
    ],
    steps: [
      { step: 1, text: 'Both sessions read stock = 10 into the application.' },
      {
        step: 2,
        text: 'A writes 10 - 1 = 9 and commits. The change is in the WAL on disk, so it is durable.',
      },
      {
        step: 3,
        text: 'B also computed 10 - 1 = 9 from its stale read and writes it. A sale has been lost.',
      },
      {
        step: 4,
        text: 'With SET stock = stock - 1, or FOR UPDATE, B waits for A and ends at 8. With Repeatable Read, B fails and retries.',
      },
    ],
  },

  widget: {
    widgetId: 'transaction-timeline',
    intro: [
      {
        type: 'p',
        text: 'Step through two sessions running against orders-db. Pick an isolation level and watch which interleavings produce wrong data, which ones wait for a lock, and which ones fail with an error you must retry.',
      },
    ],
    tasks: [
      'Run "Lost update at checkout" under Read Committed. What is the final stock, and why is it wrong?',
      'Run it again under Repeatable Read. Which session fails, and is the data correct now?',
      'Try "Fix: atomic UPDATE" and "Fix: SELECT ... FOR UPDATE" under Read Committed. Where does session B wait?',
      'Run "Write skew" under Repeatable Read, then Serializable. Only one of them protects the rule.',
    ],
  },

  trap: {
    title: 'Overselling the flash-sale item',
    scenario: [
      {
        type: 'p',
        text: 'For a flash sale, `cart-svc` reads stock, checks it is above zero, and writes `stock = :value - 1`. It worked in testing with one browser tab.',
      },
      {
        type: 'code',
        lang: 'text',
        code: "stock = SELECT stock FROM products WHERE sku = 'SKU-101'\nif stock > 0:\n    UPDATE products SET stock = :stock - 1 WHERE sku = 'SKU-101'",
        caption: 'Read in the app, compute in the app, write back: a read-modify-write race.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'The sale had 100 units. The warehouse receives 137 orders for them. There are no errors in the logs, and the stock column says 0.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'Under Read Committed, many checkouts read the same stock value before any of them committed, then each wrote "value minus one". Later writes silently replaced earlier ones: classic [[lost-update|lost updates]]. Testing with one user never interleaves.',
      },
    ],
    fix: [
      {
        type: 'p',
        text: 'Let the database do the check and the arithmetic in one statement, and use the returned row count to know whether you got a unit.',
      },
      {
        type: 'code',
        lang: 'sql',
        code: "UPDATE products\nSET stock = stock - 1\nWHERE sku = 'SKU-101' AND stock > 0\nRETURNING stock;\n-- 0 rows returned means sold out: tell the customer, do not create the order.",
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Prefer single atomic statements (`SET x = x - 1 ... WHERE x > 0`) over read-then-write in application code.',
          'When the logic must stay in the app, read with `SELECT ... FOR UPDATE` inside the transaction.',
          'If you raise isolation to Repeatable Read or Serializable, add automatic retries on SQLSTATE 40001.',
          'Load-test checkout with many concurrent sessions, not one.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-durability',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'A checkout COMMIT returns, and one second later the server loses power. Why is the order still there after the restart?',
        },
      ],
      options: [
        { id: 'a', text: 'The table file was updated before COMMIT returned.' },
        {
          id: 'b',
          text: 'The change was flushed to the Write-Ahead Log before COMMIT returned, and PostgreSQL replays it on startup.',
        },
        { id: 'c', text: 'Replicas always send it back.' },
      ],
      correct: 'b',
      hints: [
        'Durability is about what is on disk at the moment COMMIT returns.',
        'PostgreSQL writes changes to an append-only log first and updates table files later.',
        'Crash recovery reads that log, the WAL.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'COMMIT waits until the WAL record is flushed to disk. Table files may be updated much later; after a crash PostgreSQL replays the WAL to bring them up to date.',
        },
      ],
    },
    {
      id: 'q2-lost-update-fix',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'Under Read Committed, which changes prevent the checkout lost update? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'UPDATE products SET stock = stock - 1 WHERE sku = $1 AND stock > 0' },
        {
          id: 'b',
          text: 'Read the row with SELECT ... FOR UPDATE before computing the new value.',
        },
        { id: 'c', text: 'Run the SELECT twice to make sure the value is right.' },
        { id: 'd', text: 'Add an index on sku.' },
      ],
      correct: ['a', 'b'],
      hints: [
        'The bug is two sessions computing from the same stale value.',
        'You need either the database to do the math under its row lock, or to hold the lock while you read.',
        'An index speeds things up but changes nothing about who sees what.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'An atomic UPDATE computes from the latest committed value while holding the row lock. FOR UPDATE takes the lock at read time, so the second checkout waits and then reads the new value. Reading twice or indexing does not serialize the writers.',
        },
      ],
    },
    {
      id: 'q3-repeatable-read',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Under Repeatable Read, session B tries to update a row that session A changed and committed after B took its snapshot. What happens?',
        },
      ],
      options: [
        { id: 'a', text: "B silently overwrites A's change." },
        {
          id: 'b',
          text: 'B fails with "could not serialize access due to concurrent update" and must retry.',
        },
        { id: 'c', text: 'B waits forever.' },
      ],
      correct: 'b',
      hints: [
        'Repeatable Read never lets a transaction act on data newer than its snapshot.',
        'Rather than lose an update, PostgreSQL raises an error at this point.',
        'The error is SQLSTATE 40001, a serialization failure.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'PostgreSQL uses first-updater-wins: B cannot update a row changed after its snapshot, so it gets a serialization failure. The application retries B, which then sees the new value.',
        },
      ],
    },
    {
      id: 'q4-write-skew',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Two admins each read that 2 products are featured, and each unfeatures a different one. Rule: at least one must stay featured. Which is the weakest isolation level that stops this?',
        },
      ],
      options: [
        { id: 'a', text: 'Read Committed' },
        { id: 'b', text: 'Repeatable Read' },
        { id: 'c', text: 'Serializable' },
      ],
      correct: 'c',
      hints: [
        'The two transactions update different rows, so no row lock conflicts.',
        'This anomaly is called write skew. Snapshots alone do not detect it.',
        'Only the level that checks read/write dependencies between transactions catches it.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Each admin writes a different row, so Repeatable Read sees no conflict and both commit. Serializable tracks that each transaction read what the other wrote and aborts one of them.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'transaction',
    'acid',
    'wal',
    'isolation-level',
    'lost-update',
    'row-lock',
    'deadlock',
    'snapshot',
    'serialization-failure',
  ],
};
