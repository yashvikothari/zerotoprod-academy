# Requirements: ZeroToProd Academy (Sprint 1)

## Introduction

ZeroToProd Academy is a 100% client-side interactive learning web app. It takes a learner from zero knowledge to production readiness across six tracks: Databases, DevOps, Cloud Ops, DevSecOps, Cloud Security, and SRE. Every scenario uses the fictional e-commerce platform ShopStack.

**Sprint 1 scope:**
- Core platform: dashboard, track view, lesson player, glossary, bookmarks, tools hub, progress, persistence, import/export, theming, responsive navigation.
- Track 1 (Databases & Storage): 8 lessons, fully built.
- Track 2 (DevOps & Delivery): 8 lessons, fully built.
- Tracks 3 to 6: typed schemas, navigation cards, and planned outlines only, so later sprints add content files without UI refactoring.

**Out of scope for Sprint 1:** lesson content for Tracks 3 to 6, user accounts, cloud sync, multi-device sync (other than manual JSON import/export), certificates, i18n.

All rules in `.kiro/steering/project-rules.md` apply to every requirement below.

## Glossary of spec terms

- **Track**: a top-level subject area (for example, Databases).
- **Lesson**: one unit of learning that follows the 5-part lesson contract.
- **Tier**: lesson difficulty: Beginner, Intermediate, or Production-Ready.
- **Widget**: an interactive simulator, calculator, or lab embedded in a lesson; it may also appear in the Tools Hub.
- **Quick Check**: the end-of-lesson quiz.
- **XP**: experience points earned from learning activity.
- **Production Readiness Score (PRS)**: a 0 to 100 score that summarizes demonstrated mastery across all six tracks.
- **Start from Zero path**: the recommended linear lesson order across tracks.

---

## Requirement 1: Static SPA and deployment

**User story:** As the site owner, I want a fully static build that deploys to Vercel or Netlify with no server, so hosting is free and nothing can leak from a backend.

**Acceptance criteria**
1. WHEN `npm run build` runs THEN the system SHALL output a static `dist/` folder containing only HTML, JS, CSS, fonts, and images.
2. The system SHALL NOT make any network request at runtime other than loading its own static assets from the same origin.
3. The repository SHALL include `vercel.json` that rewrites all non-asset routes to `/index.html` and sets security headers (CSP with `default-src 'self'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`).
4. The repository SHALL include `public/_redirects` containing `/*  /index.html  200`.
5. WHEN a user hard-refreshes any deep link (for example, `/tracks/devops/canary-rollouts`) THEN the app SHALL render that route.
6. WHEN a route does not exist THEN the app SHALL render a Not Found page with a link to the dashboard.
7. The initial JavaScript payload SHALL be 200 KB gzipped or less. Track content and widgets SHALL be lazy-loaded.

## Requirement 2: Local persistence and JSON import/export

**User story:** As a learner, I want my progress saved automatically and portable between browsers, so I never lose my work.

**Acceptance criteria**
1. The system SHALL persist progress, XP, streak, quiz attempts, bookmarks, widget presets, and settings to `localStorage` under one versioned key.
2. WHEN the persisted data version is older than the current version THEN the system SHALL migrate it without data loss.
3. IF persisted data cannot be parsed or fails validation THEN the system SHALL keep a copy under a backup key, start with a fresh state, and tell the user with a dismissible notice.
4. IF `localStorage` is unavailable or full THEN the system SHALL keep working in memory and warn the user that progress will not be saved.
5. WHEN the user selects Export THEN the system SHALL download a JSON file named `zerotoprod-progress-YYYY-MM-DD.json` containing the full persisted state and its schema version.
6. WHEN the user imports a file THEN the system SHALL reject files larger than 1 MB, non-JSON files, and JSON that fails schema validation, with a specific error message, and SHALL leave the current state unchanged.
7. WHEN an import is valid THEN the system SHALL show a summary (lessons completed, XP, bookmarks) and ask the user to choose **Replace** or **Merge** before applying it.
8. WHEN merging THEN the system SHALL keep the union of completed lessons and bookmarks, the higher XP total, and the more recent timestamp per lesson record.
9. WHEN the user selects Reset Progress THEN the system SHALL require typed confirmation (`RESET`) and offer an export first.

