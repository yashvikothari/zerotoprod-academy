# Design: ZeroToProd Academy (Sprint 1)

This design implements `requirements.md` under the constraints in `.kiro/steering/project-rules.md`. Requirement references appear as `R<n>.<criterion>`.

## 1. Overview

ZeroToProd Academy is a static React SPA. Three layers stay strictly separated:

1. **Content (data):** typed TypeScript modules describing tracks, lessons, glossary terms, the learning path, and planned outlines. No JSX in lesson text.
2. **Simulation engines (pure logic):** framework-free TypeScript in `src/sim/`. Deterministic, seeded, unit-tested.
3. **UI (React):** generic renderers (dashboard, track view, lesson player, tools hub) plus one React component per widget. Widgets are thin views over sim engines.

The UI never imports a specific track. It reads the content registry. This makes Tracks 3 to 6 drop-in (R15).

```mermaid
flowchart LR
  subgraph Content["src/content (data)"]
    TR[tracks registry] --> L[lesson modules]
    G[glossary] 
    P[start-from-zero path]
  end
  subgraph Sim["src/sim (pure TS)"]
    E1[queryPlanner] --- E2[poolSim] --- E3[rpoRto] --- E4[...16 engines]
  end
  subgraph UI["src/ui + src/features (React)"]
    D[Dashboard] --> TV[TrackView] --> LP[LessonPlayer]
    TH[ToolsHub]
    WR[widget registry - lazy] --> W[Widget components]
  end
  subgraph State["src/store (Zustand + persist)"]
    S[(localStorage ztp-academy)]
  end
  Content --> UI
  W --> Sim
  UI <--> State
```

## 2. Technology choices

| Concern | Choice | Reason |
|---|---|---|
| Build | Vite 6 | Fast dev server, static output, native code splitting. |
| UI | React 18 + TypeScript 5 (`strict`) | Required by project rules. |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) with CSS-variable design tokens | Required. Tokens as CSS variables allow a single source for both themes and the contrast test. |
| Routing | `react-router` v7 (declarative mode: `BrowserRouter` + `Routes`, pages via `React.lazy`) | Clean URLs with SPA rewrites, per-route code splitting, and the same routes render in tests through `MemoryRouter`. |
| State | Zustand 5 with `persist` middleware | Required. Small and supports `version` + `migrate`. |
| Validation | Zod 3 | Validates imported JSON, persisted state on load, and tool-state paste (trust boundaries, R2.6). Also used by content tests. |
| Icons | `lucide-react` (per-icon imports) | Tree-shakeable, no runtime fetch. |
| Fonts | `@fontsource-variable/inter`, `@fontsource/jetbrains-mono` | Self-hosted, CSP-friendly. |
| Charts and diagrams | Hand-written SVG components | Avoids a ~100 KB chart library. All charts are simple line/area/bar/timeline. |
| Tests | Vitest, React Testing Library, jsdom, `axe-core` | Fast, same toolchain as Vite. |
| Lint | ESLint 9 flat config + `typescript-eslint` + `eslint-plugin-jsx-a11y` + `eslint-plugin-react-hooks`, Prettier | Catches a11y issues early. |

Rejected alternatives:
- **MDX / Markdown for lessons:** adds a compiler, weakens type checks on the required 5 sections. A small typed block model (section 4.3) is enough.
- **Recharts / D3:** too heavy for the 200 KB budget (R1.7) given how simple the charts are.
- **Hash routing:** works without rewrites, but the requirement explicitly asks for `vercel.json` and `_redirects`, and clean URLs are friendlier to share.
- **IndexedDB:** progress data is small (well under 100 KB). `localStorage` is simpler and synchronous.

## 3. Project structure

```
zerotoprod-academy/
├─ .kiro/steering/project-rules.md
├─ index.html                     # loads /theme-init.js before CSS (no inline script, CSP-safe)
├─ vercel.json
├─ public/
│  ├─ _redirects
│  ├─ theme-init.js               # sets .dark on <html> from localStorage before paint
│  └─ favicon.svg
├─ src/
│  ├─ main.tsx, App.tsx, router.tsx
│  ├─ styles/
│  │  ├─ index.css                # @import "tailwindcss"; @theme tokens; dark variant
│  │  └─ tokens.ts                # same token values as TS for the contrast test
│  ├─ content/
│  │  ├─ schema.ts                # all content types + zod schemas
│  │  ├─ registry.ts              # TRACKS list; lazy loaders per track
│  │  ├─ path.ts                  # START_FROM_ZERO ordered lesson refs
│  │  ├─ glossary/                # one file per track: databases.ts, devops.ts
│  │  ├─ tracks/
│  │  │  ├─ databases/{index.ts, lessons/*.ts}
│  │  │  ├─ devops/{index.ts, lessons/*.ts}
│  │  │  ├─ cloud-ops/index.ts    # status: 'planned' + outline
│  │  │  ├─ devsecops/index.ts
│  │  │  ├─ cloud-security/index.ts
│  │  │  └─ sre/index.ts
│  │  └─ shopstack.ts             # shared fictional constants: services, IP plan, hosts
│  ├─ sim/
│  │  ├─ rng.ts                   # mulberry32 seeded PRNG, zipf sampler
│  │  ├─ databases/{normalization,transactions,queryPlanner,mvccBloat,poolSim,rpoRto,bucket,cacheSim}.ts
│  │  └─ devops/{linuxShell,gitGraph,dockerfile,pipeline,cluster,hpaPdb,gitops,rollout}.ts
│  ├─ widgets/
│  │  ├─ catalog.ts               # WIDGETS: id -> { meta, schema, defaults, load: () => import(...) }
│  │  ├─ registry.ts              # getWidget(); re-exports WIDGETS
│  │  ├─ <track>/states.ts        # input schemas + defaults (type-only engine imports)
│  │  ├─ common/                  # WidgetFrame, ModelLimits, SliderField, StepControls, charts
│  │  ├─ databases/*.tsx
│  │  └─ devops/*.tsx
│  ├─ diagrams/
│  │  ├─ FlowDiagram.tsx          # generic renderer for declarative flow specs
│  │  └─ custom/                  # escape-hatch diagrams registered by id
│  ├─ store/
│  │  ├─ index.ts                 # create() with persist; progress, XP/streak, bookmarks, settings, toolState actions
│  │  ├─ runtime.ts, safeStorage.ts # storage-health flags and the never-throwing storage wrapper
│  │  ├─ persistSchema.ts         # zod schema for PersistedState (current version)
│  │  ├─ migrations.ts
│  │  └─ importExport.ts
│  ├─ domain/                     # pure functions used by UI and store
│  │  ├─ xp.ts, levels.ts, streak.ts, prs.ts, nextLesson.ts, search.ts, date.ts
│  ├─ features/
│  │  ├─ dashboard/, path/, tracks/, lesson/, quiz/, tools/, glossary/, bookmarks/, me/, search/
│  └─ ui/                         # AppShell, Sidebar, BottomTabs, TopBar, ProgressRing, Button, Card, Dialog, Popover, Tabs, CodeBlock, Toast
└─ tests/
   ├─ content/                    # contract, ids, prereq graph, glossary refs, synthetic-data scan
   ├─ a11y/                       # axe runs on key pages
   └─ fixtures/fixtureTrack.ts    # proves planned -> available needs only data (R15.4)
```

