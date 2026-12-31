import type { GlossaryTerm } from '../schema';

export const databasesGlossary: GlossaryTerm[] = [
  {
    id: 'query-planner',
    term: 'Query planner',
    aliases: ['optimizer', 'query optimizer', 'planner'],
    trackIds: ['databases'],
    definition:
      'The part of the database that decides how to run a query. It estimates the cost of several possible plans and picks the cheapest one.',
    example:
      'For the ShopStack order history page, the planner chooses between reading the whole orders table and using an index.',
    related: ['explain', 'selectivity', 'seq-scan', 'index-scan'],
  },
  {
    id: 'seq-scan',
    term: 'Seq Scan (sequential scan)',
    aliases: ['sequential scan', 'full table scan'],
    trackIds: ['databases'],
    definition:
      'A plan step that reads every page of a table from start to finish and checks each row. It is the cheapest choice when a query needs a large share of the rows.',
    related: ['index-scan', 'heap-page', 'selectivity'],
  },
  {
    id: 'index-scan',
    term: 'Index Scan',
    aliases: ['index lookup'],
    trackIds: ['databases'],
    definition:
      'A plan step that walks a B-tree index to find matching entries, then fetches each matching row from the table. It is fast when only a few rows match.',
    related: ['b-tree-index', 'index-only-scan', 'bitmap-heap-scan', 'random-page-cost'],
  },
  {
    id: 'index-only-scan',
    term: 'Index Only Scan',
    aliases: ['covering index scan'],
    trackIds: ['databases'],
    definition:
      'An index scan that answers the query from the index alone, without visiting the table. It works only when every needed column is in the index and the visibility map marks the table pages as all-visible.',
    example:
      'SELECT customer_id, created_at with an index on (customer_id, created_at) can skip the orders table entirely.',
    related: ['index-scan', 'visibility-map', 'composite-index'],
  },
  {
    id: 'bitmap-heap-scan',
    term: 'Bitmap Heap Scan',
    aliases: ['bitmap scan', 'bitmap index scan'],
    trackIds: ['databases'],
    definition:
      'A two-phase plan step that first collects the locations of matching rows from an index into a bitmap, then reads those table pages in physical order. It sits between an Index Scan and a Seq Scan when a moderate number of rows match.',
    related: ['index-scan', 'seq-scan', 'heap-page'],
  },
  {
    id: 'b-tree-index',
    term: 'B-tree index',
    aliases: ['btree', 'index'],
    trackIds: ['databases'],
    definition:
      'A sorted, balanced tree of column values that point to table rows. It finds one value or a range of values in a handful of page reads, even in a table with millions of rows.',
    related: ['composite-index', 'index-scan'],
  },
  {
    id: 'composite-index',
    term: 'Composite index',
    aliases: ['multi-column index', 'leftmost prefix', 'leftmost-prefix rule'],
    trackIds: ['databases'],
    definition:
      'An index on several columns, sorted by the first column, then by the second, and so on. A query can search it efficiently only by its leading (leftmost) columns.',
    example:
      'An index on (customer_id, created_at) serves WHERE customer_id = $1 ORDER BY created_at, but not WHERE created_at > $1 alone.',
    related: ['b-tree-index', 'index-scan'],
  },
  {
    id: 'selectivity',
    term: 'Selectivity',
    aliases: ['filter selectivity'],
    trackIds: ['databases'],
    definition:
      'The fraction of rows a filter keeps, from 0 to 1. A filter that matches 10 of 1,000,000 rows has a selectivity of 0.00001, which is highly selective.',
    related: ['query-planner', 'seq-scan'],
  },
  {
    id: 'heap-page',
    term: 'Page (heap page)',
    aliases: ['page', 'block', 'heap'],
    trackIds: ['databases'],
    definition:
      'A fixed-size block of storage (8 KB in PostgreSQL) that holds table rows. The database reads and caches data one page at a time, so planner costs are counted mostly in pages.',
    related: ['seq-scan', 'random-page-cost'],
  },
  {
    id: 'visibility-map',
    term: 'Visibility map',
    aliases: ['all-visible'],
    trackIds: ['databases'],
    definition:
      'A small per-table map that records which pages contain only rows that every transaction can see. Index Only Scans use it to skip visiting those pages, and VACUUM keeps it up to date.',
    related: ['index-only-scan'],
  },
  {
    id: 'random-page-cost',
    term: 'random_page_cost',
    aliases: ['random page cost', 'seq_page_cost'],
    trackIds: ['databases'],
    definition:
      'A PostgreSQL planner setting for the relative cost of reading a page out of order, where reading the next page in sequence costs 1. The default of 4 suits spinning disks, and values near 1.1 are common on SSDs.',
    related: ['query-planner', 'heap-page'],
  },
  {
    id: 'explain',
    term: 'EXPLAIN',
    aliases: ['explain analyze', 'query plan', 'execution plan'],
    trackIds: ['databases'],
    definition:
      'A command that shows the plan the database chose for a query, with estimated costs and row counts. EXPLAIN ANALYZE also runs the query and reports the actual times and rows.',
    example: 'EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 4211;',
    related: ['query-planner'],
  },
  {
    id: 'correlation',
    term: 'Correlation (physical order)',
    aliases: ['physical correlation'],
    trackIds: ['databases'],
    definition:
      'How closely the physical order of rows on disk follows the sorted order of a column, from -1 to 1. High correlation makes index scans cheaper because neighbouring index entries point to the same pages.',
    example: 'ShopStack orders are inserted over time, so created_at has a correlation close to 1.',
    related: ['index-scan', 'heap-page'],
  },
  {
    id: 'concurrent-index-build',
    term: 'CREATE INDEX CONCURRENTLY',
    aliases: ['concurrent index', 'online index build'],
    trackIds: ['databases'],
    definition:
      'A way to build an index while normal reads and writes keep running. It takes longer than a plain CREATE INDEX, which blocks writes to the table until it finishes.',
    related: ['b-tree-index'],
  },
];
