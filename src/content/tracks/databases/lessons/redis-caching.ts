import type { Lesson } from '../../../schema';
import { redisCachingSummary } from '../summaries';

export const redisCaching: Lesson = {
  ...redisCachingSummary,

  mentalModel: {
    headline:
      'A cache is a fast, forgetful copy. The hard parts are deciding when to forget, and what happens the moment you do.',
    body: [
      {
        type: 'p',
        text: 'The ShopStack homepage shows "featured products". Building that list joins four tables and takes about 500 ms. It is the same for every visitor for a minute at a time, so recomputing it per request is wasteful. [[redis|Redis]] keeps data in memory and answers in under a millisecond.',
      },
      {
        type: 'p',
        text: 'The usual pattern is [[cache-aside]]: read from Redis; on a miss, query PostgreSQL and store the answer with a [[ttl|TTL]]. On writes, update the database and delete the cached key so the next read reloads it. The share of reads served from memory is the [[cache-hit-ratio|hit ratio]].',
      },
      {
        type: 'p',
        text: 'Memory is limited by `maxmemory`. When it is full, the [[eviction-policy|eviction policy]] decides what goes: `allkeys-lru` drops the least recently used key, `allkeys-lfu` the least frequently used, `volatile-ttl` only keys that have a TTL, and `noeviction` refuses new writes with an OOM error.',
      },
      {
        type: 'p',
        text: 'Expiry creates a sharp edge. When the homepage key expires, every request in the next 500 ms misses, and each one runs the expensive query: a [[cache-stampede|cache stampede]]. At 50 homepage requests per second, that is about 25 copies of the same slow query at once, exactly when the database can least afford it.',
      },
      {
        type: 'list',
        items: [
          '**Single-flight lock**: the first miss takes a short lock (`SET lock:key 1 NX PX 2000`) and rebuilds; others wait briefly or serve the old value.',
          '**Early refresh**: refresh a hot key shortly before it expires, so it never actually goes missing.',
          '**TTL jitter**: add a random ±10 to 20% to TTLs so keys loaded together do not expire together.',
        ],
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Cache-aside read and write paths',
    description:
      'catalog-svc reads product data from session-cache on 10.60.3.10. On a hit it returns immediately. On a miss it queries orders-db, then stores the result in Redis with a TTL. On a write it updates PostgreSQL first and deletes the cache key.',
    nodes: [
      {
        id: 'svc',
        label: 'catalog-svc',
        sublabel: 'GET product 4211',
        row: 0,
        col: 0,
        kind: 'service',
      },
      { id: 'redis', label: 'Redis', sublabel: '10.60.3.10:6379', row: 0, col: 1, kind: 'data' },
      { id: 'db', label: 'PostgreSQL', sublabel: 'source of truth', row: 1, col: 1, kind: 'data' },
      { id: 'admin', label: 'admin edit', sublabel: 'price change', row: 1, col: 0, kind: 'actor' },
    ],
    edges: [
      { from: 'svc', to: 'redis', label: 'GET (hit or miss)', step: 1 },
      { from: 'svc', to: 'db', label: 'on miss: SELECT', step: 2 },
      { from: 'db', to: 'redis', label: 'SET ... EX 60', step: 3 },
      { from: 'admin', to: 'db', label: 'UPDATE', step: 4 },
      { from: 'admin', to: 'redis', label: 'DEL key', step: 5 },
    ],
    steps: [
      { step: 1, text: 'Read the key from Redis first. A hit costs about 1 ms.' },
      { step: 2, text: 'On a miss, query PostgreSQL, the source of truth.' },
      { step: 3, text: 'Store the result with a TTL so stale data eventually expires.' },
      { step: 4, text: 'Writes go to the database first.' },
      { step: 5, text: 'Then delete the cached key. The next read reloads fresh data.' },
    ],
  },

  widget: {
    widgetId: 'cache-simulator',
    intro: [
      {
        type: 'p',
        text: 'Ninety seconds of catalog traffic against Redis with room for 300 of 2,000 keys. Key 0 is the expensive homepage list. Watch the hit ratio, database load and how many requests rebuild the homepage at the same moment.',
      },
    ],
    tasks: [
      'With the defaults, find the spikes in "Homepage key rebuilds". When do they happen?',
      'Switch on the single-flight lock. How many rebuilds per expiry are left?',
      'Raise maxmemory to 2000 keys, then lower it to 50. How do hit ratio and evictions change?',
      'Set TTL to "no expiry" and the policy to volatile-ttl. Why do writes start failing?',
    ],
  },

  trap: {
    title: 'The homepage that took down checkout every 60 seconds',
    scenario: [
      {
        type: 'p',
        text: 'The featured-products list is cached with a fixed 60-second TTL. A deploy job pre-warms the cache, so every popular key is loaded in the same second.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'orders-db CPU spikes to 100% every minute, on the minute. Checkout latency jumps at the same moments. The slow-query log shows 30 to 40 copies of the featured-products query starting within half a second.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'When the hot key expires, every request in the next 500 ms misses and rebuilds it: a [[cache-stampede]]. Because all keys were loaded together with the same [[ttl]], they also expire together, which multiplies the spike.',
      },
    ],
    fix: [
      {
        type: 'p',
        text: 'Let one request rebuild the key while the others wait briefly, and add jitter to TTLs.',
      },
      {
        type: 'code',
        lang: 'text',
        code: 'value = GET featured:home\nif value is missing:\n    if SET lock:featured:home 1 NX PX 2000:     # only one caller gets the lock\n        value = query_database()\n        SET featured:home value EX (60 + random(0..12))\n        DEL lock:featured:home\n    else:\n        sleep 50 ms, then GET featured:home again  # or serve a stale copy',
        caption: 'Single-flight rebuild with TTL jitter (pseudocode).',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Protect every expensive hot key with a lock or early refresh.',
          'Add TTL jitter, especially when keys are loaded in bulk.',
          'Set `maxmemory-policy allkeys-lru` (or lfu) for a pure cache. The default `noeviction` turns a full cache into write errors.',
          'Alert on hit ratio drops and on database query rate, not only on Redis health.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-cache-aside-write',
      type: 'order',
      prompt: [
        {
          type: 'p',
          text: 'An admin changes a product price. Put the cache-aside steps in order.',
        },
      ],
      items: [
        {
          id: 'reload',
          text: 'The next read misses and loads the new price from PostgreSQL into Redis.',
        },
        { id: 'update', text: 'UPDATE the price in PostgreSQL.' },
        { id: 'delete', text: 'DEL the product key in Redis.' },
      ],
      correctOrder: ['update', 'delete', 'reload'],
      hints: [
        'Which store is the source of truth?',
        'Change the truth first, then invalidate the copy.',
        'Update, delete, and let the next read reload.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Write to the database first, then delete the cached key. If you deleted first, a read in between could reload the old price and cache it again.',
        },
      ],
    },
    {
      id: 'q2-stampede-count',
      type: 'numeric',
      prompt: [
        {
          type: 'p',
          text: 'The homepage key gets 60 requests per second and takes 500 ms to rebuild. Without protection, about how many requests rebuild it at the same time when it expires?',
        },
      ],
      unit: 'requests',
      answer: 30,
      tolerance: 3,
      hints: [
        'Every request that arrives before the first rebuild finishes will also miss.',
        'Count the requests that arrive during the rebuild window.',
        '60 per second x 0.5 seconds.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'About 60 x 0.5 = 30 requests miss before the key is back, and each one runs the expensive query. A single-flight lock brings this down to one.',
        },
      ],
    },
    {
      id: 'q3-eviction',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'session-cache is full. It uses maxmemory-policy noeviction. What does the app see?',
        },
      ],
      options: [
        { id: 'a', text: 'Old keys are dropped automatically.' },
        {
          id: 'b',
          text: 'Writes fail with "OOM command not allowed when used memory > maxmemory".',
        },
        { id: 'c', text: 'Redis grows past maxmemory.' },
      ],
      correct: 'b',
      hints: [
        'The name of the policy says what it will not do.',
        'Without eviction, there is no room for new keys.',
        'Redis rejects commands that would add memory.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'noeviction never removes keys, so commands that need memory fail with an OOM error. For a cache, use allkeys-lru or allkeys-lfu.',
        },
      ],
    },
    {
      id: 'q4-protection',
      type: 'multi',
      prompt: [
        { type: 'p', text: 'Which techniques reduce cache stampedes? Select all that apply.' },
      ],
      options: [
        { id: 'a', text: 'A short lock so only one request rebuilds a missing key.' },
        { id: 'b', text: 'Refreshing hot keys shortly before they expire.' },
        { id: 'c', text: 'Random jitter on TTLs.' },
        { id: 'd', text: 'Shorter TTLs on hot keys.' },
      ],
      correct: ['a', 'b', 'c'],
      hints: [
        'A stampede is many simultaneous rebuilds of the same key, or many keys expiring together.',
        'Good answers either limit rebuilders or avoid synchronized expiry.',
        'Shorter TTLs make expiries happen more often, not less.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Locks limit rebuilders to one, early refresh avoids the expiry entirely, and jitter spreads expiries over time. Shorter TTLs make stampedes more frequent.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'redis',
    'cache-aside',
    'ttl',
    'eviction-policy',
    'cache-hit-ratio',
    'cache-stampede',
  ],
};