## Requirement 3: Home dashboard

**User story:** As a learner, I want one screen that shows where I am and what to do next, so I keep momentum.

**Acceptance criteria**
1. The dashboard SHALL show all six tracks as a mastery roadmap. Each track SHALL show a progress ring with percent of lessons completed, the lesson count, and its status (Available or Coming in Sprint N).
2. Progress rings SHALL show the percentage as text and SHALL NOT rely on color alone.
3. The dashboard SHALL show a **Start from Zero** card with the next incomplete lesson on the recommended path, its track, tier, and estimated minutes, plus a Continue button.
4. The dashboard SHALL show the current daily streak, longest streak, total XP, current level, and a 7-day activity strip.
5. The dashboard SHALL show the Production Readiness Score (0 to 100) with a per-track breakdown and a short explanation of how it is calculated.
6. WHEN the user has no progress THEN the dashboard SHALL show a first-run welcome explaining the path, the 5-part lesson format, and that data stays in the browser.
7. The dashboard SHALL show up to 5 recently bookmarked lessons.

## Requirement 4: Start from Zero path and prerequisites

**User story:** As a beginner, I want a single ordered path that never skips a fundamental, so I don't have gaps.

**Acceptance criteria**
1. The system SHALL define the Start from Zero path as an ordered list of lesson IDs in content data, not in UI code.
2. Every lesson SHALL declare its prerequisite lesson IDs. A validation test SHALL fail IF any lesson appears in the path before one of its prerequisites, or IF the prerequisite graph has a cycle or an unknown ID.
3. WHEN a user opens a lesson with incomplete prerequisites THEN the system SHALL show a notice listing them with links, and SHALL still allow the user to continue (soft gating).
4. The path SHALL include placeholders for Tracks 3 to 6 that render as "Coming soon" and are skipped when choosing the next lesson.

## Requirement 5: Track view

**User story:** As a learner, I want to see a track's structure from beginner to production, so I understand the journey.

**Acceptance criteria**
1. The track view SHALL group lessons into three sections in order: Beginner, Intermediate, Production-Ready.
2. Each lesson card SHALL show title, one-line summary, estimated minutes, tier, completion state, Quick Check best score, and bookmark toggle.
3. The track view SHALL include a search box that filters lessons by title, summary, and tags as the user types.
4. The track view SHALL link to the track's glossary terms and the track's tools.
5. WHEN a track is a stub THEN the track view SHALL show the planned lesson outline, the planned sprint, and no broken links.

## Requirement 6: Lesson player and the 5-part contract

**User story:** As a learner, I want every lesson to follow the same structure, so I build intuition before details.

**Acceptance criteria**
1. Each lesson SHALL render these five sections in order: (1) Mental Model "Why it exists", (2) Visual Diagram/Flow, (3) Hands-on Widget, (4) Common Production Trap, (5) Quick Check.
2. The content schema SHALL make all five sections required. A content test SHALL fail the build IF any section is missing or empty.
3. The lesson player SHALL show a section progress indicator and allow jumping to any section.
4. Each diagram SHALL have an accessible title and a text description.
5. Each Production Trap SHALL contain: scenario, symptom (what you see, such as an error or metric), root cause, fix, and prevention.
6. Glossary terms in lesson text SHALL link to their glossary entry with an inline definition popover that works with keyboard and touch.
7. Code and command blocks SHALL use monospace font, scroll horizontally inside their container, and have a Copy button. Destructive commands SHALL carry a visible warning label.
8. A lesson SHALL be marked complete WHEN the user has interacted with the widget at least once AND answered every Quick Check question correctly (any number of attempts).
9. The user SHALL be able to bookmark a lesson and navigate to previous/next lessons in the track.

## Requirement 7: Quick Check with 3-tier hints

**User story:** As a learner, I want hints that guide me without giving the answer away, so I actually learn.

