// Real-browser checks against the production build served with vercel.json headers.
// Run: npm run build && node scripts/serve-dist.mjs & node scripts/e2e.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:4173';
const WIDTHS = [320, 375, 768, 1024, 1440];
const LESSONS = [
  'devops/linux-fundamentals',
  'devops/git-workflows',
  'databases/relational-modeling',
  'databases/acid-transactions',
  'databases/indexes-query-plans',
  'devops/docker-builds',
  'devops/cicd-pipelines',
  'databases/mvcc-vacuum-bloat',
  'databases/connection-pooling',
  'databases/object-storage',
  'devops/k8s-core',
  'databases/redis-caching',
  'databases/replication-pitr',
  'devops/k8s-config-scaling',
  'devops/helm-gitops',
  'devops/progressive-rollouts',
];
const TOOLS = [
  'query-plan-analyzer',
  'pool-simulator',
  'rpo-rto-calculator',
  'cache-simulator',
  'dockerfile-optimizer',
  'pipeline-builder',
  'rollout-simulator',
];
const ROUTES = [
  '/',
  '/path',
  '/tracks',
  '/tracks/databases',
  '/tracks/devops',
  '/tracks/sre',
  ...LESSONS.map((l) => `/tracks/${l}`),
  '/tools',
  ...TOOLS.map((t) => `/tools/${t}`),
  '/glossary',
  '/glossary/wal',
  '/bookmarks',
  '/me',
  '/does-not-exist',
];
const AXE_ROUTES = [
  '/',
  '/tracks/databases',
  '/tracks/devops/linux-fundamentals',
  '/tracks/databases/mvcc-vacuum-bloat',
  '/tracks/devops/k8s-core',
  '/tools/rollout-simulator',
  '/tools/pipeline-builder',
  '/glossary',
  '/me',
];
const axeSource = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');

const failures = [];
const fail = (msg) => {
  failures.push(msg);
  console.log(`  ✗ ${msg}`);
};
mkdirSync('e2e-artifacts', { recursive: true });

const browser = await chromium.launch();

async function openPage(width) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  return { context, page, errors };
}

async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.waitForSelector('h1', { timeout: 10_000 });
  // Lazy widgets: wait until any "Model limits" control has rendered.
  if (
    (await page.locator('#lab, [aria-label="Query Plan Analyzer"]').count()) > 0 ||
    page.url().includes('/tools/')
  ) {
    await page
      .getByRole('button', { name: /Model limits/ })
      .first()
      .waitFor({ timeout: 10_000 })
      .catch(() => {});
  }
}

for (const width of WIDTHS) {
  console.log(`\n== width ${width}px ==`);
  const { context, page, errors } = await openPage(width);
  for (const route of ROUTES) {
    errors.length = 0;
    const res = await page.goto(BASE + route);
    if (!res || res.status() !== 200)
      fail(`${width}px ${route}: HTTP ${res?.status()} (deep link not served)`);
    await settle(page);
    const h1 = await page.locator('h1').count();
    if (h1 !== 1) fail(`${width}px ${route}: expected one h1, found ${h1}`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    if (overflow > 1) fail(`${width}px ${route}: page scrolls horizontally by ${overflow}px`);
    const bottomNav = await page.getByRole('navigation', { name: 'Primary' }).isVisible();
    const sidebar = await page.getByRole('navigation', { name: 'Main' }).isVisible();
    if (width < 1024 && (!bottomNav || sidebar))
      fail(`${width}px ${route}: expected bottom tabs only`);
    if (width >= 1024 && (bottomNav || !sidebar))
      fail(`${width}px ${route}: expected sidebar only`);
    for (const e of errors) fail(`${width}px ${route}: ${e}`);
    if (width === 320 || width === 1440) {
      const name = `${width}${route.replace(/\//g, '_') || '_home'}.png`;
      await page.screenshot({ path: `e2e-artifacts/${name}`, fullPage: false });
    }
  }
  await context.close();
}

console.log('\n== keyboard ==');
{
  const { context, page } = await openPage(1440);
  await page.goto(BASE + '/');
  await settle(page);
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.textContent?.trim());
  if (focused !== 'Skip to content') fail(`first Tab focuses "${focused}", expected the skip link`);
  await page.keyboard.press('/');
  if (!(await page.getByRole('dialog', { name: 'Search' }).isVisible()))
    fail('"/" does not open search');
  await page.keyboard.type('vacuum');
  await page.waitForTimeout(200);
  if ((await page.getByRole('dialog', { name: 'Search' }).getByRole('link').count()) === 0)
    fail('search for "vacuum" returns nothing');
  await page.keyboard.press('Escape');
  if (await page.getByRole('dialog').count()) fail('Escape does not close search');
  await context.close();
}

console.log('\n== axe (with colour contrast) ==');
for (const theme of ['dark', 'light']) {
  for (const width of [375, 1440]) {
    const { context, page } = await openPage(width);
    for (const route of AXE_ROUTES) {
      await page.goto(BASE + route);
      await settle(page);
      if (
        theme === 'light' &&
        (await page.getByRole('button', { name: 'Switch to light theme' }).count())
      ) {
        await page.getByRole('button', { name: 'Switch to light theme' }).click();
      }
      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(async () => {
        const r = await window.axe.run(document, { resultTypes: ['violations'] });
        return r.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map(
            (v) =>
              `${v.id} (${v.impact}): ${v.nodes
                .slice(0, 3)
                .map((n) => n.target.join(' '))
                .join(' | ')}`,
          );
      });
      for (const v of result) fail(`axe ${theme} ${width}px ${route}: ${v}`);
    }
    await context.close();
  }
}

console.log('\n== reduced motion ==');
{
  const context = await browser.newContext({
    viewport: { width: 1024, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.goto(BASE + '/tracks/databases/mvcc-vacuum-bloat');
  await settle(page);
  if ((await page.getByRole('button', { name: 'Play', exact: true }).count()) > 0)
    fail('Play button shown although reduced motion is requested');
  if ((await page.getByRole('button', { name: 'Step' }).count()) === 0)
    fail('Step button missing in reduced motion');
  await context.close();
}

await browser.close();
console.log(
  `\n${failures.length ? `${failures.length} problem(s) found` : 'All end-to-end checks passed'}`,
);
process.exit(failures.length ? 1 : 0);
