---
inclusion: always
---

# ZeroToProd Academy: Project Rules

These rules are mandatory for every change in this repository. If a request conflicts with a rule, stop and ask before proceeding.

## 1. Architecture: 100% static SPA

- Stack: React 18, Vite, TypeScript (`strict: true`), Tailwind CSS. React Router for client-side routing. Zustand for state.
- **No backend of any kind.** No API routes, serverless functions, edge functions, external databases, auth providers, analytics beacons, WebSockets, Server-Sent Events, or third-party fetches at runtime.
- Every lab, simulator, calculator, and quiz runs purely in browser memory. Simulation logic lives in pure, framework-free TypeScript modules (`src/sim/**`) so it can be unit-tested without React.
- Persistence is `localStorage` only (via Zustand `persist`), with a versioned schema and a `migrate` function. Users can export all progress to a JSON file and import it back. Imported JSON is untrusted input: validate it with a schema before it touches the store, and cap its size.
- No runtime CDN assets. Fonts, icons, and images are bundled or self-hosted under `public/`.
- The production build (`npm run build`) must output a fully static `dist/` folder.

## 2. Deployment files (must always exist and stay correct)

- `vercel.json`: SPA rewrite of all non-file routes to `/index.html`, plus security headers (CSP with `default-src 'self'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`).
- `public/_redirects` (Netlify): `/*  /index.html  200`.
- Deep links such as `/tracks/databases/indexes-query-plans` must work on hard refresh on both hosts.

## 3. Synthetic content only: "ShopStack"

- All scenarios use the fictional e-commerce platform **ShopStack** (services such as `storefront`, `catalog-svc`, `cart-svc`, `orders-svc`, `payments-svc`, `orders-db`, `session-cache`).
- **Private addressing:** only `10.60.0.0/21` (10.60.0.0 to 10.60.7.255).
- **Public addressing:** only RFC 5737 documentation ranges `203.0.113.0/24` and `198.51.100.0/24`.
- **Also allowed:** loopback `127.0.0.0/8` and the bind address `0.0.0.0`. Nothing else.
- **ShopStack IP plan (use consistently):** `10.60.0.0/24` edge/load balancers, `10.60.1.0/24` app hosts, `10.60.2.0/24` databases, `10.60.3.0/24` cache and tooling, `10.60.4.0/22` Kubernetes pods. Public ingress `203.0.113.20`; external clients come from `198.51.100.0/24`.
- **Domains:** only RFC 2606 / RFC 6761 reserved names (`shopstack.example`, `*.shopstack.example`, `*.test`, `localhost`).
- **Zero real company names, customer names, products presented as real incidents, or real credentials.** Tool names (PostgreSQL, PgBouncer, Redis, Docker, Kubernetes, Helm, Argo CD/Flux, Git, systemd) may be named as technologies being taught, but never in fabricated "real company X" stories.
- Placeholder secrets must be obviously fake and must not match real secret-scanner patterns (no `AKIA…`, `ghp_…`, `sk_live_…`, PEM blocks). Use forms like `EXAMPLE-NOT-A-SECRET-001`.
- An automated content test enforces these rules (IP ranges, domains, banned secret patterns). Never disable or weaken it to make content pass.

## 4. First-principles pedagogy: the 5-part lesson contract

Every lesson MUST include all five parts, in this order. The content schema makes them required fields, and a test fails the build if any are missing or empty.

1. **Mental Model ("Why it exists")**: plain English, no unexplained jargon. Define every new term on first use and link it to the glossary.
2. **Visual Diagram / Flow**: an accessible inline SVG or React diagram (with a title and a text description for screen readers).
3. **Hands-on Interactive Widget or Mini-Simulator**: the learner changes inputs and sees consequences. Read-only animations do not count.
4. **Common Production Trap**: a realistic ShopStack failure scenario, its symptom, its root cause, and the fix.
5. **Quick Check**: at least 3 questions, each with exactly 3 tiered hints (Tier 1 nudge, Tier 2 concept, Tier 3 near-answer) and an explanation shown after answering.

Other content rules:
- Lessons are tagged with one tier: `beginner`, `intermediate`, or `production`. Declare prerequisites explicitly. No lesson may assume a concept that is not taught in it or in a prerequisite.
- Prefer concrete numbers and commands over abstractions. Commands shown must be safe to copy (no destructive commands without a clear warning label).

## 5. UI and accessibility

- Dark mode is the default; light mode is available and persisted.
- WCAG 2.2 AA minimum: 4.5:1 text contrast (3:1 for large text and UI boundaries), visible focus rings, full keyboard operation of every widget, `prefers-reduced-motion` respected, `aria-live` regions for simulator results, no information conveyed by color alone.
- Typography: Inter (UI) and JetBrains Mono (code), self-hosted. Body text at least 16px on mobile.
- Responsive layout: below 1024px use a top app bar plus a bottom tab bar; at 1024px and above use a left sidebar. Touch targets at least 44x44px. No horizontal page scroll at 320px width (code blocks and tables may scroll inside their own container).

## 6. Engineering conventions

- Content is data: typed TypeScript modules under `src/content/**` conforming to `src/content/schema.ts`. Adding a track or lesson must never require editing UI components, only content files and registry entries.
- Interactive widgets are registered in a widget registry by string id and lazy-loaded.
- Code-split per track and per widget. Initial JS budget: 200 KB gzipped or less.
- Tests: Vitest (+ React Testing Library) for sim engines, store, scoring, content validation, and key components. `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` must all pass before a change is considered done.
- No new runtime dependency without a stated reason. Prefer small, well-maintained libraries.
