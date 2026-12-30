# ZeroToProd Academy

An interactive, 100% client-side learning app that takes you from zero to production-ready across six tracks: Databases, DevOps, Cloud Ops, DevSecOps, Cloud Security, and SRE. Every scenario uses **ShopStack**, a fictional e-commerce platform.

- Static SPA: React 18, Vite, TypeScript, Tailwind CSS v4, Zustand. No backend and no runtime network calls.
- Progress is saved in `localStorage`, with JSON export and import on the **Me** page.
- Every lesson has five parts: mental model, diagram, hands-on simulator, production trap, and a Quick Check with three-tier hints.

Project rules live in [`.kiro/steering/project-rules.md`](.kiro/steering/project-rules.md). The spec is in [`.kiro/specs/zerotoprod-academy/`](.kiro/specs/zerotoprod-academy/).

## Getting started

```bash
nvm use          # Node 22 (see .nvmrc)
npm install
npm run dev      # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm run lint` | ESLint (TypeScript, React hooks, jsx-a11y), zero warnings allowed |
| `npm run typecheck` | `tsc --noEmit` in strict mode |
| `npm test` | Vitest: simulators, domain logic, store, content contract, accessibility |
| `npm run check:bundle` | Fails if the initial JS is over 200 KB gzipped (run after `build`) |

CI (`.github/workflows/ci.yml`) runs install, lint, typecheck, tests, build, and the bundle check on every pull request.

## Project layout

```
src/
  content/   tracks, lessons, glossary, learning path (data only)
  sim/       pure, deterministic simulator engines (no React)
  widgets/   React views over the engines, registered by id and lazy-loaded
  domain/    XP, levels, streaks, readiness score, search, next lesson
  store/     Zustand store, persistence, migrations, import/export
  features/  pages: dashboard, path, tracks, lesson, quiz, tools, glossary, bookmarks, me
  ui/        shared components
tests/       Vitest suites
```

Full contributor docs (adding lessons, tracks, and widgets) arrive with task 38 of the spec.

## Deploy

- **Vercel:** import the repo. `vercel.json` sets the build, SPA rewrites, and security headers.
- **Netlify:** build command `npm run build`, publish directory `dist`. `public/_redirects` and `public/_headers` handle routing and headers.
