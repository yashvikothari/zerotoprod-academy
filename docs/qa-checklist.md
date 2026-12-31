# QA checklist (Sprint 1)

This checklist covers tasks 36 and 39. Items marked **automated** run on every pull request; the job that runs them is named in brackets. Items marked **manual** need a person with real devices.

## Responsive layout

| Check                                                                                                                                                                                        | How                                                                         | Status                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------- |
| No page-level horizontal scroll at 320, 375, 768, 1024 and 1440 px on every route (dashboard, path, tracks, all 16 lessons, Tools Hub and all 7 tools, glossary, a term, bookmarks, Me, 404) | `scripts/e2e.mjs` compares `scrollWidth` with the viewport [Browser checks] | Automated                        |
| Bottom tab bar below 1024 px, sidebar at 1024 px and above, never both                                                                                                                       | `scripts/e2e.mjs` [Browser checks]                                          | Automated                        |
| Exactly one `h1` per page                                                                                                                                                                    | `scripts/e2e.mjs` and Vitest [Browser checks, verify]                       | Automated                        |
| Bottom bar clears the iPhone home indicator (safe-area inset)                                                                                                                                | Open on an iPhone with a home indicator                                     | Manual                           |
| Touch targets feel at least 44 px on a phone                                                                                                                                                 | Tap through a lesson and two tools                                          | Manual                           |
| Screenshots at 320 px and 1440 px for visual review                                                                                                                                          | `e2e-screenshots` artifact of the CI run                                    | Automated capture, manual review |

## Keyboard and screen reader

| Check                                                                                                                          | How                                                                                                                           | Status                                                      |
| ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| First Tab reaches "Skip to content"                                                                                            | `scripts/e2e.mjs` [Browser checks]                                                                                            | Automated                                                   |
| `/` opens search, typing finds results, Escape closes it                                                                       | `scripts/e2e.mjs` [Browser checks]                                                                                            | Automated                                                   |
| Dialogs trap focus and return it on close                                                                                      | Vitest component tests                                                                                                        | Automated                                                   |
| Every widget can be operated without a mouse: sliders, selects, checkboxes, toggle chips, terminal input, move up/down buttons | Each widget uses native inputs and buttons only; `tests/components/widgets.test.tsx` drives every widget through its controls | Automated (structure), manual (full run)                    |
| Simulator results are announced                                                                                                | Each widget has an `aria-live` summary in `WidgetFrame`                                                                       | Automated (present), manual (listen with VoiceOver or NVDA) |
| Scrollable code, tables, logs and diagrams can be focused and scrolled with the keyboard                                       | `ScrollArea` gives each one `tabIndex=0` and a label; axe `scrollable-region-focusable` runs in the browser job               | Automated                                                   |

## Accessibility audits

| Check                                                                                                         | How                                                                                             | Status                              |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------- |
| axe: zero serious or critical issues on dashboard, track views, one lesson per tier and every standalone tool | `tests/a11y/pages.test.tsx` in jsdom (no colour checks) [verify]                                | Automated                           |
| axe with colour contrast, dark and light themes, 375 and 1440 px                                              | `scripts/e2e.mjs` on 9 key pages [Browser checks]                                               | Automated                           |
| Design tokens meet 4.5:1 for text and 3:1 for UI boundaries in both themes                                    | `tests/a11y/contrast.test.ts` [verify]                                                          | Automated                           |
| Information is never colour-only                                                                              | Status badges carry text; chart series differ by dash pattern; test results use icons plus text | Reviewed in code, manual spot check |

## Motion and themes

| Check                                                                                   | How                                                   | Status                |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------- | --------------------- |
| With `prefers-reduced-motion: reduce`, time-stepped simulators hide Play and offer Step | `scripts/e2e.mjs` on the MVCC lesson [Browser checks] | Automated             |
| The in-app "Reduce motion: On" setting overrides the OS                                 | Me page, then open the MVCC lesson                    | Manual                |
| Dark mode on first visit, no flash of light theme, choice persists                      | `public/theme-init.js` runs before CSS                | Manual (hard refresh) |

## Security and deployment

| Check                                         | How                                                                                                                                         | Status    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| No CSP violations with the production headers | `scripts/serve-dist.mjs` serves `dist/` with `vercel.json` headers; the browser job fails on any `securitypolicyviolation` or console error | Automated |
| Deep links work on hard refresh               | Every route is loaded directly in the browser job                                                                                           | Automated |
| No runtime network calls                      | `tests/no-network.test.ts` scans `src/`; CSP `connect-src 'self'`                                                                           | Automated |
| Synthetic data only                           | `tests/content/synthetic.test.ts`                                                                                                           | Automated |
| Initial JS within 200 KB gzipped              | `npm run check:bundle` [verify]                                                                                                             | Automated |
| Netlify deploy preview behaves like Vercel    | Connect the repo to Netlify once                                                                                                            | Manual    |