## 4. Content model

### 4.1 Core types (`src/content/schema.ts`)

```ts
export type TrackId = 'databases' | 'devops' | 'cloud-ops' | 'devsecops' | 'cloud-security' | 'sre';
export type Tier = 'beginner' | 'intermediate' | 'production';
export type LessonRef = `${TrackId}/${string}`;   // e.g. 'databases/indexes-query-plans'

export interface TrackMeta {
  id: TrackId;
  order: number;              // 1..6
  title: string;              // 'Databases & Storage'
  shortTitle: string;         // 'Databases'
  description: string;
  icon: IconName;             // key into a local icon map
  accent: AccentToken;        // token name, never a raw hex
}

export type TrackDefinition =
  | (TrackMeta & { status: 'available'; loadLessons: () => Promise<Lesson[]>; lessonIndex: LessonSummary[] })
  | (TrackMeta & { status: 'planned'; plannedSprint: 2 | 3; outline: LessonSummary[] });

/** Lightweight info, eagerly loaded for dashboard, track view, search, and score math. */
export interface LessonSummary {
  id: string;                 // unique slug within all tracks
  trackId: TrackId;
  title: string;
  summary: string;            // one line
  tier: Tier;
  minutes: number;
  tags: string[];
  prerequisites: LessonRef[];
  questionCount: number;      // needed by PRS denominator without loading the lesson
}

/** Full lesson, lazy-loaded per track. The 5 sections are required fields (R6.2). */
export interface Lesson extends LessonSummary {
  mentalModel: { headline: string; body: Block[] };                      // 1. Why it exists
  diagram: DiagramSpec;                                                  // 2. Visual
  widget: { widgetId: WidgetId; intro: Block[]; tasks: string[] };       // 3. Hands-on
  trap: { title: string; scenario: Block[]; symptom: Block[];
          rootCause: Block[]; fix: Block[]; prevention: Block[] };       // 4. Production trap
  quickCheck: Question[];                                                // 5. min 3
  glossaryTerms: string[];                                               // term ids taught here
}
```

`LessonSummary` lives in each track's `index.ts` (eager). The full `Lesson` objects are in `lessons/*.ts` behind `loadLessons()` (lazy). A content test asserts that every summary matches its full lesson (same id, tier, `questionCount === quickCheck.length`).

### 4.2 Questions and hints

```ts
type Hints = readonly [nudge: string, concept: string, nearAnswer: string]; // exactly 3 (R7.2)

type Question = { id: string; prompt: Block[]; hints: Hints; explanation: Block[] } & (
  | { type: 'single'; options: Option[]; correct: string }
  | { type: 'multi'; options: Option[]; correct: string[] }
  | { type: 'order'; items: Option[]; correctOrder: string[] }
  | { type: 'numeric'; unit?: string; answer: number; tolerance: number }
);
```

The tuple type enforces three hints at compile time. Zod enforces it again in the content test.

### 4.3 Rich text blocks

```ts
type Block =
  | { type: 'p'; text: Inline }
  | { type: 'list'; ordered?: boolean; items: Inline[] }
  | { type: 'code'; lang: 'bash' | 'sql' | 'yaml' | 'dockerfile' | 'text' | 'ini' | 'json'; code: string; caption?: string; destructive?: boolean }
  | { type: 'callout'; tone: 'info' | 'warn' | 'success'; title?: string; text: Inline }
  | { type: 'table'; headers: string[]; rows: Inline[][] };
type Inline = string;
```

Inline strings support a tiny grammar parsed by `renderInline()`: `**bold**`, `` `code` ``, and `[[term-id]]` or `[[term-id|shown text]]` for glossary links (R6.6). No HTML is ever injected (`dangerouslySetInnerHTML` is banned by lint rule), so content cannot cause XSS.

Code blocks have no syntax highlighting library in Sprint 1. They use monospace, a Copy button, and a "Destructive" badge when `destructive: true` (R6.7). A lightweight highlighter can be added later without schema changes.

### 4.4 Diagrams

```ts
type DiagramSpec = { title: string; description: string } & (
  | { kind: 'flow'; direction: 'LR' | 'TB'; nodes: FlowNode[]; edges: FlowEdge[]; groups?: FlowGroup[] }
  | { kind: 'custom'; componentId: DiagramId }
);
```

`FlowDiagram` lays nodes out on a simple grid (`row`, `col` given in content, no auto-layout library) and draws SVG with `role="img"`, `<title>`, and `<desc>` (R6.4). On narrow screens it switches `LR` to `TB`. Edges can carry labels and a `step` number, which a "Play" control highlights in sequence (instant when reduced motion is on). `custom` covers diagrams that need bespoke drawing, such as the MVCC tuple version chain.

### 4.5 Glossary

```ts
interface GlossaryTerm {
  id: string;            // 'wal'
  term: string;          // 'Write-Ahead Log (WAL)'
  aliases: string[];
  trackIds: TrackId[];
  definition: string;    // <= 2 sentences (content test counts sentence terminators)
  example?: string;      // ShopStack-flavored
  related: string[];     // term ids
}
```

The lessons that teach a term are derived from `Lesson.glossaryTerms`, so they never drift (R10.2).

### 4.6 Learning path (`src/content/path.ts`)

```ts
export const START_FROM_ZERO: PathEntry[] = [
  { ref: 'devops/linux-fundamentals' }, ... ,
  { plannedTrack: 'cloud-ops' }, { plannedTrack: 'devsecops' }, { plannedTrack: 'cloud-security' }, { plannedTrack: 'sre' },
];
```