**Acceptance criteria**
1. Each Quick Check SHALL have at least 3 questions. Supported types: single choice, multiple choice, ordering, and numeric answer with tolerance.
2. Each question SHALL have exactly 3 hints, revealed one at a time in order: Tier 1 (nudge), Tier 2 (concept), Tier 3 (near-answer).
3. WHEN the user submits an answer THEN the system SHALL show correct/incorrect feedback and the explanation, and announce it through an `aria-live` region.
4. WHEN the user answers incorrectly THEN the system SHALL allow a retry.
5. The system SHALL record per question: attempts, hints used, and whether it was correct on the first attempt.
6. The best score and first-attempt accuracy SHALL be stored per lesson.

## Requirement 8: XP, levels, and daily streak

**User story:** As a learner, I want visible rewards for consistent practice, so I come back daily.

**Acceptance criteria**
1. The system SHALL award XP as follows: lesson completed +100 (Beginner), +150 (Intermediate), +200 (Production-Ready); each question correct on first attempt +20, reduced by 5 per hint used (minimum +5); first widget interaction per lesson +10; first use of each Tools Hub tool +10.
2. XP for a given action SHALL be awarded only once (re-doing a lesson does not farm XP).
3. Level SHALL be derived from total XP using a fixed, documented table.
4. The system SHALL count a day as active WHEN the user earns any XP that day, using the browser's local calendar date.
5. The streak SHALL increment on the first active day after an active previous day, stay the same for further activity on the same day, and reset to 1 IF one or more calendar days were skipped.
6. The system SHALL record the longest streak and the last 30 active dates.

## Requirement 9: Production Readiness Score

**User story:** As a learner, I want an honest score of how production-ready I am, so I know where my gaps are.

**Acceptance criteria**
1. The PRS SHALL be calculated by a pure, unit-tested function from persisted progress only.
2. Per track, the score SHALL combine tier-weighted lesson completion (Beginner 1, Intermediate 2, Production-Ready 3) at 60% and hint-weighted Quick Check first-attempt accuracy at 40%. A first-attempt correct answer counts 1.0, minus 0.25 per hint used (minimum 0.25). Unanswered or not-first-attempt-correct questions count 0. The denominator is all questions in the track.
3. The overall PRS SHALL be the equal-weight average of the **available (built) tracks only**. Planned tracks SHALL be excluded from the average, not counted as 0.
4. Next to the PRS, the dashboard SHALL show a coverage badge such as "2 of 6 tracks live", derived from track statuses, so the score's scope is always visible.
5. The dashboard SHALL also show a band label: 0 to 24 "Foundations", 25 to 49 "Practitioner", 50 to 74 "Operator", 75 to 100 "Production-Ready".
6. The dashboard SHALL show the 3 lowest-scoring available lessons or tracks as suggested focus areas.

## Requirement 10: Glossary and search

**User story:** As a beginner, I want every term defined in plain English, so jargon never blocks me.

**Acceptance criteria**
1. The system SHALL provide a glossary page with all terms, filterable by track and searchable by term, alias, and definition text.
2. Each term SHALL have: a plain-English definition (2 sentences or fewer), an optional ShopStack example, related terms, and the lessons that teach it.
3. A content test SHALL fail IF a lesson references a glossary term ID that does not exist.
4. Terms SHALL be bookmarkable.
5. The app SHALL provide a global search (shortcut `/` or `Ctrl/Cmd+K` on desktop; a search button on mobile) across lessons, glossary terms, and tools.

## Requirement 11: Bookmarks

**User story:** As a learner, I want to save lessons, terms, and tools to revisit later.

**Acceptance criteria**
1. The user SHALL be able to bookmark and un-bookmark lessons, glossary terms, and tools.
2. A Bookmarks page SHALL list bookmarks grouped by type, most recent first.
3. Bookmarks SHALL persist and be included in export/import.

## Requirement 12: Interactive Tools Hub

**User story:** As a practitioner, I want direct access to every calculator and simulator without going through a lesson.

