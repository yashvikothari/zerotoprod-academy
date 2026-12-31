import type { Lesson } from '../../../schema';
import { connectionPoolingSummary } from '../summaries';

export const connectionPooling: Lesson = {
  ...connectionPoolingSummary,

  mentalModel: {
    headline:
      'Database connections are expensive seats. A pooler lets many guests share a few seats, one transaction at a time.',
    body: [
      {
        type: 'p',
        text: 'Each PostgreSQL connection is a separate server process with its own memory (several MB, more for big queries). That is why PostgreSQL caps them with [[max-connections|max_connections]], 100 by default, with 3 reserved for superusers.',
      },
      {
        type: 'p',
        text: 'Apps keep a [[connection-pool|connection pool]] so requests reuse open connections. The catch: every replica of `orders-svc` has its own pool. 4 replicas x 10 connections = 40, fine. Autoscale to 12 replicas and the app asks for 120, and PostgreSQL refuses 23 of them with "FATAL: sorry, too many clients already".',
      },
      {
        type: 'p',
        text: "Most of those connections are idle most of the time. Little's law tells you how many are busy: [[offered-load|offered load]] = requests per second x seconds per transaction. 800 req/s x 15 ms = 12 busy connections on average. You need a bit more than 12, not 120.",
      },
      {
        type: 'p',
        text: '[[pgbouncer|PgBouncer]] sits between the app and the database. The app opens as many cheap connections to PgBouncer as it likes; PgBouncer keeps a small pool of real server connections. In transaction [[pool-mode|pool mode]], a server connection is lent out only for the length of one transaction, so 120 app connections can share 20 server connections.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Queues explode near 100%',
        text: 'Waiting time does not grow in a straight line. At 60% utilization most requests never wait; at 95% almost all of them do, and the wait is many times longer. Size pools for peak load with headroom.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Many app connections, few database connections',
    description:
      'Twelve orders-svc replicas each open 10 connections to PgBouncer at 10.60.2.5:6432. PgBouncer keeps 20 connections to orders-db at 10.60.2.10:5432 and lends one per transaction. Requests that find no free server connection wait in PgBouncer’s queue.',
    nodes: [
      {
        id: 'app',
        label: 'orders-svc x12',
        sublabel: '10 conns each = 120',
        row: 0,
        col: 0,
        kind: 'service',
      },
      {
        id: 'bouncer',
        label: 'PgBouncer',
        sublabel: '10.60.2.5:6432',
        row: 0,
        col: 1,
        kind: 'process',
      },
      {
        id: 'queue',
        label: 'Wait queue',
        sublabel: 'clients waiting',
        row: 1,
        col: 1,
        kind: 'decision',
      },
      { id: 'db', label: 'orders-db', sublabel: '20 server conns', row: 0, col: 2, kind: 'data' },
    ],
    edges: [
      { from: 'app', to: 'bouncer', label: '120 client conns', step: 1 },
      { from: 'bouncer', to: 'db', label: 'BEGIN … COMMIT', step: 2 },
      { from: 'bouncer', to: 'queue', label: 'all 20 busy', step: 3 },
    ],
    steps: [
      {
        step: 1,
        text: 'Each app replica connects to PgBouncer, not to PostgreSQL. These connections are cheap.',
      },
      {
        step: 2,
        text: 'When a transaction starts, PgBouncer lends it one of 20 real server connections and takes it back at COMMIT.',
      },
      {
        step: 3,
        text: 'If all 20 are busy, the request waits in PgBouncer instead of failing at PostgreSQL.',
      },
    ],
  },

  widget: {
    widgetId: 'pool-simulator',
    intro: [
      {
        type: 'p',
        text: 'The starting point is the incident in this lesson: orders-svc just scaled from 4 to 12 replicas. Change replicas, pool sizes and traffic, then add PgBouncer and compare session and transaction mode.',
      },
    ],
    tasks: [
      'Read the error with the default settings. How many connections does the app ask for, and how many slots are there?',
      'Turn on PgBouncer in transaction mode with default_pool_size 20. What is the utilization?',
      'Lower default_pool_size until requests start waiting a lot. Where does the p95 wait jump?',
      'Switch to session mode. Why does PgBouncer no longer help?',
    ],
  },

  trap: {
    title: 'The autoscaler that took checkout down',
    scenario: [
      {
        type: 'p',
        text: 'Before a sale, the team raises the maximum replicas of `orders-svc` from 4 to 12. Each replica keeps a pool of 10 connections straight to orders-db (max_connections = 100).',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'Traffic rises, the autoscaler adds replicas, and new replicas crash-loop on startup. Older replicas work. Checkout error rate hits 30%.',
      },
      {
        type: 'code',
        lang: 'text',
        code: 'FATAL:  sorry, too many clients already\nFATAL:  remaining connection slots are reserved for non-replication superuser connections',
        caption: 'From the new orders-svc pods.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'Connections grow with replicas x pool size: 12 x 10 = 120 against 97 usable slots. The database was not busy (12 connections in use on average); it simply ran out of seats for idle connections.',
      },
    ],
    fix: [
      {
        type: 'p',
        text: 'Point the app at PgBouncer in transaction mode with a server pool sized from the load, not from the replica count.',
      },
      {
        type: 'code',
        lang: 'ini',
        code: '[databases]\norders = host=10.60.2.10 port=5432 dbname=orders\n\n[pgbouncer]\nlisten_addr = 0.0.0.0\nlisten_port = 6432\npool_mode = transaction\nmax_client_conn = 2000\ndefault_pool_size = 20',
        caption: 'pgbouncer.ini on 10.60.2.5',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Budget connections: max replicas x pool size must fit under max_connections, or go through a pooler.',
          'Size the server pool from offered load (req/s x transaction time) plus headroom, and alert on PgBouncer wait time (cl_waiting in SHOW POOLS).',
          'Check the app for session features (SET, advisory locks, LISTEN) before switching to transaction mode.',
          'Keep transactions short: a slow transaction holds a server connection the whole time.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-connections-needed',
      type: 'numeric',
      prompt: [
        {
          type: 'p',
          text: 'orders-svc handles 1,200 requests per second and each transaction takes 20 ms. On average, how many database connections are busy?',
        },
      ],
      unit: 'connections',
      answer: 24,
      tolerance: 0.5,
      hints: [
        'Think "how many are in progress at once".',
        "Little's law: busy = arrival rate x time each one takes.",
        '1,200 per second x 0.020 seconds.',
      ],
      explanation: [
        {
          type: 'p',
          text: '1,200 x 0.02 = 24 connections busy on average. Plan for more than that at peak, but nowhere near one connection per app thread.',
        },
      ],
    },
    {
      id: 'q2-why-refused',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'With 12 replicas x 10 connections and max_connections = 100, why do new replicas fail even though the database CPU is at 20%?',
        },
      ],
      options: [
        { id: 'a', text: 'The database is too slow.' },
        {
          id: 'b',
          text: 'The app asks for 120 connections, but only 97 slots are available, mostly for idle connections.',
        },
        { id: 'c', text: 'PgBouncer is misconfigured.' },
      ],
      correct: 'b',
      hints: [
        'The error is about clients, not about speed.',
        'Count the connections the pools open, and compare with the limit minus reserved slots.',
        '120 requested against 100 - 3 = 97 available.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Connections are a count limit, not a load limit. 120 pool connections cannot fit into 97 slots, even though only about a dozen are doing work at any moment. There is no PgBouncer in this setup yet.',
        },
      ],
    },
    {
      id: 'q3-transaction-mode',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'Which features can break when you switch PgBouncer to transaction pooling? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'SET statement_timeout = ... run once per connection' },
        { id: 'b', text: 'Session-level advisory locks' },
        { id: 'c', text: 'A single INSERT inside BEGIN ... COMMIT' },
        { id: 'd', text: 'LISTEN / NOTIFY' },
      ],
      correct: ['a', 'b', 'd'],
      hints: [
        'In transaction mode, your next transaction may run on a different server connection.',
        'Anything that lives on the connection between transactions is at risk.',
        'Plain transactions are fine; session settings, session locks and listeners are not.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'SET, session advisory locks and LISTEN all attach state to a server connection, which you lose after COMMIT. A normal transaction runs entirely on one connection, so it is safe.',
        },
      ],
    },
    {
      id: 'q4-utilization',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'A pool of 20 server connections serves 12 busy connections on average (60%). Traffic grows 50%. What happens to waiting?',
        },
      ],
      options: [
        { id: 'a', text: 'Waits grow by about 50%.' },
        {
          id: 'b',
          text: 'Utilization reaches 90%, and waits grow far more than 50% because queues grow non-linearly.',
        },
        { id: 'c', text: 'Nothing, because 18 is less than 20.' },
      ],
      correct: 'b',
      hints: [
        'Work out the new busy count, then the utilization.',
        '12 x 1.5 = 18 busy out of 20. What does the simulator show near 90%?',
        'Queueing delay rises steeply as utilization approaches 100%.',
      ],
      explanation: [
        {
          type: 'p',
          text: '18 of 20 is 90% utilization. Near that level a large share of requests wait and the average wait grows several times over, even though the pool is not "full" on average.',
        },
      ],
    },
  ],

  glossaryTerms: ['connection-pool', 'max-connections', 'pgbouncer', 'pool-mode', 'offered-load'],
};