Sprint 1 order (prerequisites in parentheses). A test checks that each lesson appears after all its prerequisites and the graph has no cycles (R4.2).

| # | Lesson ref | Tier | Prerequisites |
|---|---|---|---|
| 1 | devops/linux-fundamentals | B | none |
| 2 | devops/git-workflows | B | linux-fundamentals |
| 3 | databases/relational-modeling | B | none |
| 4 | databases/acid-transactions | B | relational-modeling |
| 5 | databases/indexes-query-plans | I | relational-modeling |
| 6 | devops/docker-builds | I | linux-fundamentals |
| 7 | devops/cicd-pipelines | I | git-workflows, docker-builds |
| 8 | databases/mvcc-vacuum-bloat | I | acid-transactions |
| 9 | databases/connection-pooling | I | acid-transactions, linux-fundamentals |
| 10 | databases/object-storage | I | linux-fundamentals |
| 11 | devops/k8s-core | I | docker-builds |
| 12 | databases/redis-caching | P | indexes-query-plans, connection-pooling |
| 13 | databases/replication-pitr | P | mvcc-vacuum-bloat, connection-pooling |
| 14 | devops/k8s-config-scaling | P | k8s-core |
| 15 | devops/helm-gitops | P | k8s-core, cicd-pipelines |
| 16 | devops/progressive-rollouts | P | k8s-config-scaling, cicd-pipelines |

The Write-Ahead Log is introduced in `acid-transactions` (durability) because `replication-pitr` depends on it.

The "Start from Zero" path interleaves tracks so a beginner learns Linux and Git before containers, and data modeling before tuning. Each track view still lists its own lessons by tier.

### 4.7 Planned tracks (Sprint 2 and 3 stubs)

Sprint assignment is an assumption: Sprint 2 ships Cloud Ops and DevSecOps, Sprint 3 ships Cloud Security and SRE.

| Track | Sprint | Planned outline (tier) |
|---|---|---|
| Cloud Ops | 2 | Cloud building blocks & shared responsibility (B); VPC & CIDR subnetting of 10.60.0.0/21 (B); Compute, images & autoscaling groups (I); Load balancers, DNS & TLS termination (I); Infrastructure as Code: plan, apply, state (I); Managed services & multi-AZ design (P); Cost visibility, tagging & rightsizing (P) |
| DevSecOps | 2 | Threat modeling a delivery pipeline (B); Secrets management & secret scanning (B); SAST & secure code review (I); Dependency scanning, SCA & SBOMs (I); Container image scanning & minimal images (I); Policy as code & admission control (P); Supply-chain integrity: signing & provenance (P) |
| Cloud Security | 3 | Identity & least-privilege policy evaluation (B); Network segmentation & security groups (B); Encryption at rest/in transit & key management (I); Audit logging & detection (I); Kubernetes security: RBAC, Pod Security, NetworkPolicy (P); Posture management & misconfiguration hunting (P); Cloud incident response (P) |
| SRE | 3 | SLIs, SLOs & error budgets (B); Metrics, logs & traces (B); Alerting on symptoms, not causes (I); Incident response & blameless postmortems (I); Capacity planning & load testing (I); Resilience patterns: timeouts, retries, circuit breakers (P); Chaos experiments & game days (P); Toil reduction & runbooks (P) |

Planned outline entries use the same `LessonSummary` type with `questionCount: 0` placeholders, so PRS math stays well-defined (R15.3). Score math uses `status` to exclude planned tracks entirely.

### 4.8 ShopStack constants (`src/content/shopstack.ts`)

Shared values so all lessons tell one consistent story:

| Element | Value |
|---|---|
| Domain | `shopstack.example`, `api.shopstack.example`, `admin.shopstack.example` |
| Public ingress / LB | `203.0.113.20` (prod), `203.0.113.21` (staging) |
| External clients | `198.51.100.0/24` (for example `198.51.100.42`) |
| Edge subnet | `10.60.0.0/24` |
| App hosts | `10.60.1.0/24` (`app-01` = `10.60.1.11`, `app-02` = `10.60.1.12`) |
| Databases | `10.60.2.0/24` (`orders-db-primary` = `10.60.2.10`, `orders-db-replica` = `10.60.2.11`, `pgbouncer` = `10.60.2.5`) |
| Cache and tooling | `10.60.3.0/24` (`session-cache` = `10.60.3.10`) |
| Kubernetes pods | `10.60.4.0/22` |
| Services | `storefront`, `catalog-svc`, `cart-svc`, `orders-svc`, `payments-svc`, `orders-db`, `session-cache`, `assets` bucket |
| Placeholder secret | `EXAMPLE-NOT-A-SECRET-001` (and so on) |

## 5. Widget architecture

### 5.1 Registry (`src/widgets/registry.ts`)

```ts
export interface WidgetMeta {
  id: WidgetId;                 // 'query-plan-analyzer'
  trackId: TrackId;
  title: string;
  description: string;          // one line, used in Tools Hub
  lessonRef: LessonRef;         // the lesson that teaches it
  standaloneTool: boolean;      // listed in Tools Hub (R12.1)
  stateSchema: ZodType;         // validates persisted / pasted inputs (R12.5)
  load: () => Promise<{ default: ComponentType<WidgetProps> }>;
}

export interface WidgetProps {
  mode: 'lesson' | 'tool';
  onInteract: () => void;       // first call marks widget used for this lesson (R6.8, R8.1)
}
```

Every widget's input state goes through `useWidgetState(widgetId, defaults)`. This hook reads and writes the store's `toolState[widgetId]`, validates with `stateSchema`, and falls back to defaults on validation failure. Because lesson and tool modes share that state, the tool works identically in both places (R12.2) and keeps inputs across reloads (R12.4).

### 5.2 Shared widget frame

`WidgetFrame` gives every widget the same chrome: title, Reset, Copy inputs / Paste inputs (JSON, validated), a collapsible "Model limits" note (R13.4, R14.4), a results region with `aria-live="polite"` (R17), and for time-based sims, `StepControls` (Play/Pause, Step, Speed, Reset). Play is off by default when reduced motion is set (R17.5).

Charts (`LineChart` with optional area fill, threshold lines and event markers; `BarChart`; `StackedBar` for timelines; `Meter` as the gauge) are small SVG or CSS components with axis labels, a visually hidden summary sentence, and a "Show data table" toggle (R17.6). Series use distinct dash patterns and markers, not color alone.

