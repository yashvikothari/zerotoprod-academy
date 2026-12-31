// Fails if the JavaScript loaded on first visit exceeds the gzipped budget (R1.7).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_BYTES = 200 * 1024;
const dist = 'dist';
const htmlPath = join(dist, 'index.html');
if (!existsSync(htmlPath)) {
  console.error('dist/index.html not found. Run `npm run build` first.');
  process.exit(1);
}
const html = readFileSync(htmlPath, 'utf8');
const scripts = [...html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)].map((m) => m[1]);
const preloads = [...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)].map(
  (m) => m[1],
);
const files = [...new Set([...scripts, ...preloads])].filter((f) => f.startsWith('/assets/'));
if (files.length === 0) {
  console.error('No entry scripts found in dist/index.html.');
  process.exit(1);
}
let total = 0;
for (const file of files) {
  const size = gzipSync(readFileSync(join(dist, file))).length;
  total += size;
  console.log(`${(size / 1024).toFixed(1).padStart(7)} KB gz  ${file}`);
}
console.log(
  `${(total / 1024).toFixed(1).padStart(7)} KB gz  total initial JS (budget ${BUDGET_BYTES / 1024} KB)`,
);
if (total > BUDGET_BYTES) {
  console.error('Initial JS budget exceeded.');
  process.exit(1);
}
