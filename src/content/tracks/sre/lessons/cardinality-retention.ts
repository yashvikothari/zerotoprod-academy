import type { Lesson } from '../../../schema';
import { cardinalityRetentionSummary } from '../summaries';

export const cardinalityRetention: Lesson = {
  ...cardinalityRetentionSummary,

  mentalModel: {
    headline: 'Metrics are cheap counters, logs are detailed events, traces follow one request. Every unique set of label values is a separate series you pay to store.',
    body: [
      {
        type: 'p',
        text: 'Use the right [[three-signals|signal]]. Metrics answer "how many, how fast" cheaply and are what alerts use. Logs answer "what exactly happened" for one event. Traces answer "where did this one slow request spend its time" across services. [[opentelemetry|OpenTelemetry]] (OTel) gives you one SDK and one collector for all three.',
      },
      {
        type: 'p',
        text: 'Prometheus [[push-vs-scrape|scrapes]]: it pulls `/metrics` from every target every 15 seconds, so a dead target shows up as `up == 0`. Short batch jobs that finish before a scrape push to a gateway instead, and OTel can push to a collector. Pull is the default for long-running services.',
      },
      {
        type: 'p',
        text: 'Every unique combination of label values creates a new time series. That count is [[cardinality|cardinality]]. 40 metrics × 12 services × 5 methods × 8 status codes is 19,200 series. Add `user_id` with 50,000 values and you get 960 million, and Prometheus runs out of memory.',
      },
      {
        type: 'p',
        text: 'The TSDB keeps data until the first [[tsdb-retention|retention limit]] it hits: time (`--storage.tsdb.retention.time=30d`) or size (`--storage.tsdb.retention.size=200GB`). If cardinality grows, the size cap quietly cuts your 30 days down to 4, and the month-over-month dashboard goes blank.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Labels for bounded values only',
        text: 'Good labels have a handful of values: service, method, status class. User IDs, order IDs, full URLs and email addresses belong in logs or trace attributes.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Three signals through one collector',
    description:
      'Services emit metrics, logs and traces through the OpenTelemetry SDK. Prometheus scrapes metrics directly. The OTel collector receives traces and logs and sends them to their stores. Grafana queries all three, linking a metric spike to traces and logs by trace id.',
    nodes: [
      { id: 'svc', label: 'checkout', sublabel: 'OTel SDK', row: 0, col: 0, kind: 'service' },
      { id: 'prom', label: 'Prometheus', sublabel: 'scrape', row: 0, col: 1, kind: 'data' },
      { id: 'otel', label: 'OTel collector', sublabel: 'push', row: 1, col: 1, kind: 'process' },
      { id: 'logs', label: 'Log store', row: 1, col: 2, kind: 'data' },
      { id: 'traces', label: 'Trace store', row: 2, col: 2, kind: 'data' },
      { id: 'grafana', label: 'Grafana', row: 0, col: 2, kind: 'actor' },
    ],
    edges: [
      { from: 'prom', to: 'svc', label: 'GET /metrics', step: 1 },
      { from: 'svc', to: 'otel', label: 'spans, logs', step: 2 },
      { from: 'otel', to: 'logs', step: 2 },
      { from: 'otel', to: 'traces', step: 2 },
      { from: 'grafana', to: 'prom', step: 3 },
    ],
    steps: [
      { step: 1, text: 'Prometheus pulls metrics on a schedule.' },
      { step: 2, text: 'Spans and logs are pushed to the collector and routed to their stores.' },
      { step: 3, text: 'Grafana starts from a metric and jumps to traces and logs.' },
    ],
  },

  widget: {
    widgetId: 'cardinality-simulator',
    intro: [{ type: 'p', text: 'Toggle labels on a set of metrics and change scrape interval, retention days and the size cap. Watch series, storage and effective retention.' }],
    tasks: [
      'Turn on `route` and `pod`. How many series now?',
      'Turn on `user_id`. What happens to storage and effective retention?',
      'Find a setting where the size cap, not the time limit, decides retention.',
    ],
  },

  trap: {
    title: 'One label that took down monitoring',
    scenario: [{ type: 'p', text: 'To debug a customer complaint, a developer adds `customer_email` as a label on `http_requests_total` and deploys on Friday.' }],
    symptom: [{ type: 'p', text: 'By Saturday, Prometheus restarts every 20 minutes with OOM kills. Dashboards have gaps and alerts stop evaluating, during peak shopping hours.' }],
    rootCause: [{ type: 'p', text: 'Every customer created new series. [[cardinality|Cardinality]] went from 20,000 to several million, the head block outgrew memory, and the monitoring that should page on outages became the outage. Email addresses as labels also put personal data in a system not meant for it.' }],
    fix: [{ type: 'p', text: 'Revert the label, then drop the series with a `metric_relabel_configs` rule so the next scrape is clean. Put the email in log fields with proper access control instead.' }],
    prevention: [{ type: 'list', items: ['Alert on `prometheus_tsdb_head_series` growth.', 'Set per-target sample limits.', 'Review label changes in metrics code like schema changes.'] }],
  },

  quickCheck: [
    {
      id: 'q1-series',
      type: 'numeric',
      prompt: [{ type: 'p', text: 'One metric has labels service (12 values), method (5) and status_code (8). How many series can it produce?' }],
      unit: 'series',
      answer: 480,
      tolerance: 0,
      hints: ['Each combination is its own series.', 'Multiply the number of values.', '12 × 5 × 8.'],
      explanation: [{ type: 'p', text: '12 × 5 × 8 = 480 possible series for that one metric.' }],
    },
    {
      id: 'q2-signal',
      type: 'single',
      prompt: [{ type: 'p', text: 'One checkout took 6 seconds. Which signal shows which service spent the time?' }],
      options: [
        { id: 'a', text: 'A trace' },
        { id: 'b', text: 'A counter metric' },
        { id: 'c', text: 'The p99 graph' },
      ],
      correct: 'a',
      hints: ['You care about one request.', 'Metrics are aggregates.', 'Which signal follows a request across services?'],
      explanation: [{ type: 'p', text: 'A trace records spans for one request across services, so it shows where those 6 seconds went.' }],
    },
    {
      id: 'q3-retention',
      type: 'single',
      prompt: [{ type: 'p', text: 'Retention is 30 days and the size cap is 200 GB. Data grows at 50 GB per day. How long is data actually kept?' }],
      options: [
        { id: 'a', text: '30 days' },
        { id: 'b', text: 'About 4 days' },
        { id: 'c', text: 'Until the disk is full' },
      ],
      correct: 'b',
      hints: ['Whichever limit is hit first wins.', 'How many days fit in 200 GB?', '200 / 50.'],
      explanation: [{ type: 'p', text: '200 GB / 50 GB per day is 4 days. The size cap ends retention long before 30 days.' }],
    },
    {
      id: 'q4-push',
      type: 'single',
      prompt: [{ type: 'p', text: 'A nightly backup job runs for 40 seconds. How should it report metrics?' }],
      options: [
        { id: 'a', text: 'Expose /metrics and wait for a scrape' },
        { id: 'b', text: 'Push its result to a push gateway or collector before exiting' },
        { id: 'c', text: 'Write the result into a log only' },
      ],
      correct: 'b',
      hints: ['Will the job still be running when Prometheus scrapes?', 'Scrape is for long-running services.', 'Short jobs push.'],
      explanation: [{ type: 'p', text: 'A short job may exit before any scrape. Pushing a "last success" timestamp lets you alert when the backup has not succeeded for 26 hours.' }],
    },
  ],

  glossaryTerms: ['three-signals', 'opentelemetry', 'push-vs-scrape', 'cardinality', 'tsdb-retention'],
};