### 5.3 Engine contract

Every engine is pure and deterministic:

```ts
// One-shot calculators
export function analyze(input: QueryPlanInput): QueryPlanResult;
// Time-stepped simulators
export function init(config: Config, seed: number): SimState;
export function step(state: SimState, config: Config): SimState;   // one tick
export function run(config: Config, seed: number, ticks: number): SimState[]; // for charts
// Interactive labs (shell, git, bucket): reducer
export function reduce(state: LabState, action: LabAction): { state: LabState; output: OutputLine[] };
```

Randomness only comes from `src/sim/rng.ts` (`mulberry32(seed)`), so tests are reproducible (R13.2).

## 6. Simulation engine designs

All numbers below are teaching approximations. Each widget's "Model limits" note says so in plain English.

### Track 1: Databases & Storage

**1.1 Normalization Lab (`normalization.ts`)**
- Source data: a denormalized `orders_sheet` with columns `order_id, order_date, customer_id, customer_email, customer_city, items` where `items` holds a comma list such as `"SKU-101 x2, SKU-204 x1"`, plus product name and price per SKU.
- Functional dependencies (fixed in seed data): `order_id → order_date, customer_id`; `customer_id → customer_email, customer_city`; `product_id → product_name, unit_price`; `(order_id, product_id) → qty`.
- Learner actions (button-based, no drag required): split `items` into rows (1NF), create table, move column to table, set primary key, add foreign key.
- Evaluation: 1NF if no multi-valued column. 2NF if no non-key column depends on part of a composite key. 3NF if no non-key column depends on another non-key column. The engine lists concrete anomalies, for example "Changing a customer's email requires updating 37 rows (update anomaly)". It also checks that every original column is placed and that tables can be joined back (each FD's determinant is a key or foreign key somewhere).

**1.2 Transaction Timeline (`transactions.ts`)**
- State: a committed `products(sku, stock)` table and two sessions (A, B), each with a private snapshot, pending writes, and an app-side variable.
- Steps: `BEGIN`, `SELECT stock` (into app variable), `UPDATE stock = :var - 1` (read-modify-write), `UPDATE stock = stock - 1` (atomic), `SELECT ... FOR UPDATE`, `COMMIT`, `ROLLBACK`.
- Isolation semantics (PostgreSQL-like):
  - Read Committed: each statement sees the latest committed data. A concurrent update on the same row blocks until the other session commits, then re-reads the row.
  - Repeatable Read: snapshot taken at the first statement. Updating a row changed by a transaction that committed after the snapshot raises `could not serialize access due to concurrent update`.
  - Serializable: Repeatable Read plus detection of read/write dependency cycles between the two sessions, which aborts one with a serialization failure.
- Presets: "Lost update at checkout", "Non-repeatable read in a report", "Fix with atomic update", "Fix with FOR UPDATE", "Serializable retry".
- Output: a two-lane timeline with lock waits and the final stock compared to the expected value.

**1.3 Query Plan Analyzer (`queryPlanner.ts`)**
- Inputs: table rows (1K to 100M), average row width, query shape (`WHERE` on 1 or 2 columns, equality or range), selectivity, `ORDER BY ... LIMIT n`, selected columns, indexes (single or composite with column order), `random_page_cost` (4.0 default, 1.1 SSD preset), percent of pages all-visible.
- Cost model (based on PostgreSQL defaults: `seq_page_cost=1`, `random_page_cost=4`, `cpu_tuple_cost=0.01`, `cpu_index_tuple_cost=0.005`, `cpu_operator_cost=0.0025`):
  - `pages = ceil(rows × width / 8192)`.
  - Seq Scan: `pages × seq_page_cost + rows × (cpu_tuple_cost + cpu_operator_cost)`.
  - Index Scan: `btreeDepth × random_page_cost + matched × cpu_index_tuple_cost + heapFetches × random_page_cost × (1 − correlation²) + heapFetches × seq_page_cost × correlation² + matched × cpu_tuple_cost`.
  - Index Only Scan: Index Scan with heap fetches scaled by `(1 − allVisible)`. Only allowed when all selected columns are in the index.
  - Bitmap Heap Scan: index cost + `min(pages, matched)` pages read at a cost between sequential and random.
  - Index usable only if its leading column(s) match the predicate (leftmost-prefix rule). An `ORDER BY` that matches the index order with `LIMIT` lets the planner stop early and skip a Sort node.
- Output: the chosen plan, the cost of every alternative, and an `EXPLAIN`-style tree (`Limit → Index Scan using idx_orders_customer_created on orders (cost=0.56..42.10 rows=20)`), plus a plain-English reason.

**1.4 MVCC / Autovacuum / Bloat Simulator (`mvccBloat.ts`)**
- Config: live rows, updates per tick, `autovacuum_vacuum_threshold` (default 50), `autovacuum_vacuum_scale_factor` (default 0.2), vacuum throughput per tick, long-running transaction start/end ticks.
- Per tick: each update adds a new tuple version and leaves one dead tuple. New versions reuse free space first, else extend the table.
- Autovacuum triggers when `dead > threshold + scale_factor × live`. Vacuum can only remove dead tuples older than the oldest running transaction's snapshot (the xmin horizon). While the long transaction is open, dead tuples pile up and vacuum reports "0 removable".
- Vacuum turns dead space into reusable free space. It does not shrink the table file. The widget explains `VACUUM FULL` / `pg_repack` as offline or online rewrite options.
- Output: stacked area chart (live, dead, free), table size line, vacuum event markers, and a "bloat %" gauge.

**1.5 PgBouncer Pool Simulator (`poolSim.ts`)**
- Config: app replicas, pool size per replica, request rate (rps), average query time (ms), Postgres `max_connections` (default 100) minus `superuser_reserved_connections` (3), PgBouncer on/off, pool mode (session/transaction), `default_pool_size`, client wait timeout.
- Without PgBouncer: open connections = replicas × pool size. If this exceeds available slots, the extra ones fail with `FATAL: sorry, too many clients already`.
- With PgBouncer in transaction mode: server connections = `default_pool_size`. Capacity `= pool_size / query_time`. Utilization `ρ = rps × query_time / pool_size`. If `ρ ≥ 1`, the queue grows without bound and requests time out. Otherwise mean wait uses the Erlang C formula (M/M/c).
- Session mode: a server connection is held for the whole client session, so it behaves like no pooler for long-lived app pools. The widget shows why.
- Also flags transaction-mode caveats (session-level features such as `SET`, advisory locks, and, depending on version, prepared statements).
- Output: server connection gauge, queue length, p50/p95 wait, error rate, and a memory estimate per connection with the assumption stated.

**1.6 RPO/RTO Calculator (`rpoRto.ts`)**
- Inputs: DB size (GB), full backup interval, WAL archive interval (`archive_timeout`), replication mode (none, async with lag in seconds, sync), failure detection time, promotion time, connection repoint time (DNS TTL or PgBouncer reload), restore throughput (GB/min), WAL generated per hour, WAL replay rate, target RPO and RTO.
- Scenario selector:
  - **Primary node lost:** with a replica, `RPO = async lag` (0 with sync); `RTO = detection + promotion + repoint`. Without a replica, falls back to restore.
  - **Bad migration drops a table:** replicas apply the drop too, so failover does not help. `RPO = time back to just before the bad change` (0 if PITR to that point is possible), `RTO = provision + base restore (size / throughput) + WAL replay (WAL since last base backup / replay rate) + verification`.
  - **Region or storage loss:** restore from off-site backups. `RPO ≤ WAL archive interval + upload time`.
- Output: worst-case RPO and RTO with a per-step breakdown bar, pass/fail against targets, and a failover timeline (R13.6).

**1.7 Bucket Lab (`bucket.ts`)**
- State: `assets` bucket with a versioning flag (Unversioned, Enabled, Suspended), objects keyed by name, each with a version stack (`versionId`, size, timestamp, `isDeleteMarker`), and a simulated clock in days.
- Actions: put, overwrite, delete (adds a delete marker when versioned; permanent otherwise), delete specific version, get, restore previous version, toggle versioning, add lifecycle rule (expire noncurrent versions after N days, transition to cold tier after N days), advance clock.
- Output: version stack per object, a recovery attempt result ("Recovered `catalog/hero.png` from version v3"), and cost from fictional per-GB prices that are labeled illustrative.

**1.8 Redis Cache Simulator (`cacheSim.ts`)**
- Config: keyspace size, Zipf skew `s`, request rate, read/write ratio, TTL and jitter percent, max memory (in keys), eviction policy (`allkeys-lru`, `allkeys-lfu`, `volatile-ttl`, `noeviction`), DB latency, cache latency, stampede protection (none, single-flight lock, early refresh).
- Per tick: sample requests with the seeded Zipf sampler. Cache-aside: read the cache; on miss, read the DB and set with TTL. Writes update the DB and delete the cache key.
- Eviction: exact LRU and LFU (counter with decay). `volatile-ttl` only evicts keys with a TTL, soonest expiry first. `noeviction` rejects writes with `OOM command not allowed` when full.
- Stampede demo: the hottest key expires at a set tick. Without protection, concurrent misses ≈ `rps_for_key × db_latency`, all hitting the DB. Single-flight lets one request fetch while others wait.
- Output: hit ratio over time, DB QPS, evictions, p95 latency, rejected writes.

### Track 2: DevOps & Delivery

**2.1 Linux Sandbox (`linuxShell.ts`)**
- In-memory host `app-01` (`10.60.1.11`): a small virtual file system with owners, groups, and modes; users `deploy` (uid 1001) and `root`; a process table; a socket table; systemd units (`cart-svc.service`, `catalog-svc.service`); journal entries.
- Tokenizer plus allow-listed commands: `whoami`, `id`, `pwd`, `cd`, `ls -l`, `cat`, `chmod` (octal and symbolic), `chown`, `ps aux`, `kill [-9]`, `ss -tlnp`, `systemctl status|start|stop|restart|enable|disable|daemon-reload`, `journalctl -u <unit> [-n N]`, `sudo <cmd>`, `clear`, `help`. Any other input prints `command not supported in this sandbox` (R14.2).
- Permission checks follow owner/group/other `rwx` rules, so `cat /etc/cart-svc/config.ini` as `deploy` fails until permissions are fixed.
- Missions are predicates over state (for example: `cart-svc` unit has `Restart=on-failure`, `daemon-reload` was run, and the service is active). A checklist shows progress, and the 3-tier hint pattern is reused for mission hints.
- Terminal UI: monospace output log, input with history (up/down), and tappable command chips on mobile.

**2.2 Git Graph Lab (`gitGraph.ts`)**
- State: commits (`id`, `parents`, `message`, `flag: 'bad' | null`), local branches, `origin/*` remote-tracking refs, `HEAD`, and a staged-change flag (content is abstract).
- Commands: `commit -m`, `branch`, `switch [-c]`, `merge [--no-ff]`, `rebase`, `revert <id>`, `reset --soft|--mixed|--hard <id>`, `push`, `push --force-with-lease`, `log --oneline --graph`.
- Safety analysis: rewriting history already pushed to a shared branch (`main`) raises a warning explaining the impact on teammates. A non-fast-forward `push` is rejected, as Git does. Revert creates an inverse commit and is marked "safe for shared branches".
- Scenario: "A bad commit `c7` broke checkout on `main`. Undo it without rewriting history."
- Rendering: SVG lane graph. Commands come from a command bar or buttons.

**2.3 Dockerfile Optimizer (`dockerfile.ts`)**
- Parser for `FROM [AS]`, `WORKDIR`, `COPY [--from]`, `ADD`, `RUN`, `ENV`, `ARG`, `USER`, `EXPOSE`, `CMD`, `ENTRYPOINT`, and line continuations. Unknown instructions produce a parse warning, not a crash.
- Cache simulation: each layer key = hash(parent key, instruction text, and for `COPY` the hash of the files it copies). The learner chooses a change scenario (source file changed, `package.json` changed, nothing changed). The first miss invalidates every later layer in that stage.
- Size model: an illustrative base image size table (labeled approximate) plus per-instruction size estimates. Only the final stage counts toward image size.
- Rules with IDs: DF001 copy all before dependency install; DF002 no multi-stage build for a compiled app; DF003 runs as root (no `USER`); DF004 `:latest` or untagged base; DF005 secret-looking `ENV`/`ARG` name or value; DF006 package cache not cleaned in the same `RUN`; DF007 `ADD` used for local files; DF008 no `.dockerignore` (a toggle in the widget).
- Output: layer list with HIT/MISS badges, rebuild time estimate, image size, findings with a one-click "show fixed version" diff.

**2.4 Pipeline Builder (`pipeline.ts`)**
- Stage palette: lint, unit-test, integration-test, build-image, image-scan, push-image, deploy-staging, smoke-test, manual-approval, deploy-prod. Each has a default duration.
- Learner adds stages and dependencies with buttons ("depends on…"). Drag-to-reorder is optional sugar, never required (R16.6).
- Validation: cycle detection (Kahn's algorithm), dependency rules (deploy-* requires build-image and a test stage upstream; deploy-prod requires manual-approval or smoke-test on staging; push requires image-scan), orphan stages.
- Metrics: critical path (longest path through the DAG) and total wall-clock time with unlimited parallel runners.
- Run mode: animated or stepped run, with failure injection per stage. Downstream stages show as skipped, with an explanation.

**2.5 Cluster Visualizer (`cluster.ts`)**
- Objects: 3 nodes (`node-a`, `node-b`, `node-c`), a Deployment (`replicas`, pod template labels, image, container port), a Service (selector, port, targetPort), an Ingress (`shop.shopstack.example`, path to Service).
- Reconcile loop by tick: Deployment → ReplicaSet → Pods. Pods are scheduled onto nodes with free capacity, get IPs from `10.60.4.0/22`, and become Ready after a startup delay.
- Failure cases the learner can create: selector does not match pod labels (Service has no endpoints, Ingress returns 503); wrong targetPort (connection refused); bad image tag (`ImagePullBackOff`); replicas above cluster capacity (Pending pods).
- Request trace: `198.51.100.42 → 203.0.113.20 (ingress) → Service → pod IP`, animated or stepped.

**2.6 Scaling & Disruption Lab (`hpaPdb.ts`)**
- HPA: `desired = ceil(current × currentCPU / targetCPU)`, skipped when the ratio is within ±10% tolerance, clamped to `[min, max]`. Scale-down uses a stabilization window (default 300s). New pods need a startup delay before they reduce load. Traffic curve presets: steady, morning ramp, flash sale spike.
- PDB: `allowedDisruptions = healthy − minAvailable` (or `maxUnavailable − unhealthy`). A "drain node-b" action evicts pods one by one and blocks with `Cannot evict pod as it would violate the pod's disruption budget` when allowed is 0.
- Config panel: editing a ConfigMap shows env vars staying stale until a restart, while a mounted file updates after a delay. A Secret decoder shows `base64` is encoding, not encryption, and links to encryption at rest (taught later in Cloud Security).

**2.7 GitOps Drift Simulator (`gitops.ts`)**
- A tiny Helm-like template renderer supporting `{{ .Values.path }}`, `{{ .Release.Name }}`, and `default`. No conditionals or loops, documented as a model limit.
- State: Git (chart templates + `values.yaml` + `values-prod.yaml`), rendered desired manifests, live cluster manifests, sync policy (`manual`, `automated`, `automated + selfHeal`, `automated + prune`).
- Actions: edit values and commit; `kubectl edit` a live field (simulated drift); delete a manifest from Git; advance the reconcile interval.
- Output: status badges (Synced, OutOfSync, Progressing), a field-level diff, and the controller's decision log ("selfHeal disabled: drift left in place").

**2.8 Rollout Simulator (`rollout.ts`)**
- Config: strategy (blue-green or canary), canary steps (for example 5% → 25% → 50% → 100%) and pause per step, analysis thresholds (error rate %, p95 latency ms) and the number of consecutive failed checks before abort, request rate, and release quality (good, bad: +6% errors, slow: +250 ms p95).
- Per tick: split traffic by weight. Generate seeded noisy metrics per version. Run analysis at each step. Promote, or roll back to 0% for the new version.
- Blue-green: full switch after the green pre-check. Rollback is an instant switch back. Shows that it needs double capacity during the switch.
- Output: traffic weight chart, metrics against threshold lines, total failed requests (blast radius), and a decision log. A comparison table contrasts the same bad release under blue-green, canary, and a big-bang deploy.

### 6.1 Tools Hub listing

Sprint 1 has 7 standalone tools (R12, R13.3, R14.3): Query Plan Analyzer, PgBouncer Pool Simulator, RPO/RTO Calculator, Redis Cache Simulator, Dockerfile Optimizer, Pipeline Builder, and Rollout Simulator. The other 9 widgets stay lesson-only because they depend on guided lesson context. Promoting one later means setting `standaloneTool: true`.

## 7. State and persistence

### 7.1 Persisted shape (version 1)

```ts
interface PersistedStateV1 {
  version: 1;
  lessons: Record<LessonRef, {
    widgetUsed: boolean;
    completedAt?: string;                    // ISO timestamp
    quiz: Record<string /*questionId*/, { attempts: number; hintsUsed: 0|1|2|3; firstTryCorrect: boolean; correct: boolean }>;
    bestScore: number;                       // 0..1
    updatedAt: string;
  }>;
  xp: { total: number; awarded: Record<string /*award key*/, true> };   // de-dup (R8.2)
  streak: { current: number; longest: number; lastActiveDate?: string /*YYYY-MM-DD local*/; activeDates: string[] /*<=30*/ };
  bookmarks: { kind: 'lesson' | 'term' | 'tool'; id: string; addedAt: string }[];
  toolState: Record<WidgetId, unknown>;      // validated by each widget's schema on read
  settings: { theme: 'dark' | 'light'; reducedMotion: 'system' | 'on' | 'off'; seenWelcome: boolean; lastSeenLiveTrackIds: TrackId[] };
  lastVisited?: LessonRef;
}
```

- Storage key: `ztp-academy`. The Zustand `persist` middleware uses `version: 1` and `migrate(persisted, fromVersion)` that chains migrations in `migrations.ts` (R2.2).
- Load path: parse, then validate with the Zod schema. On failure, copy the raw string to `ztp-academy:backup-<timestamp>`, start fresh, and set a `storageNotice` flag for the UI (R2.3).
- Storage availability: a custom `StateStorage` wrapper catches `SecurityError` and `QuotaExceededError`, switches to memory, and sets a `storageUnavailable` flag shown as a banner (R2.4).
- Theme is also mirrored to `ztp-theme` so `public/theme-init.js` can apply it before React loads (R17.1).

### 7.2 Award keys (XP de-duplication)

`lesson:<ref>:complete`, `lesson:<ref>:widget`, `quiz:<ref>:<questionId>`, `tool:<widgetId>:first`. `awardXp(key, amount)` is a no-op if the key exists. XP is awarded only for a question's first correct submission.

### 7.3 Import and export (`importExport.ts`)

- Export: serialize the persisted state with `{ app: 'zerotoprod-academy', exportedAt, version }` metadata, then download through a Blob URL (R2.5).
- Import pipeline (R2.6 to R2.8): check `file.size ≤ 1 MB` → `JSON.parse` in try/catch → check `app` marker → migrate if older version → Zod validate → drop unknown lesson refs and widget ids with a warning count → show summary → user picks Replace or Merge.
- Merge rules: union of completed lessons; per lesson record, keep the one with the later `updatedAt`; union of `xp.awarded` keys, with `total` set to the higher of the two totals; streak `longest` = max and `activeDates` = union (last 30), with `current` recalculated; bookmarks union by `(kind, id)`; local settings win.
- Reset (R2.9): a dialog with an Export button and a text field that must equal `RESET`.

## 8. Domain logic

### 8.1 XP and levels (`xp.ts`, `levels.ts`)

| Action | XP |
|---|---|
| Complete Beginner / Intermediate / Production lesson | 100 / 150 / 200 |
| Question correct on first attempt | `max(5, 20 − 5 × hintsUsed)` |
| First widget interaction in a lesson | 10 |
| First use of a Tools Hub tool | 10 |

Level threshold: `xpForLevel(n) = 50 × n × (n − 1)` (Level 1 = 0, Level 2 = 100, Level 3 = 300, Level 5 = 1000, Level 10 = 4500). Sprint 1 maximum is about 4,000 XP (around Level 9), which leaves room for later tracks.

### 8.2 Streak (`streak.ts`)

`localDate(now)` formats the browser-local date as `YYYY-MM-DD`. `dayDiff(a, b)` compares calendar dates, not 24-hour spans, so DST changes are handled. On each XP award:

- no `lastActiveDate` → current = 1
- diff 0 → unchanged
- diff 1 → current + 1
- diff > 1 → 1
- diff < 0 (clock moved back) → unchanged, no penalty

Then `longest = max(longest, current)` and the date is appended to `activeDates` (capped at 30). The dashboard shows a streak as current only if `lastActiveDate` is today or yesterday. Otherwise it displays 0 without changing stored data until the next award.

### 8.3 Production Readiness Score (`prs.ts`)

```
w(beginner)=1, w(intermediate)=2, w(production)=3
q(question) = firstTryCorrect ? max(0.25, 1 − 0.25 × hintsUsed) : 0

for each available track t:
  completion_t = Σ w(l) for completed l  /  Σ w(l) for all l in t
  accuracy_t   = Σ q over all questions in t  /  Σ questionCount over all l in t
  score_t      = round(100 × (0.6 × completion_t + 0.4 × accuracy_t))
planned tracks: excluded

PRS = available.length ? round(mean(score_t over available tracks)) : 0
coverage badge = `${available.length} of ${all.length} tracks live`
band: 0–24 Foundations, 25–49 Practitioner, 50–74 Operator, 75–100 Production-Ready
```

Zero denominators return 0, never `NaN`. Focus areas (R9.6): the 3 incomplete available lessons with the lowest per-lesson score (tier-weighted), with ties broken by path order. The PRS can reach 100 in Sprint 1. When a planned track goes live, the average gains a new track at 0, so the score drops. The dashboard shows a one-time notice when this happens ("New track live: your score now covers 3 of 6 tracks"), driven by comparing the stored `lastSeenLiveTrackIds` setting with current statuses.

### 8.4 Next lesson (`nextLesson.ts`)

Returns the first `START_FROM_ZERO` entry that is an available, incomplete lesson. If all available lessons are done, it returns a "You've finished everything available" state that links to the planned tracks.

### 8.5 Search (`search.ts`)

An in-memory index built from `LessonSummary`, `GlossaryTerm`, and `WidgetMeta` (all eager, small). Matching is case-insensitive and accent-insensitive: exact prefix scores highest, then word-start matches, then substring matches. A field weight favors titles and terms over summaries and definitions. No fuzzy library is needed at this content size (around 200 items).

## 9. Routing and screens

| Route | Screen | Notes |
|---|---|---|
| `/` | Dashboard | R3 |
| `/path` | Start from Zero | Full ordered path with status |
| `/tracks` | All tracks | Mobile entry for the Tracks tab |
| `/tracks/:trackId` | Track view | R5. Planned tracks render outline |
| `/tracks/:trackId/:lessonId` | Lesson player | Sections addressable via `#why`, `#diagram`, `#lab`, `#trap`, `#check` |
| `/tools`, `/tools/:toolId` | Tools Hub and tool page | R12 |
| `/glossary`, `/glossary/:termId` | Glossary | R10 |
| `/bookmarks` | Bookmarks | R11 |
| `/me` | Profile and settings | Stats, theme, motion, export/import/reset |
| `*` | Not found | R1.6 |

Routes are `lazy` so each feature is its own chunk. Track lessons load through `loadLessons()` (one chunk per track). Widgets load through the widget registry (one chunk each). A shared `Suspense` skeleton and an `ErrorBoundary` with "Reload this section" handle chunk failures.

Unknown `trackId`, `lessonId`, `toolId`, or `termId` render the Not Found page instead of crashing.

### 9.1 App shell and responsive layout

```
≥1024px                                   <1024px
┌──────────┬───────────────────────────┐  ┌─────────────────────────┐
│ Sidebar  │ Top bar: search · theme   │  │ Top bar: title  search ◐│
│ Home     ├───────────────────────────┤  ├─────────────────────────┤
│ Path     │                           │  │ (lesson: section tabs)  │
│ Tracks ▸ │        <main>             │  │         <main>          │
│ Tools    │                           │  │                         │
│ Glossary │                           │  ├─────────────────────────┤
│ Bookmarks│                           │  │ Home Tracks Tools Gloss Me│
│ Me       │                           │  └─────────────────────────┘
└──────────┴───────────────────────────┘
```

- Breakpoint `lg` = 1024px (R16.1, R16.2). The bottom bar uses `padding-bottom: env(safe-area-inset-bottom)` (R16.5) and has 5 tabs with icon + label.
- Lesson player on desktop: content column (max 72ch for prose) plus a sticky section outline on the right at `xl`. On mobile: a sticky horizontally scrollable section-tab strip under the top bar (R16.3).
- Widgets use a stacked layout on mobile (controls above results) and side-by-side on `lg`.

### 9.2 Design tokens and theming

Tokens live as CSS variables in `index.css` under `:root` (light) and `.dark` (dark), exposed to Tailwind via `@theme`. Dark mode uses the class strategy (`@custom-variant dark (&:where(.dark, .dark *))`).

| Token | Dark | Light |
|---|---|---|
| `--bg` | `#0B0F14` | `#FFFFFF` |
| `--surface` | `#121821` | `#F5F7FA` |
| `--surface-2` | `#1A2230` | `#E9EDF2` |
| `--border` | `#2A3443` | `#C9D1DB` |
| `--text` | `#E6EDF3` | `#0B0F14` |
| `--text-muted` | `#9AA7B4` | `#4A5563` |
| `--accent` | `#4CC2FF` | `#0060A8` |
| `--success` | `#3FD07F` | `#17713E` |
| `--warning` | `#F2C14E` | `#8A5A00` |
| `--danger` | `#FF7B72` | `#B42318` |

Six track accents are defined per theme, each checked against `--bg` and `--surface`. `tests/a11y/contrast.test.ts` computes WCAG contrast ratios from `tokens.ts` and asserts ≥ 4.5:1 for text tokens and ≥ 3:1 for borders and focus rings in both themes (R17.2). Final hex values may be adjusted to pass.

Focus: `outline: 2px solid var(--accent); outline-offset: 2px` on `:focus-visible` for all interactive elements. Typography: Inter variable for UI (16px base, 1.6 line height for prose), JetBrains Mono for code. Status is always shown with icon + text, never color alone.

### 9.3 Accessibility details

- Skip link, `<header>`, `<nav aria-label>`, `<main id="content">`, one `h1` per page (R17.4).
- Popovers (glossary definitions) and dialogs use a small in-house focus trap and `Escape` to close. Glossary popovers open on click or tap and on Enter/Space, not on hover only.
- Progress rings: `role="img"` with `aria-label="Databases: 3 of 8 lessons complete, 38%"`.
- Quiz feedback and simulator results use `aria-live="polite"`. Errors use `role="alert"`.
- Ordering questions use Move up / Move down buttons, so no drag-and-drop is required (R16.6).
- Reduced motion: a `useReducedMotion()` hook combines the media query with the user setting.

## 10. Deployment and security

`vercel.json`:

```json
{
  "rewrites": [{ "source": "/((?!assets/|fonts/|.*\\..*).*)", "destination": "/index.html" }],
  "headers": [
    { "source": "/(.*)", "headers": [
      { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'" },
      { "key": "X-Content-Type-Options", "value": "nosniff" },
      { "key": "Referrer-Policy", "value": "no-referrer" },
      { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
      { "key": "X-Frame-Options", "value": "DENY" }
    ]},
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }
  ]
}
```

`public/_redirects`: `/*  /index.html  200`. Netlify serves existing files before applying this rule. A `public/_headers` file mirrors the security headers for Netlify.

CSP notes:
- No inline scripts. Theme bootstrapping is `public/theme-init.js`.
- React sets `style` props through the DOM, which `style-src 'self'` allows. No library that injects `<style>` tags is used. If one is ever added, this must be revisited, not silently loosened.
- `connect-src 'self'` also acts as a guard against accidental runtime fetches (R1.2). A unit test also scans `src/` for `fetch(`, `XMLHttpRequest`, `WebSocket`, and `EventSource` usage.

Other security:
- No `dangerouslySetInnerHTML` (ESLint `react/no-danger` set to error).
- Imported and pasted JSON is size-capped and Zod-validated before use.
- The Linux and Git sandboxes interpret a fixed allow-list in pure TS and never touch real APIs.

## 11. Testing strategy

| Layer | What | Tooling |
|---|---|---|
| Sim engines | Each documented behavior has a test, for example: planner picks Seq Scan at 40% selectivity and Index Scan at 0.1%; composite index `(customer_id, created_at)` is not used for a `created_at`-only filter; vacuum removes 0 tuples while a long transaction is open; pool errors appear at replicas × pool > 97; RPO = lag for async failover; drop-table scenario ignores replicas; Zipf + LRU hit ratio is deterministic for a seed; Dockerfile rule DF001 fires; pipeline cycle detection; HPA formula and tolerance; PDB blocks eviction; selfHeal reverts drift; canary aborts on bad release before 25%. | Vitest |
| Domain | XP de-dup, level thresholds, streak day boundaries (including DST and clock moving back), PRS with empty state and planned tracks, next lesson, search ranking | Vitest with fake timers |
| Store | Migration chain, corrupt storage recovery with backup key, memory fallback, import validation errors (too big, bad JSON, wrong app, schema fail), merge rules | Vitest |
| Content | 5-part contract present and non-empty; at least 3 questions, each with exactly 3 hints; unique IDs; prerequisite graph acyclic and path order valid; glossary refs resolve; summary matches lesson; definitions ≤ 2 sentences; synthetic-data scan (IPs, domains, secret patterns); widget ids in lessons exist in registry | Vitest + Zod |
| Extensibility | A fixture track flipped from `planned` to `available` renders in dashboard, track view, and lesson player with no UI changes (R15.4) | Vitest + RTL |
| Components | Quiz flow with hints and retry; lesson completion rule; progress ring labels; bottom tabs vs sidebar by viewport; import dialog | RTL |
| Accessibility | axe on dashboard, track view, a lesson, a tool page: zero serious or critical violations; token contrast test | `axe-core` in jsdom |
| Build | Bundle size check on initial chunk (≤ 200 KB gzipped) | small Node script after `vite build` |

## 12. Risks and decisions

| Risk / decision | Mitigation |
|---|---|
| Simplified models could teach wrong intuitions | Each widget has a "Model limits" note. Formulas are based on documented defaults (PostgreSQL planner costs, autovacuum thresholds, the HPA formula). Content reviews check claims against official docs. |
| Content volume (16 deep lessons, about 50 questions, about 120 glossary terms) is the largest effort | Build platform and one lesson end to end first (vertical slice), then add lessons in batches. Content tests catch structural gaps early. |
| Streak based on the local clock can be gamed | Acceptable. There is no server and no competitive element. |
| `localStorage` cleared by the browser | Export reminder on the Me page and after every 5 completed lessons (dismissible). |
| Tailwind v4 is newer than v3 | It is the current stable release with a first-party Vite plugin. Pin exact versions. |
| PRS drops when a new track goes live | The "N of 6 tracks live" badge is always visible, and a one-time notice explains the drop. |
