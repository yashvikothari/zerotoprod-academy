# ZeroToProd Academy

An interactive, 100% client-side learning app that takes you from zero to production-ready across six tracks: Databases, DevOps, Cloud Ops, DevSecOps, Cloud Security and SRE. Every scenario uses **ShopStack**, a fictional e-commerce platform.

- Static SPA: React 18, Vite, TypeScript (strict), Tailwind CSS v4, Zustand. No backend and no runtime network calls.
- Progress is saved in `localStorage`, with JSON export and import on the **Me** page.
- Every lesson has five parts: mental model, diagram, hands-on simulator, production trap, and a Quick Check with three-tier hints.
- Sprint 1 ships Databases (8 lessons) and DevOps (8 lessons), 16 simulators, 7 standalone tools and about 120 glossary terms. Cloud Ops, DevSecOps, Cloud Security and SRE are planned outlines.

Project rules live in [`.kiro/steering/project-rules.md`](.kiro/steering/project-rules.md). The spec is in [`.kiro/specs/zerotoprod-academy/`](.kiro/specs/zerotoprod-academy/).

## Getting started

```bash
nvm use          # Node 22 (see .nvmrc)
npm install
npm run dev      # http://localhost:5173
```

| Script                 | What it does                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`          | Start the Vite dev server                                                                                                                         |
| `npm run build`        | Build the static site into `dist/`                                                                                                                |
| `npm run preview`      | Serve `dist/` with Vite                                                                                                                           |
| `npm run serve:dist`   | Serve `dist/` with the exact rewrites and security headers from `vercel.json` (port 4173)                                                         |
| `npm run lint`         | ESLint (TypeScript, React hooks, jsx-a11y), zero warnings allowed                                                                                 |
| `npm run typecheck`    | `tsc --noEmit` in strict mode                                                                                                                     |
| `npm test`             | Vitest: simulators, domain logic, store, content contract, widgets, accessibility                                                                 |
| `npm run check:bundle` | Fails if the initial JS is over 200 KB gzipped (run after `build`)                                                                                |
| `npm run e2e`          | Playwright checks against `serve:dist`: every route at 320 to 1440 px, keyboard, reduced motion, CSP, and axe with colour contrast in both themes |

CI (`.github/workflows/ci.yml`) runs install, lint, typecheck, tests, build and the bundle check on every pull request, then the Playwright job. Screenshots from the browser job are uploaded as the `e2e-screenshots` artifact.

## Architecture

```
src/
  content/   tracks, lessons, glossary, learning path (data only, typed by content/schema.ts)
  sim/       pure, deterministic simulator engines (no React), one file per lesson
  widgets/   React views over the engines; catalog.ts registers them by id, lazy-loaded
  diagrams/  FlowDiagram renderer plus custom diagrams registered by componentId
  domain/    XP, levels, streaks, readiness score, search, next lesson
  store/     Zustand store, persistence, migrations, import/export
  features/  pages: dashboard, path, tracks, lesson, quiz, tools, glossary, bookmarks, me
  ui/        shared components
tests/       Vitest suites (sim, domain, store, content, widgets, components, a11y, extensibility)
scripts/     bundle budget, Vercel-like static server, Playwright checks
```

Three rules keep the layers apart:

1. **Content is data.** UI code never imports a specific track or lesson. It reads `content/registry.ts`.
2. **Simulators are pure.** Every engine in `src/sim` is a function or reducer with no React and no randomness except the seeded PRNG in `sim/rng.ts`, so it can be unit-tested and replayed.
3. **Widgets are registered.** Lessons refer to a widget by id. `widgets/catalog.ts` maps the id to a lazy component, an input schema (Zod) and default inputs.

## How to add a lesson

1. Add a `LessonSummary` to `src/content/tracks/<track>/summaries.ts` and include it in the track's `lessonIndex` (in teaching order). Set `tier`, `minutes`, `prerequisites` (lesson refs such as `databases/acid-transactions`) and `questionCount`.
2. Create `src/content/tracks/<track>/lessons/<lesson-id>.ts` exporting a `Lesson` that spreads the summary and fills all five parts:
   - `mentalModel`: headline plus plain-English blocks. Link every new term with `[[term-id]]` or `[[term-id|shown text]]`.
   - `diagram`: a `flow` spec (nodes on a row/column grid, numbered edges and step text) or a `custom` diagram registered in `src/diagrams/Diagram.tsx`.
   - `widget`: the widget id, an intro and a few tasks.
   - `trap`: scenario, symptom, root cause, fix and prevention. Mark destructive commands with `destructive: true`.
   - `quickCheck`: at least 3 questions (single, multi, order or numeric), each with exactly 3 hints: nudge, concept, near-answer.
3. Add it to `src/content/tracks/<track>/lessons/index.ts` and to `START_FROM_ZERO` in `src/content/path.ts` after its prerequisites.
4. Add any new terms to `src/content/glossary/<track>.ts` (definition of two sentences or fewer) and list them in the lesson's `glossaryTerms`.
5. Run `npm test`. The content suite fails on a missing part, wrong hint count, unknown term or widget, a prerequisite cycle, a path order problem, or any IP, domain or secret that breaks the synthetic-data rules.

## How to add a widget

1. Write the engine in `src/sim/<track>/<name>.ts` as pure functions, with tests in `tests/sim/`.
2. Add the input schema and defaults to `src/widgets/<track>/states.ts`. Keep engine imports type-only there so the registry stays small.
3. Write the component in `src/widgets/<track>/<Name>.tsx` as a default export that takes `WidgetProps`. Wrap it in `WidgetFrame` (Reset, copy and paste inputs, Model limits, `aria-live` summary), read inputs with `useWidgetState`, and call `onInteract()` on every learner change.
4. Register it in `src/widgets/catalog.ts`. Set `standaloneTool: true` to list it in the Tools Hub at `/tools/<id>`.

## How to ship a planned track

Cloud Ops, DevSecOps, Cloud Security and SRE are `PlannedTrack` objects in `src/content/tracks/<id>/index.ts` with an outline and a planned sprint. To ship one:

1. Change the module to an `AvailableTrack` (`status: 'available'`, `lessonIndex`, `loadLessons`), as Databases and DevOps do.
2. Add lessons, glossary terms (`src/content/glossary/index.ts`) and widgets as above.
3. Replace `{ plannedTrack: '<id>' }` in `src/content/path.ts` with the lesson refs.

No UI changes are needed. `tests/extensibility/available-track.test.tsx` proves it by switching SRE to available with fixture data and checking the dashboard, track view, lesson player, Tools Hub, readiness score and search.

## Content rules in short

- ShopStack only. Private IPs in `10.60.0.0/21`, public IPs in `203.0.113.0/24` and `198.51.100.0/24`, domains under `.example` or `.test`.
- No real company names or credentials. Placeholder secrets start with `EXAMPLE-NOT-A-SECRET-`.
- Every simulator states what it simplifies in its "Model limits" note.
- The full rules are in `.kiro/steering/project-rules.md`.

## Deploy

- **Vercel:** import the repository. `vercel.json` sets the build command, the SPA rewrite and the security headers (strict CSP with `default-src 'self'`).
- **Netlify:** build command `npm run build`, publish directory `dist`. `public/_redirects` and `public/_headers` handle routing and headers.

Deep links such as `/tracks/databases/indexes-query-plans` work on a hard refresh on both hosts. The Playwright job checks this against `scripts/serve-dist.mjs`, which applies the same rewrite and headers as `vercel.json`.
