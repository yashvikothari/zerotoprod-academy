# Implementation Plan: ZeroToProd Academy (Sprint 1)

Tasks are ordered so the platform works end to end early (a vertical slice with one real lesson), then lessons are added in batches. Every task ends with `npm run lint && npm run typecheck && npm test` passing. Requirement references are in `_Requirements_` lines.

## Phase 0: Foundation

- [x] 1. Scaffold the project
  - Vite + React 18 + TypeScript (`strict`, `noUncheckedIndexedAccess`), Tailwind CSS v4 via `@tailwindcss/vite`, React Router v7, Zustand, Zod, lucide-react, self-hosted Inter and JetBrains Mono.
  - ESLint 9 flat config (typescript-eslint, react-hooks, jsx-a11y, `react/no-danger: error`), Prettier, Vitest + RTL + jsdom + axe-core.
  - Scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:watch`, `check:bundle`.
  - Pin exact dependency versions. Add `.gitignore`, `.nvmrc` (Node 20 LTS or newer), `.editorconfig`.
  - _Requirements: 1.1, 19.1_

- [x] 2. Deployment and security files
  - `vercel.json` with SPA rewrites, security headers, and immutable caching for `/assets/*`.
  - `public/_redirects` (`/*  /index.html  200`) and `public/_headers` mirroring the security headers.
  - `public/theme-init.js` (no inline scripts, CSP-safe) and load it in `index.html` before CSS.
  - Test that scans `src/` for `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`.
  - `scripts/check-bundle.mjs` that fails if the initial JS chunk exceeds 200 KB gzipped.
  - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.7, 17.1_

- [x] 3. Design tokens and theming
  - CSS variables for both themes in `src/styles/index.css`, `@theme` mapping, class-based `dark` variant, focus-visible ring, base typography.
  - `src/styles/tokens.ts` with the same values and `tests/a11y/contrast.test.ts` asserting AA contrast for every text, border, and track-accent pair in both themes.
  - _Requirements: 17.1, 17.2, 17.3_

## Phase 1: Content model and domain logic

- [x] 4. Content schema and registry
  - `src/content/schema.ts`: `TrackDefinition`, `LessonSummary`, `Lesson`, `Question` (3-hint tuple), `Block`, `DiagramSpec`, `GlossaryTerm`, `PathEntry`, plus matching Zod schemas.
  - `src/content/registry.ts` with all six tracks. Databases and DevOps are `available` (initially with empty lesson lists); Cloud Ops, DevSecOps, Cloud Security, and SRE are `planned` with outlines and sprint numbers from design 4.7.
  - `src/content/shopstack.ts` with the fictional constants from design 4.8.
  - `src/content/path.ts` with the Start from Zero order (entries added as lessons land).
  - _Requirements: 4.1, 4.4, 15.1, 15.2, 15.5_

- [x] 5. Content validation test suite (`tests/content/`)
  - 5-part contract present and non-empty; at least 3 questions; exactly 3 hints each; summary matches full lesson; unique lesson, question, term, and widget IDs; prerequisite graph acyclic with known IDs; path order respects prerequisites; `[[term]]` references resolve; definitions are 2 sentences or fewer; lesson `widgetId` exists in the widget registry.
  - Synthetic-data scanner over all content and sim seed data: IPv4 allow-list (with version-string context rules), domain allow-list, secret-pattern deny-list, `EXAMPLE-NOT-A-SECRET-` placeholder rule.
  - Include negative fixtures that prove each check fails when it should.
  - _Requirements: 4.2, 6.2, 7.1, 7.2, 10.3, 15.5, 18.1, 18.2, 18.3, 18.4_

- [x] 6. Domain functions (`src/domain/`) with unit tests
  - `date.ts` (local `YYYY-MM-DD`, calendar day diff), `streak.ts`, `xp.ts` (award table and keys), `levels.ts`, `prs.ts` (formula over available tracks only, coverage badge text, bands, focus areas, zero-denominator safety), `nextLesson.ts`, `search.ts`.
  - Edge cases: empty state, DST change, clock moved back, all lessons complete, planned tracks only.
  - _Requirements: 3.3, 4.4, 8.1 to 8.6, 9.1 to 9.5, 10.5_

## Phase 2: State and persistence

- [x] 7. Zustand store with persistence
  - Slices: progress, gamification (XP + streak), bookmarks, settings, toolState. Actions: `recordWidgetUse`, `submitAnswer`, `revealHint`, `completeLessonIfEligible`, `toggleBookmark`, `setTheme`, `setToolState`, `reset`.
  - `persist` with key `ztp-academy`, `version: 1`, `migrate` chain, safe `StateStorage` wrapper (memory fallback on `SecurityError` / `QuotaExceededError`), Zod validation on load with backup key on failure, theme mirror to `ztp-theme`.
  - Tests for migration, corrupt data recovery, memory fallback, completion rule, XP de-duplication.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 6.8, 7.5, 7.6, 8.2_

- [x] 8. Import, export, and reset
  - Export to `zerotoprod-progress-YYYY-MM-DD.json` with metadata.
  - Import pipeline: 1 MB cap, JSON parse, app marker, migrate, Zod validate, drop unknown IDs with a count, summary, Replace or Merge (merge rules from design 7.3). Current state unchanged on any error.
  - Reset dialog with export offer and typed `RESET` confirmation.
  - Unit tests for each rejection path and the merge rules.
  - _Requirements: 2.5, 2.6, 2.7, 2.8, 2.9_

## Phase 3: App shell and core screens

- [x] 9. UI primitives (`src/ui/`)
  - Button, Card, Badge, Tabs, Dialog and Popover (focus trap, Escape), Toast, ProgressRing (labelled), CodeBlock (Copy button, destructive badge, contained horizontal scroll), Skeleton, ErrorBoundary, `renderInline()` for `**bold**`, `` `code` ``, `[[term]]`.
  - Block renderer for all `Block` types. `FlowDiagram` SVG renderer with title/desc, LR to TB switch on narrow screens, and step highlighting that respects reduced motion.
  - _Requirements: 6.4, 6.6, 6.7, 17.3, 17.5_

- [x] 10. App shell, routing, and responsive navigation
  - Router with lazy routes from design section 9, Not Found page, Suspense skeleton, chunk-error boundary.
  - Desktop sidebar (≥1024px); mobile top bar + bottom tab bar (<1024px) with Home, Tracks, Tools, Glossary, Me; safe-area insets; 44px targets; skip link and landmarks.
  - Theme toggle and reduced-motion setting. Storage warning banners.
  - Component tests for nav switching by viewport and Not Found handling of unknown IDs.
  - _Requirements: 1.5, 1.6, 2.3, 2.4, 16.1, 16.2, 16.4, 16.5, 17.1, 17.4_

- [x] 11. Home dashboard and Start from Zero page
  - Six-track roadmap with progress rings and status, Start from Zero card, streak / XP / level / 7-day strip, PRS with band, "N of 6 tracks live" badge, new-track notice, per-track breakdown, explanation, and focus areas, recent bookmarks, first-run welcome.
  - `/path` page listing the full ordered path with status and planned-track placeholders.
  - _Requirements: 3.1 to 3.7, 4.3, 4.4, 9.4, 9.5, 9.6_

- [x] 12. Track view
  - Tier-grouped lesson cards (title, summary, minutes, tier, completion, best score, bookmark), live search filter, links to track glossary and tools.
  - Planned-track rendering: outline, planned sprint, no dead links.
  - _Requirements: 5.1 to 5.5, 15.3_

- [x] 13. Lesson player and Quick Check
  - Five sections in order with progress indicator and jump links (`#why`, `#diagram`, `#lab`, `#trap`, `#check`); sticky outline on desktop, section-tab strip on mobile.
  - Prerequisite notice (soft gating), bookmark toggle, previous/next, `lastVisited` tracking.
  - Quick Check: single, multi, order (move up/down buttons), numeric with tolerance; hints revealed one tier at a time; feedback and explanation via `aria-live`; retry; XP awards; completion when widget used and all answers correct.
  - Component tests for hint order, retry, XP once, and the completion rule.
  - _Requirements: 4.3, 6.1, 6.3, 6.5, 6.8, 6.9, 7.1 to 7.6, 8.1, 8.2, 16.3_

- [x] 14. Glossary, bookmarks, global search, and Me page
  - Glossary list with track filter and search; term detail with related terms and the lessons that teach it; bookmarkable terms.
  - Bookmarks page grouped by type, most recent first.
  - Global search dialog (`/`, `Ctrl/Cmd+K`, mobile search button) over lessons, terms, and tools.
  - Me page: stats, theme, motion, export/import/reset, export reminder.
  - _Requirements: 10.1, 10.2, 10.4, 10.5, 11.1 to 11.3, 2.5 to 2.9_
  - Note: the Me page carries a standing backup reminder. The "remind after every 5 completed lessons" prompt is deferred to task 25, when there are enough lessons to trigger it.

## Phase 4: Widget framework and vertical slice

- [x] 15. Widget framework
  - `src/widgets/registry.ts` (`WidgetMeta`, lazy `load`), `useWidgetState` (store-backed, schema-validated, defaults on failure), `WidgetFrame` (Reset, Copy/Paste inputs as validated JSON, Model limits, `aria-live` results), `StepControls`, SVG charts (Line, Area, Bar, Timeline, Gauge) with text summary and data-table toggle, slider/number/select fields.
  - `src/sim/rng.ts` (mulberry32, Zipf sampler) with determinism tests.
  - _Requirements: 12.2, 12.4, 12.5, 13.2, 17.5, 17.6_
  - Note: BarChart and StepControls are built. Line, Area, Timeline and Gauge charts are added with the first lesson that needs them (tasks 20 and 22).

- [x] 16. Tools Hub
  - `/tools` grouped by track from registry entries with `standaloneTool: true`; `/tools/:toolId` page reusing the same widget in `tool` mode; first-use XP; planned tracks excluded automatically.
  - _Requirements: 12.1, 12.2, 12.3, 8.1_

- [x] 17. Vertical slice: Lesson 1.3 Indexes & Query Plans
  - `sim/databases/queryPlanner.ts` (cost model from design 6) with tests: Seq vs Index choice by selectivity, leftmost-prefix rule, Index Only Scan with visibility, `ORDER BY ... LIMIT` avoiding Sort, SSD `random_page_cost` effect.
  - Query Plan Analyzer widget (lesson and tool), full lesson content (5 parts, at least 3 questions with 3-tier hints), glossary terms.
  - Checkpoint: content tests, axe, and the bundle check all pass. **Pause for a quick review of look and feel before mass content.**
  - Note: lesson 1.3 lists no prerequisites until lesson 1.1 ships (task 18 adds `databases/relational-modeling`). Initial JS measured at 92.5 KB gzipped in CI.
  - _Requirements: 6, 7, 13 (row 1.3), 13.1 to 13.4_

## Phase 5: Track 1, Databases & Storage

Each task below includes: the pure sim engine with unit tests for its documented behaviors, the widget component with a "Model limits" note, the full 5-part lesson, at least 3 Quick Check questions with 3-tier hints, glossary terms, path and registry entries.

- [x] 18. Lesson 1.1 Relational Modeling & Normalization: `normalization.ts` + Normalization Lab. _Requirements: 13 (1.1), 13.1, 13.2, 13.4_
- [x] 19. Lesson 1.2 ACID & Transactions (introduces WAL): `transactions.ts` + Transaction Timeline with isolation-level presets. _Requirements: 13 (1.2), 13.1, 13.2, 13.4_
- [x] 20. Lesson 1.4 MVCC, Autovacuum & Table Bloat: `mvccBloat.ts` + Bloat Simulator and custom tuple-version diagram. _Requirements: 13 (1.4), 13.1, 13.2, 13.4_
- [x] 21. Lesson 1.5 Connection Pooling with PgBouncer: `poolSim.ts` (Erlang C) + Pool Simulator (tool). _Requirements: 13 (1.5), 13.1 to 13.4_
- [x] 22. Lesson 1.6 Replication, Failover & PITR: `rpoRto.ts` (3 scenarios) + RPO/RTO Calculator (tool) with failover timeline. _Requirements: 13 (1.6), 13.1 to 13.4_
- [x] 23. Lesson 1.7 Object Storage & Versioning: `bucket.ts` + Bucket Lab. _Requirements: 13 (1.7), 13.1, 13.2, 13.4_
- [x] 24. Lesson 1.8 Redis Caching Patterns: `cacheSim.ts` (eviction policies, stampede) + Cache Simulator (tool). _Requirements: 13 (1.8), 13.1 to 13.4_
- [x] 25. Track 1 checkpoint: Databases glossary complete, track view fully populated, all content tests green, axe on one lesson per tier.
  - _Requirements: 5, 10, 13, 17.7_
  - Done: 8 lessons, 60 glossary terms; the export reminder deferred from task 14 now appears after every fifth completed lesson.

## Phase 6: Track 2, DevOps & Delivery

Same definition of done as Phase 5.

- [x] 26. Lesson 2.1 Linux Fundamentals: `linuxShell.ts` (virtual FS, permissions, processes, sockets, systemd, journal, allow-listed commands) + Linux Sandbox with 3 missions and mobile command chips. _Requirements: 14 (2.1), 14.1, 14.2, 14.4_
- [x] 27. Lesson 2.2 Git Workflows & Safe Reverts: `gitGraph.ts` + Git Graph Lab with shared-history safety warnings. _Requirements: 14 (2.2), 14.1, 14.2, 14.4_
- [x] 28. Lesson 2.3 Docker Multi-Stage Builds & Layer Caching: `dockerfile.ts` (parser, cache simulation, size model, rules DF001 to DF008) + Dockerfile Optimizer (tool). _Requirements: 14 (2.3), 14.1, 14.3, 14.4_
- [x] 29. Lesson 2.4 CI/CD Pipelines: `pipeline.ts` (DAG validation, critical path, run with failure injection) + Pipeline Builder (tool, button-based editing). _Requirements: 14 (2.4), 14.1, 14.3, 14.4, 16.6_
- [x] 30. Lesson 2.5 Kubernetes Primitives I: `cluster.ts` (reconcile loop, scheduling, endpoints, request trace) + Cluster Visualizer. _Requirements: 14 (2.5), 14.1, 14.4_
- [x] 31. Lesson 2.6 Kubernetes Primitives II: `hpaPdb.ts` (HPA formula, tolerance, stabilization, PDB eviction) + Scaling & Disruption Lab with ConfigMap/Secret panel. _Requirements: 14 (2.6), 14.1, 14.4_
- [x] 32. Lesson 2.7 Helm & GitOps Reconciliation: `gitops.ts` (mini template renderer, diff, sync policies) + GitOps Drift Simulator. _Requirements: 14 (2.7), 14.1, 14.4_
- [x] 33. Lesson 2.8 Blue-Green & Canary Rollouts: `rollout.ts` (traffic split, seeded metrics, analysis, rollback) + Rollout Simulator (tool) with strategy comparison. _Requirements: 14 (2.8), 14.1, 14.3, 14.4_
- [x] 34. Track 2 checkpoint: DevOps glossary complete, full Start from Zero path (16 lessons) validated, all content tests green.
  - _Requirements: 4.2, 5, 10, 14_
  - Done: 8 lessons, 59 glossary terms. A content test also fails if any glossary term is not taught by some lesson.

## Phase 7: Extensibility, quality, and release

- [x] 35. Planned-track extensibility proof
  - `tests/fixtures/fixtureTrack.ts`: a fixture track rendered as `planned`, then as `available` with one lesson and one widget, through dashboard, track view, lesson player, Tools Hub, PRS, and search with no UI code changes.
  - _Requirements: 15.3, 15.4_

- [x] 36. Accessibility and responsive pass
  - axe tests on dashboard, track view, a lesson, and a tool page (zero serious/critical).
  - Manual checklist recorded in `docs/qa-checklist.md`: 320px, 375px, 768px, 1024px, 1440px widths; keyboard-only run of every widget; reduced motion; light and dark themes; touch-only interaction for ordering, pipeline, and git widgets.
  - _Requirements: 16.4, 16.5, 16.6, 17.3 to 17.7_
  - Done: most of the checklist is automated in `scripts/e2e.mjs` (Playwright job in CI) against `scripts/serve-dist.mjs`, which applies the `vercel.json` rewrite and headers. The remaining manual items are listed in `docs/qa-checklist.md`.

- [x] 37. Performance pass
  - Confirm route, track, and widget code splitting; `check:bundle` under 200 KB gzipped initial JS; font subsetting/preload for Inter.
  - _Requirements: 1.7_
  - Done: routes, track lessons and all 16 widgets are separate chunks. `assetsInlineLimit: 0` keeps fonts out of data: URLs (the CSP blocks them). A small Vite plugin preloads the Inter Latin file; other subsets load on demand through unicode-range.

- [x] 38. README and contributor docs
  - Setup, scripts, architecture summary, how to add a lesson, how to add a track (planned → available), how to add a widget, content rules summary, deploy to Vercel and Netlify.
  - _Requirements: 19.3_

- [x] 39. Final verification
  - `npm run lint`, `typecheck`, `test`, `build`, `check:bundle` all pass. `vite preview` deep-link refresh check. Open a pull request with the results.
  - _Requirements: 1.5, 19.1, 19.2_
  - Done: the deep-link refresh check runs in the Playwright job for every route instead of a manual `vite preview` check.
