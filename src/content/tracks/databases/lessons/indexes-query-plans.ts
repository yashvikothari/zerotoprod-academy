import type { Lesson } from '../../../schema';
import { indexesQueryPlansSummary } from '../summaries';

export const indexesQueryPlans: Lesson = {
  ...indexesQueryPlansSummary,

  mentalModel: {
    headline:
      'A database is a librarian deciding whether to walk every shelf or use the card catalog.',
    body: [
      {
        type: 'p',
        text: 'ShopStack keeps about 1,000,000 rows in its `orders` table. When `orders-svc` asks for "the 20 most recent orders of customer 4211", the database has to find them somehow. It has two basic strategies, just like a librarian.',
      },
      {
        type: 'list',
        items: [
          '**Walk every shelf** ([[seq-scan|Seq Scan]]): read the whole table in order and keep the rows that match. Reading pages in order is cheap per page, but there are many pages.',
          '**Use the card catalog** ([[index-scan|Index Scan]]): look the value up in a sorted [[b-tree-index|B-tree index]], then jump straight to each matching row. Each jump is an out-of-order read, which costs more per page.',
        ],
      },
      {
        type: 'p',
        text: 'Neither is always better. The [[query-planner|query planner]] estimates how many rows will match (the [[selectivity|selectivity]]) and the cost of each strategy, then picks the cheapest. Costs are counted mostly in [[heap-page|pages]], 8 KB blocks of storage.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'The one rule to remember',
        text: 'Indexes win when a query needs **a few rows**. When a query needs **a large share of the table**, reading everything in order wins. The crossover point depends on row counts, storage speed ([[random-page-cost]]), and how the data is laid out on disk ([[correlation]]).',
      },
      {
        type: 'p',
        text: 'Two more plan shapes fill the gap. A [[bitmap-heap-scan|Bitmap Heap Scan]] collects matching row locations first and then reads pages in physical order, which suits "a moderate number of rows". An [[index-only-scan|Index Only Scan]] skips the table entirely when every needed column is in the index and the [[visibility-map|visibility map]] says the pages are clean.',
      },
      {
        type: 'p',
        text: 'Indexes are not free. Every INSERT and UPDATE must also update every index on the table, and each index takes disk space. You add an index for a specific query pattern, then prove it helps with [[explain|EXPLAIN]].',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'How PostgreSQL turns a query into a plan',
    description:
      'orders-svc sends SQL to the query planner. The planner combines it with table statistics, estimates the cost of each candidate plan, and hands the cheapest plan to the executor. The executor searches the B-tree index and fetches matching rows from the orders table pages.',
    nodes: [
      { id: 'app', label: 'orders-svc', sublabel: 'sends SQL', row: 0, col: 0, kind: 'actor' },
      {
        id: 'planner',
        label: 'Query planner',
        sublabel: 'estimates costs',
        row: 0,
        col: 1,
        kind: 'process',
      },
      {
        id: 'stats',
        label: 'Statistics',
        sublabel: 'rows, values, correlation',
        row: 1,
        col: 1,
        kind: 'data',
      },
      {
        id: 'plan',
        label: 'Cheapest plan',
        sublabel: 'Seq / Index / Bitmap',
        row: 0,
        col: 2,
        kind: 'decision',
      },
      { id: 'exec', label: 'Executor', sublabel: 'runs the plan', row: 0, col: 3, kind: 'process' },
      {
        id: 'index',
        label: 'B-tree index',
        sublabel: '(customer_id, created_at)',
        row: 1,
        col: 3,
        kind: 'data',
      },
      {
        id: 'heap',
        label: 'orders table',
        sublabel: '8 KB heap pages',
        row: 1,
        col: 2,
        kind: 'data',
      },
    ],
    edges: [
      { from: 'app', to: 'planner', label: 'SQL', step: 1 },
      { from: 'stats', to: 'planner', label: 'estimates', step: 2 },
      { from: 'planner', to: 'plan', label: 'compare costs', step: 3 },
      { from: 'plan', to: 'exec', label: 'plan tree', step: 4 },
      { from: 'exec', to: 'index', label: 'search', step: 5 },
      { from: 'index', to: 'heap', label: 'fetch rows', step: 6 },
    ],
    steps: [
      {
        step: 1,
        text: 'orders-svc sends: SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 20.',
      },
      {
        step: 2,
        text: 'The planner reads table statistics: about 1,000,000 rows, about 10,000 distinct customers, created_at stored almost in order.',
      },
      {
        step: 3,
        text: 'It estimates the cost of a Seq Scan + Sort, a Bitmap Heap Scan + Sort, and an Index Scan that already returns rows in created_at order.',
      },
      {
        step: 4,
        text: 'The Index Scan is cheapest because it can stop after 20 rows, so the executor receives that plan.',
      },
      {
        step: 5,
        text: 'The executor walks the B-tree to the entries for this customer, newest first.',
      },
      {
        step: 6,
        text: 'For each entry it fetches the full row from its table page, and stops after 20 rows.',
      },
    ],
  },

  widget: {
    widgetId: 'query-plan-analyzer',
    intro: [
      {
        type: 'p',
        text: 'This analyzer uses a simplified version of the PostgreSQL cost model on the ShopStack `orders` table. Change the filter, the indexes, and the storage type, and watch which plan wins and why.',
      },
    ],
    tasks: [
      'Load the "Order history page" preset. Which plan wins, and why is there no Sort step?',
      'Replace idx_orders_customer_created with idx_orders_created_customer (same columns, swapped order). Read the warning and the new plan.',
      'Load "Admin status filter" and raise the status selectivity from 1% to 50%. Find where Bitmap Heap Scan gives way to Seq Scan.',
      'Switch storage from HDD to SSD and repeat. Does the crossover move up or down?',
      'Load "Covering index" and lower the all-visible share from 95% to 0%. Watch the Index Only Scan lose its advantage.',
    ],
  },

  trap: {
    title: 'The composite index with its columns in the wrong order',
    scenario: [
      {
        type: 'p',
        text: 'Before the ShopStack spring sale, a developer adds an index to speed up the order history page. The migration creates `idx_orders_created_customer ON orders (created_at, customer_id)`. Tests pass on a staging database with 2,000 orders.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'On sale day, p95 latency of `GET /api/orders?customer=…` on api.shopstack.example jumps from 40 ms to 2.8 s. Database CPU sits at 95%. `pg_stat_statements` shows the order history query averaging 1,900 ms. EXPLAIN shows a Seq Scan and a Sort, and the new index is never used.',
      },
      {
        type: 'code',
        lang: 'text',
        code: 'Limit  (cost=28127.66..28127.71 rows=20 width=100)\n  ->  Sort  (cost=28127.66..28127.91 rows=100 width=100)\n        Sort Key: created_at DESC\n        ->  Seq Scan on orders  (cost=0.00..28125.00 rows=100 width=100)\n              Filter: (customer_id = $1)',
        caption: 'The plan in production: every request reads the whole table.',
      },
      {
        type: 'p',
        text: 'An on-call engineer then runs a plain `CREATE INDEX` on the hot table. It blocks every INSERT into `orders` for four minutes, and checkouts fail.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'A [[composite-index|composite index]] is sorted by its first column. With `created_at` first, all orders of customer 4211 are scattered across the whole index, so the index cannot be searched by `customer_id`. Staging had too few rows for the difference to show.',
      },
      {
        type: 'p',
        text: 'The hotfix made it worse: a plain `CREATE INDEX` takes a lock that blocks writes until the build finishes. On a busy table, that is an outage.',
      },
    ],
    fix: [
      {
        type: 'p',
        text: 'Build the right index without blocking writes using a [[concurrent-index-build|concurrent build]], confirm the plan, then remove the unused index.',
      },
      {
        type: 'code',
        lang: 'sql',
        code: 'CREATE INDEX CONCURRENTLY idx_orders_customer_created\n  ON orders (customer_id, created_at DESC);\n\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT * FROM orders WHERE customer_id = 4211\nORDER BY created_at DESC LIMIT 20;',
        caption: 'Expect: Limit -> Index Scan using idx_orders_customer_created, no Sort node.',
      },
      {
        type: 'code',
        lang: 'sql',
        code: 'DROP INDEX CONCURRENTLY idx_orders_created_customer;',
        caption:
          'Only after confirming nothing else uses it (check idx_scan in pg_stat_user_indexes).',
        destructive: true,
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Put the equality columns first and the ORDER BY or range column last: `(customer_id, created_at)`.',
          'Require EXPLAIN output in code review for new or changed queries, run against production-sized data.',
          'Lint migrations so CREATE INDEX and DROP INDEX on large tables must use CONCURRENTLY.',
          'Watch `pg_stat_user_indexes.idx_scan`: an index that stays at 0 costs write speed and gives nothing back.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-seq-vs-index',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: "`status = 'shipped'` matches 40% of the 1,000,000 ShopStack orders, and there is an index on `status`. On default HDD settings, which plan does the planner most likely pick?",
        },
      ],
      options: [
        { id: 'a', text: 'Index Scan, because an index is always faster than reading the table.' },
        {
          id: 'b',
          text: 'Seq Scan, because reading every page in order is cheaper than about 400,000 out-of-order row fetches.',
        },
        { id: 'c', text: 'Index Only Scan, because status is in the index.' },
        { id: 'd', text: 'No plan: the query is rejected as too expensive.' },
      ],
      correct: 'b',
      hints: [
        'Think about how many rows the index would hand back.',
        'Each row fetched through an index can cost a random page read (random_page_cost = 4), while reading the next page in sequence costs 1.',
        '400,000 random fetches at cost 4 is far more than reading all 15,625 pages once at cost 1.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'With 40% of rows matching, the index would trigger hundreds of thousands of random reads. A Seq Scan reads each page once, in order, so it is cheaper. Option C is wrong because `SELECT *` needs columns that are not in the index.',
        },
      ],
    },
    {
      id: 'q2-leftmost-prefix',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'The only index is on `(created_at, customer_id)`. The query is `SELECT * FROM orders WHERE customer_id = $1`. What can the index do for it?',
        },
      ],
      options: [
        { id: 'a', text: 'Search directly for customer_id, because the column is in the index.' },
        {
          id: 'b',
          text: 'Nothing useful for searching: customer_id is not the leading column, so its entries are scattered across the index.',
        },
        { id: 'c', text: 'Make the query an Index Only Scan.' },
      ],
      correct: 'b',
      hints: [
        'Think of a phone book sorted by last name, then first name. Can you find everyone called "Sam" quickly?',
        'A composite B-tree index is sorted by its first column. Later columns are only sorted within each value of the earlier ones.',
        'The leftmost-prefix rule: the filter must use the index’s first column for the index to be searchable.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The index is sorted by `created_at` first, so the entries for one customer are spread across the whole index. Reorder it to `(customer_id, created_at)` or add a separate index on `customer_id`.',
        },
      ],
    },
    {
      id: 'q3-index-only',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'Which changes help `SELECT customer_id, created_at FROM orders WHERE customer_id = $1` run as an Index Only Scan with few table visits? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'An index on (customer_id, created_at).' },
        { id: 'b', text: 'Running VACUUM so most pages are marked all-visible.' },
        { id: 'c', text: 'Adding total_cents to the SELECT list.' },
        { id: 'd', text: 'Raising random_page_cost.' },
      ],
      correct: ['a', 'b'],
      hints: [
        'An Index Only Scan needs two things to be true. Which options affect either of them?',
        'Every column the query reads must be in the index, and the visibility map must say the table page holds no recently changed rows.',
        'One option adds a column the index does not have; another only changes cost estimates for random reads.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The index must contain every column the query needs (A), and the [[visibility-map|visibility map]] must mark pages as all-visible (B, maintained by VACUUM). Adding `total_cents` (C) forces table visits. Raising `random_page_cost` (D) makes index plans look more expensive.',
        },
      ],
    },
    {
      id: 'q4-plan-pipeline',
      type: 'order',
      prompt: [
        {
          type: 'p',
          text: 'Put these steps in the order PostgreSQL performs them for the order history query.',
        },
      ],
      items: [
        { id: 'fetch', text: 'Fetch the matching rows from table pages.' },
        { id: 'stats', text: 'Read table statistics and estimate how many rows match.' },
        { id: 'send', text: 'orders-svc sends the SQL.' },
        { id: 'walk', text: 'Walk the B-tree index to the first matching entry.' },
        { id: 'pick', text: 'Compare candidate plan costs and pick the cheapest.' },
      ],
      correctOrder: ['send', 'stats', 'pick', 'walk', 'fetch'],
      hints: [
        'Planning happens before any data is read.',
        'The planner needs estimates before it can compare plans, and the executor needs a plan before it touches the index.',
        'The order is: send, estimate, pick, then the two executor steps (index first, table second).',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Planning (estimate, then pick) happens before execution. During execution, an Index Scan finds entries in the index first and then fetches each row from its table page.',
        },
      ],
    },
    {
      id: 'q5-pages',
      type: 'numeric',
      prompt: [
        {
          type: 'p',
          text: 'The `orders` table has 2,000,000 rows. Each row plus its overhead takes about 128 bytes, and a page holds 8,192 bytes. About how many pages does a Seq Scan read?',
        },
      ],
      unit: 'pages',
      answer: 31250,
      tolerance: 500,
      hints: [
        'First work out how many rows fit on one page.',
        'Rows per page = page size ÷ row size. Pages = total rows ÷ rows per page.',
        '8,192 ÷ 128 = 64 rows per page. Now divide 2,000,000 by 64.',
      ],
      explanation: [
        {
          type: 'p',
          text: '8,192 ÷ 128 = 64 rows per page, and 2,000,000 ÷ 64 = 31,250 pages. A Seq Scan reads all of them, which is why its cost grows with table size no matter how few rows match.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'query-planner',
    'seq-scan',
    'index-scan',
    'index-only-scan',
    'bitmap-heap-scan',
    'b-tree-index',
    'composite-index',
    'selectivity',
    'heap-page',
    'visibility-map',
    'random-page-cost',
    'explain',
    'correlation',
    'concurrent-index-build',
  ],
};