**Acceptance criteria**
1. The Tools Hub SHALL list every widget flagged as a standalone tool, grouped by track, with a name, a one-line description, and the lesson that teaches it.
2. Each tool SHALL have its own route (`/tools/:toolId`) and SHALL work identically to its in-lesson version.
3. Tools from stub tracks SHALL NOT be listed until they exist.
4. Each tool SHALL have a Reset button and SHALL keep the user's last inputs across reloads.
5. Tools with shareable state SHALL let the user copy their current inputs as JSON and paste JSON back in (validated).

## Requirement 13: Track 1, Databases & Storage (8 lessons)

**User story:** As a beginner, I want to learn how ShopStack's data layer works and fails, so I can run databases in production.

Each lesson SHALL satisfy Requirements 6 and 7. Lessons and their required widgets:

| # | Lesson | Tier | Required widget behavior |
|---|--------|------|---------------------------|
| 1.1 | Relational Modeling & Normalization | Beginner | **Normalization Lab:** the learner starts from a denormalized `orders` sheet, splits it into tables, and picks keys. The widget detects update, insert, and delete anomalies and reports which normal form (1NF, 2NF, 3NF) the design satisfies. |
| 1.2 | ACID & Transactions | Beginner | **Transaction Timeline:** two sessions run interleaved steps (BEGIN, read, write, COMMIT, ROLLBACK) against a stock counter. The learner picks an isolation level (Read Committed, Repeatable Read, Serializable) and sees lost updates, non-repeatable reads, or serialization failures appear or disappear. |
| 1.3 | Indexes & Query Plans | Intermediate | **Query Plan Analyzer:** the learner sets table rows, predicate selectivity, available indexes (B-tree single/composite), and `LIMIT`/`ORDER BY`. The widget chooses Seq Scan, Index Scan, Index Only Scan, or Bitmap Heap Scan using a simplified, documented cost model, and shows an `EXPLAIN`-style tree with estimated cost and rows. |
| 1.4 | MVCC, Autovacuum & Table Bloat | Intermediate | **Bloat Simulator:** the learner sets update rate, autovacuum thresholds (`scale_factor`, `threshold`), and a long-running transaction toggle. A time-stepped chart shows live tuples, dead tuples, table size, and when vacuum runs or is blocked. |
| 1.5 | Connection Pooling with PgBouncer | Intermediate | **Pool Simulator:** the learner sets app replicas, connections per replica, `max_connections`, pool mode (session/transaction), pool size, and query duration. The widget shows DB connection usage, client wait queue, and errors such as "too many connections". |
| 1.6 | Replication, Failover & PITR Backups | Production-Ready | **RPO/RTO Calculator:** inputs are backup frequency, WAL archive interval, replication mode (async/sync) and lag, restore throughput, DB size, and detection/promotion time. Outputs are worst-case RPO and RTO with a per-step breakdown and a pass/fail against target SLOs. Includes a failover timeline. |
| 1.7 | Object Storage & Versioning | Intermediate | **Bucket Lab:** the learner uploads, overwrites, and deletes synthetic objects in a versioned or unversioned bucket, applies lifecycle rules, and attempts recovery of a deleted object. Shows version stack, delete markers, and storage cost. |
| 1.8 | Redis Caching Patterns | Production-Ready | **Cache Simulator:** cache-aside reads and writes against a simulated DB with configurable key popularity (Zipf skew), TTL, max memory, and eviction policy (`allkeys-lru`, `allkeys-lfu`, `volatile-ttl`, `noeviction`). Shows hit ratio, DB load, evictions, and a stampede demo when a hot key expires. |

**Acceptance criteria**
1. Each widget's core logic SHALL be a pure function or reducer in `src/sim/` with unit tests covering its documented behaviors.
2. Each widget SHALL be deterministic for a given input and seed, so results are reproducible.
3. The Query Plan Analyzer, Pool Simulator, RPO/RTO Calculator, and Cache Simulator SHALL also be available as standalone tools.
4. Each widget SHALL state its simplifications in a "Model limits" note so learners don't mistake it for real engine behavior.

## Requirement 14: Track 2, DevOps & Delivery (8 lessons)

