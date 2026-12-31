import type { Lesson } from '../../../schema';
import { relationalModeling } from './relational-modeling';
import { acidTransactions } from './acid-transactions';
import { indexesQueryPlans } from './indexes-query-plans';
import { mvccVacuumBloat } from './mvcc-vacuum-bloat';
import { connectionPooling } from './connection-pooling';
import { objectStorage } from './object-storage';
import { redisCaching } from './redis-caching';
import { replicationPitr } from './replication-pitr';

export const databasesLessons: Lesson[] = [
  relationalModeling,
  acidTransactions,
  indexesQueryPlans,
  mvccVacuumBloat,
  connectionPooling,
  objectStorage,
  redisCaching,
  replicationPitr,
];
