import type { LessonSummary } from '../../schema';

/**
 * Eagerly loaded lesson summaries for the Databases track, in teaching order.
 * Full lessons are lazy-loaded from ./lessons.
 */
export const relationalModelingSummary: LessonSummary = {
  id: 'relational-modeling',
  trackId: 'databases',
  title: 'Relational Modeling & Normalization',
  summary: 'Turn a messy orders spreadsheet into tables that can never disagree with themselves.',
  tier: 'beginner',
  minutes: 30,
  tags: ['sql', 'schema', 'primary key', 'foreign key', '1nf', '2nf', '3nf'],
  prerequisites: [],
  questionCount: 4,
  stage: 4,
  symptoms: [],
};

export const acidTransactionsSummary: LessonSummary = {
  id: 'acid-transactions',
  trackId: 'databases',
  title: 'ACID & Transactions',
  summary:
    'Why two checkouts at the same moment can sell one item twice, and how isolation levels and the WAL prevent it.',
  tier: 'beginner',
  minutes: 35,
  tags: ['transactions', 'isolation', 'locks', 'wal', 'durability', 'postgresql'],
  prerequisites: ['databases/relational-modeling'],
  questionCount: 4,
  stage: 4,
  symptoms: ['db-locks'],
};

export const indexesQueryPlansSummary: LessonSummary = {
  id: 'indexes-query-plans',
  trackId: 'databases',
  title: 'Indexes & Query Plans',
  summary:
    'Why the database sometimes reads the whole table, and how the right index makes a query 300x cheaper.',
  tier: 'intermediate',
  minutes: 35,
  tags: ['postgresql', 'performance', 'explain', 'b-tree', 'seq scan', 'index scan'],
  prerequisites: ['databases/relational-modeling'],
  questionCount: 5,
  stage: 4,
  symptoms: ['slo-timeout'],
};

export const mvccVacuumBloatSummary: LessonSummary = {
  id: 'mvcc-vacuum-bloat',
  trackId: 'databases',
  title: 'MVCC, Autovacuum & Table Bloat',
  summary:
    'Every UPDATE leaves an old row behind. See who cleans it up, and how one forgotten transaction makes a table balloon.',
  tier: 'intermediate',
  minutes: 30,
  tags: ['mvcc', 'vacuum', 'autovacuum', 'bloat', 'dead tuples', 'postgresql'],
  prerequisites: ['databases/acid-transactions'],
  questionCount: 4,
  stage: 5,
  symptoms: ['db-locks', 'slo-timeout'],
};

export const connectionPoolingSummary: LessonSummary = {
  id: 'connection-pooling',
  trackId: 'databases',
  title: 'Connection Pooling with PgBouncer',
  summary:
    'Scaling the app from 4 to 12 replicas can take checkout down. Learn why, and size pools with a queueing model.',
  tier: 'intermediate',
  minutes: 30,
  tags: ['pgbouncer', 'connections', 'max_connections', 'pool', 'postgresql', 'queueing'],
  prerequisites: ['databases/acid-transactions', 'devops/linux-fundamentals'],
  questionCount: 4,
  stage: 5,
  symptoms: ['db-locks', 'slo-timeout'],
};

export const objectStorageSummary: LessonSummary = {
  id: 'object-storage',
  trackId: 'databases',
  title: 'Object Storage & Versioning',
  summary:
    'Store product images and invoices as objects, and make an accidental delete a two-click recovery.',
  tier: 'intermediate',
  minutes: 25,
  tags: ['object storage', 's3', 'bucket', 'versioning', 'lifecycle', 'delete marker'],
  prerequisites: ['devops/linux-fundamentals'],
  questionCount: 3,
  stage: 4,
  symptoms: ['cost-leak'],
};

export const redisCachingSummary: LessonSummary = {
  id: 'redis-caching',
  trackId: 'databases',
  title: 'Redis Caching Patterns',
  summary:
    'Cache-aside, TTLs and eviction policies, and how one hot key expiring can stampede the database.',
  tier: 'production',
  minutes: 35,
  tags: ['redis', 'cache', 'cache-aside', 'ttl', 'eviction', 'lru', 'stampede'],
  prerequisites: ['databases/indexes-query-plans', 'databases/connection-pooling'],
  questionCount: 4,
  stage: 5,
  symptoms: ['slo-timeout'],
};

export const replicationPitrSummary: LessonSummary = {
  id: 'replication-pitr',
  trackId: 'databases',
  title: 'Replication, Failover & PITR Backups',
  summary:
    'Replicas protect against a dead server, not a bad migration. Calculate real RPO and RTO for each kind of disaster.',
  tier: 'production',
  minutes: 40,
  tags: ['replication', 'failover', 'backup', 'pitr', 'wal', 'rpo', 'rto', 'disaster recovery'],
  prerequisites: ['databases/mvcc-vacuum-bloat', 'databases/connection-pooling'],
  questionCount: 4,
  stage: 5,
  symptoms: ['bad-deploy'],
};

export const databasesLessonIndex: LessonSummary[] = [
  relationalModelingSummary,
  acidTransactionsSummary,
  indexesQueryPlansSummary,
  mvccVacuumBloatSummary,
  connectionPoolingSummary,
  objectStorageSummary,
  redisCachingSummary,
  replicationPitrSummary,
];