**User story:** As a beginner, I want to learn how ShopStack is built, shipped, and run, so I can deliver safely to production.

Each lesson SHALL satisfy Requirements 6 and 7. Lessons and their required widgets:

| # | Lesson | Tier | Required widget behavior |
|---|--------|------|---------------------------|
| 2.1 | Linux Fundamentals: Processes, Ports, Permissions, systemd | Beginner | **Linux Sandbox:** a simulated shell over an in-memory host `app-01` (10.60.1.11) supporting a fixed command set (`ps`, `ss -tlnp`, `ls -l`, `chmod`, `chown`, `id`, `systemctl status/start/stop/restart/enable`, `journalctl -u`, `kill`). Guided missions include "find what's on port 8080", "fix a permission-denied config", and "make `cart-svc` restart on failure". |
| 2.2 | Git Workflows & Safe Reverts | Beginner | **Git Graph Lab:** a visual commit graph where the learner runs `commit`, `branch`, `switch`, `merge`, `rebase`, `revert`, and `reset` (soft/mixed/hard). The widget flags history-rewriting actions on shared branches and shows how `revert` safely undoes a bad deploy commit. |
| 2.3 | Docker Multi-Stage Builds & Layer Caching | Intermediate | **Dockerfile Optimizer:** an editable Dockerfile for `catalog-svc`. The widget parses supported instructions, simulates a rebuild after a source-only change, highlights which layers are cache hits or misses, estimates image size, and lists rule-based findings (copy order, missing multi-stage, root user, `latest` tags, secrets in `ENV`/`ARG`, missing `.dockerignore`). |
| 2.4 | CI/CD Pipelines | Intermediate | **Pipeline Builder:** the learner arranges stages (lint, test, build, scan, push, deploy-staging, approval, deploy-prod) and dependencies. The widget validates the DAG (cycles, deploy before test, prod without approval), shows the critical path and total duration with parallelism, and runs a simulated pipeline with injectable failures. |
| 2.5 | Kubernetes Primitives I: Pods, Deployments, Services, Ingress | Intermediate | **Cluster Visualizer:** the learner edits replica count, labels/selectors, and Service/Ingress rules. The widget shows reconciliation (desired vs actual pods), which pods a Service selects, and request routing from `203.0.113.20` (ingress) to pods in `10.60.4.0/22`. Selector mismatches produce visible "no endpoints" errors. |
| 2.6 | Kubernetes Primitives II: ConfigMaps/Secrets, HPA, PDB | Production-Ready | **Scaling & Disruption Lab:** the learner sets HPA min/max/target CPU and a traffic curve, and the widget plots replica count over time using the HPA formula. A node-drain step checks the PDB and shows whether eviction is allowed. A config panel shows why updating a ConfigMap does not restart pods, and that Secrets are base64-encoded, not encrypted. |
| 2.7 | Helm & GitOps Reconciliation | Production-Ready | **GitOps Drift Simulator:** the learner edits Helm values, renders a manifest diff, then makes a manual `kubectl edit` in the "cluster". The widget shows drift detection, sync, self-heal, and prune behavior under different sync policies. |
| 2.8 | Blue-Green & Canary Rollouts | Production-Ready | **Rollout Simulator:** the learner chooses blue-green or canary, step weights, pause durations, and analysis thresholds (error rate, p95 latency), and can inject a bad release. The widget runs traffic over time, shows affected users, and performs automatic promotion or rollback. |

**Acceptance criteria**
1. Each widget's core logic SHALL be a pure function or reducer in `src/sim/` with unit tests covering its documented behaviors.
2. The Linux Sandbox and Git Graph Lab SHALL never execute real commands. They SHALL interpret a fixed allow-list and reply `command not supported in this sandbox` for anything else.
3. The Dockerfile Optimizer, Pipeline Builder, and Rollout Simulator SHALL also be available as standalone tools.
4. Each widget SHALL state its simplifications in a "Model limits" note.

## Requirement 15: Data-driven schema for Tracks 3 to 6

**User story:** As a content author in Sprints 2 and 3, I want to add Cloud Ops, DevSecOps, Cloud Security, and SRE by adding content files only.

