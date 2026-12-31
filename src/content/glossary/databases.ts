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

  // 1.1 Relational modeling
  {
    id: 'relational-table',
    term: 'Table (relation)',
    aliases: ['relation', 'row', 'column'],
    trackIds: ['databases'],
    definition:
      'A named set of rows that all have the same columns, like one sheet in a spreadsheet with strict column types. Each row describes one thing, such as one customer or one order.',
    example: 'ShopStack has customers, orders, order_items and products tables.',
    related: ['primary-key', 'normalization'],
  },
  {
    id: 'primary-key',
    term: 'Primary key',
    aliases: ['pk', 'composite key'],
    trackIds: ['databases'],
    definition:
      'The column, or combination of columns, whose value is unique for every row in a table. The database refuses a second row with the same key.',
    example: 'order_items uses the composite key (order_id, product_id).',
    related: ['foreign-key', 'functional-dependency'],
  },
  {
    id: 'foreign-key',
    term: 'Foreign key',
    aliases: ['fk', 'references'],
    trackIds: ['databases'],
    definition:
      "A column that holds another table's primary key, so rows can be joined back together. A foreign key constraint stops you from pointing at a row that does not exist.",
    example: 'orders.customer_id references customers.customer_id.',
    related: ['primary-key', 'sql-join'],
  },
  {
    id: 'sql-join',
    term: 'JOIN',
    aliases: ['join', 'inner join'],
    trackIds: ['databases'],
    definition:
      'A query step that combines rows from two tables where a key matches. Normalized data is stored apart and reassembled with joins when you read it.',
    related: ['foreign-key'],
  },
  {
    id: 'functional-dependency',
    term: 'Functional dependency',
    aliases: ['fd', 'determines'],
    trackIds: ['databases'],
    definition:
      'A rule that one set of columns decides the value of another, written A → B. If you know the customer_id, you know the customer_email.',
    related: ['normalization', 'primary-key'],
  },
  {
    id: 'normalization',
    term: 'Normalization (1NF, 2NF, 3NF)',
    aliases: ['normal form', '1nf', '2nf', '3nf', 'third normal form'],
    trackIds: ['databases'],
    definition:
      'Splitting data into tables so every fact is stored exactly once. 1NF means one value per cell, 2NF removes facts that depend on part of a composite key, and 3NF removes facts that depend on a non-key column.',
    related: ['functional-dependency', 'data-anomaly'],
  },
  {
    id: 'data-anomaly',
    term: 'Update, insert and delete anomalies',
    aliases: ['update anomaly', 'insert anomaly', 'delete anomaly', 'anomaly'],
    trackIds: ['databases'],
    definition:
      'Bugs caused by storing the same fact in many rows: an update misses a copy, a new fact cannot be stored on its own, or deleting one row deletes an unrelated fact. Normalization removes them by design.',
    related: ['normalization'],
  },
  // 1.2 ACID and transactions
  {
    id: 'transaction',
    term: 'Transaction',
    aliases: ['begin', 'commit', 'rollback'],
    trackIds: ['databases'],
    definition:
      'A group of statements that succeed or fail as one unit, started with BEGIN and ended with COMMIT or ROLLBACK. Other sessions never see half of it.',
    example: 'Checkout inserts the order, its items and the payment in one transaction.',
    related: ['acid', 'isolation-level'],
  },
  {
    id: 'acid',
    term: 'ACID',
    aliases: ['atomicity', 'consistency', 'isolation', 'durability'],
    trackIds: ['databases'],
    definition:
      'The four promises of a transaction: Atomic (all or nothing), Consistent (rules hold), Isolated (concurrent transactions do not corrupt each other), Durable (a commit survives a crash). Isolation is the one with settings and trade-offs.',
    related: ['transaction', 'isolation-level', 'wal'],
  },
  {
    id: 'isolation-level',
    term: 'Isolation level',
    aliases: ['read committed', 'repeatable read', 'serializable'],
    trackIds: ['databases'],
    definition:
      'How much a transaction is shielded from others running at the same time. PostgreSQL offers Read Committed (the default), Repeatable Read and Serializable, from least to most protection.',
    related: ['snapshot', 'serialization-failure', 'lost-update'],
  },
  {
    id: 'lost-update',
    term: 'Lost update',
    aliases: ['read-modify-write race', 'race condition'],
    trackIds: ['databases'],
    definition:
      "Two sessions read the same value, both compute a new one, and the second write silently overwrites the first. The first session's change disappears with no error.",
    example: 'Two checkouts both read stock 10 and both write 9.',
    related: ['row-lock', 'isolation-level'],
  },
  {
    id: 'row-lock',
    term: 'Row lock',
    aliases: ['select for update', 'for update', 'lock wait'],
    trackIds: ['databases'],
    definition:
      'A lock a transaction takes on a row when it updates it, or when it reads it with SELECT FOR UPDATE. Another transaction that wants to change the same row waits until the first commits or rolls back.',
    related: ['lost-update', 'deadlock'],
  },
  {
    id: 'deadlock',
    term: 'Deadlock',
    aliases: ['deadlock detected'],
    trackIds: ['databases'],
    definition:
      'Two transactions each wait for a lock the other one holds, so neither can continue. PostgreSQL detects this and aborts one of them with "deadlock detected".',
    related: ['row-lock'],
  },
  {
    id: 'snapshot',
    term: 'Snapshot',
    aliases: ['mvcc snapshot'],
    trackIds: ['databases'],
    definition:
      'The set of committed changes a statement or transaction is allowed to see. Under Repeatable Read the snapshot is taken at the first query and reused, so repeated reads return the same data.',
    related: ['isolation-level', 'mvcc'],
  },
  {
    id: 'serialization-failure',
    term: 'Serialization failure',
    aliases: ['could not serialize access', 'sqlstate 40001'],
    trackIds: ['databases'],
    definition:
      'An error (SQLSTATE 40001) that Repeatable Read or Serializable raises instead of allowing an unsafe interleaving. The application is expected to retry the whole transaction.',
    related: ['isolation-level'],
  },
  {
    id: 'wal',
    term: 'Write-Ahead Log (WAL)',
    aliases: ['wal', 'redo log', 'transaction log', 'fsync'],
    trackIds: ['databases'],
    definition:
      'An append-only file where PostgreSQL records every change before it touches the table files. COMMIT returns once the WAL is safely on disk, which is what makes commits survive a crash and what replicas and backups replay.',
    related: ['acid', 'pitr', 'streaming-replication'],
  },
  // 1.4 MVCC
  {
    id: 'mvcc',
    term: 'MVCC (multi-version concurrency control)',
    aliases: ['multiversion', 'row version', 'tuple'],
    trackIds: ['databases'],
    definition:
      'Instead of overwriting a row, PostgreSQL writes a new version and keeps the old one for transactions that still need it. Readers never block writers, at the cost of old versions to clean up.',
    related: ['dead-tuple', 'vacuum', 'snapshot'],
  },
  {
    id: 'dead-tuple',
    term: 'Dead tuple',
    aliases: ['dead row', 'dead row version'],
    trackIds: ['databases'],
    definition:
      'An old row version left behind by an UPDATE or DELETE that no running transaction can see any more. It still takes space until VACUUM marks it reusable.',
    related: ['mvcc', 'vacuum', 'table-bloat'],
  },
  {
    id: 'vacuum',
    term: 'VACUUM',
    aliases: ['vacuum full', 'pg_repack'],
    trackIds: ['databases'],
    definition:
      'The maintenance command that marks dead tuples as free space for new rows and updates the visibility map. Plain VACUUM does not shrink the file; VACUUM FULL rewrites the table but locks it while it runs.',
    related: ['autovacuum', 'dead-tuple', 'visibility-map'],
  },
  {
    id: 'autovacuum',
    term: 'Autovacuum',
    aliases: ['autovacuum_vacuum_scale_factor', 'autovacuum_vacuum_threshold'],
    trackIds: ['databases'],
    definition:
      'A background process that runs VACUUM on a table once dead tuples exceed threshold + scale_factor x live rows (50 + 0.2 x rows by default). On big, busy tables the default waits too long.',
    related: ['vacuum', 'table-bloat'],
  },
  {
    id: 'table-bloat',
    term: 'Table bloat',
    aliases: ['bloat'],
    trackIds: ['databases'],
    definition:
      'Space in a table file taken by dead or empty row slots instead of live data. A bloated table is slower to scan and back up, and it stays big until it is rewritten.',
    related: ['dead-tuple', 'vacuum'],
  },
  {
    id: 'xmin-horizon',
    term: 'xmin horizon',
    aliases: ['oldest transaction', 'backend_xmin'],
    trackIds: ['databases'],
    definition:
      'The oldest snapshot any session still holds. VACUUM cannot remove row versions newer than it, so one old open transaction stops cleanup for the whole database.',
    related: ['idle-in-transaction', 'vacuum'],
  },
  {
    id: 'idle-in-transaction',
    term: 'Idle in transaction',
    aliases: ['idle_in_transaction_session_timeout', 'long-running transaction'],
    trackIds: ['databases'],
    definition:
      'A session that ran BEGIN and is now waiting without committing. It holds its snapshot and locks the whole time, which blocks vacuum and can block other writers.',
    related: ['xmin-horizon'],
  },
  // 1.5 Pooling
  {
    id: 'connection-pool',
    term: 'Connection pool',
    aliases: ['pool', 'pool size'],
    trackIds: ['databases'],
    definition:
      'A set of already-open database connections that requests borrow and return. Opening a PostgreSQL connection costs a new server process, so apps reuse them.',
    related: ['pgbouncer', 'max-connections'],
  },
  {
    id: 'max-connections',
    term: 'max_connections',
    aliases: ['too many clients', 'superuser_reserved_connections'],
    trackIds: ['databases'],
    definition:
      'The PostgreSQL limit on open connections (100 by default), a few of which are reserved for superusers. Past the limit new connections fail with "FATAL: sorry, too many clients already".',
    related: ['connection-pool', 'pgbouncer'],
  },
  {
    id: 'pgbouncer',
    term: 'PgBouncer',
    aliases: ['pooler', 'connection pooler'],
    trackIds: ['databases'],
    definition:
      'A small proxy that accepts thousands of client connections and shares a few real PostgreSQL connections between them. Apps connect to it as if it were the database.',
    example: 'ShopStack runs PgBouncer on 10.60.2.5:6432 in front of orders-db.',
    related: ['pool-mode', 'connection-pool'],
  },
  {
    id: 'pool-mode',
    term: 'Pool mode (session vs transaction)',
    aliases: ['transaction pooling', 'session pooling', 'pool_mode'],
    trackIds: ['databases'],
    definition:
      'How long PgBouncer lends a server connection to a client: for the whole session, or only for one transaction. Transaction mode shares connections far better but breaks session features like SET and advisory locks.',
    related: ['pgbouncer'],
  },
  {
    id: 'offered-load',
    term: 'Offered load and utilization',
    aliases: ['utilization', 'erlang', 'queueing', "little's law"],
    trackIds: ['databases'],
    definition:
      'Offered load is requests per second times seconds per request: how many connections are busy on average. Divide it by the pool size to get utilization; near 100% the wait queue grows explosively.',
    example: '800 req/s x 0.015 s = 12 busy connections on average.',
    related: ['connection-pool'],
  },
  // 1.6 Replication and backups
  {
    id: 'streaming-replication',
    term: 'Streaming replication',
    aliases: ['replica', 'standby', 'read replica'],
    trackIds: ['databases'],
    definition:
      'A standby server continuously receives the WAL from the primary and replays it, so it holds a near-live copy. It copies every change, including mistakes.',
    related: ['wal', 'replication-lag', 'failover'],
  },
  {
    id: 'replication-lag',
    term: 'Replication lag',
    aliases: ['lag', 'synchronous commit', 'async replication'],
    trackIds: ['databases'],
    definition:
      'How far a replica is behind the primary. With asynchronous replication, commits in that window are lost if the primary dies; synchronous replication waits for the replica on every commit to avoid it.',
    related: ['streaming-replication', 'rpo'],
  },
  {
    id: 'failover',
    term: 'Failover',
    aliases: ['promotion', 'promote'],
    trackIds: ['databases'],
    definition:
      'Promoting a replica to be the new primary when the old one fails, then pointing clients at it. It takes detection time, promotion time and time for clients to reconnect.',
    related: ['streaming-replication', 'rto'],
  },
  {
    id: 'rpo',
    term: 'RPO (recovery point objective)',
    aliases: ['recovery point objective', 'data loss'],
    trackIds: ['databases'],
    definition:
      'The most data you are willing to lose, measured in time. An RPO of 5 minutes means you can lose at most the last 5 minutes of writes.',
    related: ['rto', 'pitr'],
  },
  {
    id: 'rto',
    term: 'RTO (recovery time objective)',
    aliases: ['recovery time objective', 'downtime'],
    trackIds: ['databases'],
    definition:
      'The longest you are willing to be down before service is restored. Restoring a large database from backup can take hours, which is why RTO must be measured, not guessed.',
    related: ['rpo', 'failover'],
  },
  {
    id: 'base-backup',
    term: 'Base backup',
    aliases: ['full backup', 'pg_basebackup', 'snapshot backup'],
    trackIds: ['databases'],
    definition:
      'A full physical copy of the database files taken at one moment. Recovery starts from a base backup and then replays WAL forward.',
    related: ['pitr', 'wal'],
  },
  {
    id: 'pitr',
    term: 'Point-in-time recovery (PITR)',
    aliases: ['pitr', 'wal archiving', 'archive_timeout', 'recovery_target_time'],
    trackIds: ['databases'],
    definition:
      'Restoring a base backup and replaying archived WAL up to a chosen moment, such as one second before a bad migration. It needs continuous WAL archiving to be set up before the accident.',
    related: ['base-backup', 'wal', 'rpo'],
  },
  // 1.7 Object storage
  {
    id: 'object-storage',
    term: 'Object storage',
    aliases: ['blob storage', 's3-compatible'],
    trackIds: ['databases'],
    definition:
      'A service that stores whole files (objects) under keys in buckets and serves them over HTTP. It is cheap and nearly limitless, but you replace objects whole instead of editing them in place.',
    example: 'ShopStack keeps product images and PDF invoices in the assets bucket.',
    related: ['bucket', 'object-versioning'],
  },
  {
    id: 'bucket',
    term: 'Bucket and object key',
    aliases: ['bucket', 'object key', 'prefix'],
    trackIds: ['databases'],
    definition:
      'A bucket is a named container of objects with its own settings such as versioning and lifecycle rules. A key like catalog/hero.png names an object; the slash is part of the name, not a real folder.',
    related: ['object-storage'],
  },
  {
    id: 'object-versioning',
    term: 'Object versioning',
    aliases: ['versioning', 'version id', 'noncurrent version', 'suspended versioning'],
    trackIds: ['databases'],
    definition:
      'A bucket setting that keeps every previous version of an object when it is overwritten or deleted. Once enabled it can only be suspended, not switched off.',
    related: ['delete-marker', 'lifecycle-rule'],
  },
  {
    id: 'delete-marker',
    term: 'Delete marker',
    aliases: ['soft delete'],
    trackIds: ['databases'],
    definition:
      'In a versioned bucket, a DELETE adds a placeholder version that makes the object look gone. Removing the marker brings the previous version back.',
    related: ['object-versioning'],
  },
  {
    id: 'lifecycle-rule',
    term: 'Lifecycle rule',
    aliases: ['lifecycle policy', 'expiration', 'storage class transition', 'cold tier'],
    trackIds: ['databases'],
    definition:
      'A bucket rule that automatically moves objects to a cheaper storage tier or deletes old versions after a number of days. It keeps versioning affordable, and a too-aggressive rule silently deletes your safety net.',
    related: ['object-versioning'],
  },
  // 1.8 Caching
  {
    id: 'redis',
    term: 'Redis',
    aliases: ['in-memory store', 'key-value store'],
    trackIds: ['databases'],
    definition:
      'An in-memory key-value store that answers in well under a millisecond. It is commonly used as a cache in front of a slower database.',
    example: 'ShopStack runs session-cache on 10.60.3.10:6379.',
    related: ['cache-aside', 'eviction-policy'],
  },
  {
    id: 'cache-aside',
    term: 'Cache-aside',
    aliases: ['lazy loading', 'look-aside cache'],
    trackIds: ['databases'],
    definition:
      'The app checks the cache first; on a miss it reads the database and stores the result in the cache. On writes it updates the database and deletes the cached copy.',
    related: ['ttl', 'cache-hit-ratio'],
  },
  {
    id: 'ttl',
    term: 'TTL (time to live)',
    aliases: ['expire', 'expiry', 'jitter'],
    trackIds: ['databases'],
    definition:
      'How long a cached value is kept before it expires and must be reloaded. Adding random jitter to TTLs stops many keys from expiring at the same moment.',
    related: ['cache-aside', 'cache-stampede'],
  },
  {
    id: 'eviction-policy',
    term: 'Eviction policy (maxmemory-policy)',
    aliases: ['lru', 'lfu', 'allkeys-lru', 'volatile-ttl', 'noeviction', 'maxmemory'],
    trackIds: ['databases'],
    definition:
      'What Redis does when it reaches maxmemory: evict the least recently used key (LRU), the least frequently used (LFU), the one expiring soonest, or refuse new writes (noeviction). The default, noeviction, is wrong for a pure cache.',
    related: ['redis', 'cache-hit-ratio'],
  },
  {
    id: 'cache-hit-ratio',
    term: 'Cache hit ratio',
    aliases: ['hit rate', 'miss rate'],
    trackIds: ['databases'],
    definition:
      'The share of reads answered from the cache. Going from 90% to 99% cuts database reads by ten times, so small changes matter a lot.',
    related: ['cache-aside'],
  },
  {
    id: 'cache-stampede',
    term: 'Cache stampede',
    aliases: ['thundering herd', 'dog-piling', 'single-flight', 'request coalescing'],
    trackIds: ['databases'],
    definition:
      'When a popular key expires, every request that misses at the same moment queries the database for it at once. Single-flight locks or refreshing the key early let one request rebuild it while the others wait or use the old value.',
    related: ['ttl', 'cache-aside'],
  },
];
