import type { DrillScenario } from '../../sim/drills/engine';

export const labCRedisBoundary: DrillScenario = {
  id: 'lab-c-redis-boundary',
  title: 'Redis, Auth & Event Boundary: Infra or App?',
  stage: 5,
  trackId: 'databases',
  symptoms: ['slo-timeout'],
  summary: 'Users are logged out at random and analytics events lag 40 minutes, while database CPU looks fine.',
  miniLab: true,
  situation: [
    '21:30 support: "customers keep getting logged out mid-checkout". Analytics dashboards are 40 minutes behind.',
    'orders-db CPU is at 22%. API pods look healthy.',
    'One Redis instance, session-cache on 10.60.3.10, holds three things: the page cache, login sessions, and the analytics event queue (a list).',
  ],
  actions: [
    {
      id: 'auth-logs',
      label: 'kubectl -n shop logs deploy/auth-svc --since=30m | grep -c "session not found"',
      kind: 'inspect',
      sets: ['saw-auth'],
      output: ['1240', 'Sessions that existed a minute ago are gone from Redis. The JWTs are valid; the server-side session record is missing.'],
    },
    {
      id: 'info-memory',
      label: 'redis-cli -h 10.60.3.10 INFO memory | grep -E "used_memory_human|maxmemory_human"; redis-cli INFO stats | grep evicted_keys',
      kind: 'inspect',
      sets: ['saw-memory'],
      output: ['used_memory_human:3.98G', 'maxmemory_human:4.00G', 'evicted_keys:1208331', 'Redis is full and evicting keys constantly.'],
    },
    {
      id: 'policy',
      label: 'redis-cli -h 10.60.3.10 CONFIG GET maxmemory-policy',
      kind: 'inspect',
      sets: ['saw-policy'],
      output: ['1) "maxmemory-policy"', '2) "allkeys-lru"', 'Any key can be evicted, including sessions and the event queue, whenever the page cache grows.'],
    },
    {
      id: 'queue',
      label: 'redis-cli -h 10.60.3.10 LLEN events:analytics; kubectl -n shop logs deploy/analytics-consumer --tail=3',
      kind: 'inspect',
      sets: ['saw-consumer'],
      output: [
        '(integer) 2318804',
        'ERROR offset 88123: JSON parse error in event payload, retrying (attempt 41210)',
        'ERROR offset 88123: JSON parse error in event payload, retrying (attempt 41211)',
        'The consumer is stuck retrying one malformed event forever. That is an application bug, not a Redis problem.',
      ],
    },
    {
      id: 'split',
      label: 'Split roles: page cache on its own Redis with allkeys-lru; sessions and the queue on a Redis with noeviction, persistence and a memory alert.',
      kind: 'fix',
      needs: ['saw-memory', 'saw-policy'],
      sets: ['split-roles'],
      blockedOutput: ['Find out why keys disappear before redesigning anything.'],
      output: ['Cache can now evict freely. Sessions and queued events are never evicted; if that Redis fills up, writes fail loudly and an alert fires.', '"session not found" drops to 0.'],
    },
    {
      id: 'classify',
      label: 'Classify and hand over: logouts = infra (eviction policy), event lag = app (poison message). Open an app ticket with the log lines and propose a dead-letter queue.',
      kind: 'fix',
      needs: ['saw-consumer', 'saw-auth'],
      sets: ['classified'],
      blockedOutput: ['You need evidence from both the auth service and the consumer before you can say who owns what.'],
      output: ['Ticket APP-2291 opened for analytics-consumer with the failing offset and payload sample. Proposed: after 5 failures, move the event to events:analytics:dead and continue.'],
    },
    {
      id: 'flushall',
      label: 'redis-cli -h 10.60.3.10 FLUSHALL',
      kind: 'trap',
      trap: {
        title: 'FLUSHALL',
        why: 'It deletes every key on the instance: every customer is logged out at once, the queued analytics events are gone for good, and the cache starts cold, so the database takes the full read load.',
      },
      output: ['OK', 'All sessions deleted: every user logged out. 2.3 million queued events lost. Database read load triples.'],
    },
    {
      id: 'scale-api',
      label: 'Scale the API from 3 to 12 pods.',
      kind: 'trap',
      trap: {
        title: 'Scaling the API blindly',
        why: 'The API is not the bottleneck. More pods add more Redis connections and more cache writes, which makes eviction worse, and do nothing for a consumer stuck on one bad message.',
      },
      output: ['12 API pods running. Logouts continue. Redis eviction rate rises 30%.'],
    },
    {
      id: 'lru-queue',
      label: 'Move the event queue to its own Redis, also with allkeys-lru so it never fills up.',
      kind: 'trap',
      trap: {
        title: 'allkeys-lru on a job queue',
        why: 'A queue is durable data. With an evicting policy, a backlog makes Redis drop the oldest list or keys silently, so events vanish with no error. Queues need noeviction plus alerting, or a real queue or stream.',
      },
      output: ['When the backlog grows past maxmemory, Redis evicts events:analytics entirely. No error is logged anywhere.'],
    },
  ],
  goals: [
    { id: 'cause', text: 'Explain why sessions disappear', flags: ['saw-memory', 'saw-policy'] },
    { id: 'separate', text: 'Separate the evictable cache from durable sessions and queues', flags: ['split-roles'] },
    { id: 'classify', text: 'Classify each problem as infra or app, with evidence', flags: ['classified'] },
  ],
  hints: [
    'Two symptoms, maybe two causes. What do sessions, the cache and the queue have in common?',
    'Check memory, the eviction policy and the consumer logs separately. A cache may lose data; sessions and queues must not.',
    'allkeys-lru evicts sessions when the cache grows (infra fix: split instances, noeviction for durable data). The consumer is stuck on a malformed message (app fix: dead-letter queue).',
  ],
  takeaway: {
    prompt: 'Which Redis data can safely live under allkeys-lru?',
    options: [
      { id: 'a', text: 'Login sessions' },
      { id: 'b', text: 'A job or event queue' },
      { id: 'c', text: 'A page cache that can always be rebuilt from the database' },
    ],
    correct: 'c',
    explanation: 'Eviction is only safe for data you can recompute. Sessions and queued work are the only copy, so losing them is a bug that looks random to users.',
  },
  debrief: [
    'You stopped treating "Redis" as one thing: cache, session store and queue have different durability needs.',
    'You also drew the line between infra and app ownership with evidence, so the right team fixes the right bug.',
  ],
};