**Acceptance criteria**
1. All six tracks SHALL be defined through the same typed `TrackDefinition` schema with a `status` of `available` or `planned`.
2. Planned tracks SHALL include: ID, title, description, icon, accent color, planned sprint, and a planned lesson outline (IDs, titles, tiers, one-line summaries).
3. Planned tracks SHALL render on the dashboard, in navigation, and in the track view without errors, dead links, or zero-division in progress or score math.
4. Changing a track from `planned` to `available` and adding its lesson modules and widget registry entries SHALL be the only steps needed to ship it. A test SHALL prove this using a fixture track.
5. Lesson and widget IDs SHALL be unique across all tracks. A content test SHALL enforce this.

## Requirement 16: Responsive navigation and layout

**User story:** As a learner, I want the app to work equally well on my phone and my laptop.

**Acceptance criteria**
1. WHEN the viewport is under 1024px THEN the app SHALL show a top app bar (title, search, theme toggle) and a fixed bottom tab bar with: Home, Tracks, Tools, Glossary, and Me (bookmarks, settings, export/import).
2. WHEN the viewport is 1024px or wider THEN the app SHALL show a persistent left sidebar with the same destinations plus the track list.
3. Inside a lesson on mobile, the five sections SHALL be reachable through a horizontally scrollable top section-tab strip.
4. The layout SHALL have no page-level horizontal scroll at 320px width.
5. Touch targets SHALL be at least 44 by 44 CSS px. The bottom bar SHALL respect safe-area insets.
6. Widgets SHALL be usable with touch (no hover-only interactions, no drag-only interactions without a button alternative).

## Requirement 17: Theme, accessibility, and typography

**User story:** As any learner, including those using assistive tech, I want a readable, accessible interface.

**Acceptance criteria**
1. Dark mode SHALL be the default on first visit. A toggle SHALL switch to light mode and the choice SHALL persist. No flash of the wrong theme on load.
2. All text SHALL meet WCAG 2.2 AA contrast in both themes. Design tokens SHALL be defined once and checked by a contrast unit test.
3. Every interactive element SHALL be keyboard operable with a visible focus indicator.
4. The app SHALL provide a "Skip to content" link, semantic landmarks, and one `h1` per page.
5. WHEN `prefers-reduced-motion` is set THEN animations SHALL be disabled or reduced to fades, and time-stepped simulators SHALL default to manual stepping.
6. Charts SHALL have a text summary or data table alternative.
7. An automated accessibility check (axe) SHALL run in tests on the dashboard, a track view, a lesson, and a tool page with zero serious or critical violations.

## Requirement 18: Synthetic content compliance

**User story:** As the site owner, I want guaranteed fictional data, so the app never leaks or implies real infrastructure or credentials.

**Acceptance criteria**
1. A content test SHALL scan all content and widget seed data and fail IF it finds an IPv4 address outside `10.60.0.0/21`, `203.0.113.0/24`, `198.51.100.0/24`, `127.0.0.0/8`, or the literal `0.0.0.0` (needed for bind addresses such as `0.0.0.0:8080`). Version-like strings such as `1.2.3.4` in image tags SHALL be excluded by context rules, not by widening the allow-list.
2. The test SHALL fail IF it finds a domain that is not `*.example`, `*.test`, `localhost`, or a documented allow-list of technology documentation names shown as plain text.
3. The test SHALL fail IF it finds strings that match common real secret formats (AWS access key IDs, GitHub tokens, Stripe live keys, private key PEM headers, JWTs).
4. Placeholder secrets SHALL use the `EXAMPLE-NOT-A-SECRET-` prefix.

## Requirement 19: Quality gates

**Acceptance criteria**
1. `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` SHALL pass with zero errors.
2. Every sim engine SHALL have unit tests. Scoring, streak, XP, migration, and import validation SHALL have unit tests including edge cases (empty state, day boundaries, corrupt import).
3. A README SHALL document local setup, scripts, how to add a lesson, how to add a track, and how to deploy to Vercel and Netlify.
