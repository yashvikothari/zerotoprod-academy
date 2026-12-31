// Serves dist/ the way Vercel would: same rewrite rule and the same headers from vercel.json.
// Used by the end-to-end check so CSP problems show up before deployment.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
const port = Number(process.env.PORT ?? 4173);
const root = 'dist';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
};

function toRegex(source) {
  // Vercel sources are path-to-regexp style; ours only use plain regex groups.
  return new RegExp(`^${source}$`);
}

const rewrites = (config.rewrites ?? []).map((r) => ({
  re: toRegex(r.source),
  dest: r.destination,
}));
const headerRules = (config.headers ?? []).map((h) => ({
  re: toRegex(h.source.replace('(.*)', '(.*)')),
  headers: h.headers,
}));

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let path = decodeURIComponent(url.pathname);
  for (const h of headerRules)
    if (h.re.test(path)) for (const { key, value } of h.headers) res.setHeader(key, value);
  const filePath = normalize(join(root, path));
  const isFile = filePath.startsWith(root) && existsSync(filePath) && statSync(filePath).isFile();
  if (!isFile) {
    const rule = rewrites.find((r) => r.re.test(path));
    if (!rule) {
      res.statusCode = 404;
      res.end('not found');
      return;
    }
    path = rule.dest;
  }
  const target = normalize(join(root, path));
  if (!existsSync(target)) {
    res.statusCode = 404;
    res.end('not found');
    return;
  }
  res.setHeader('Content-Type', types[extname(target)] ?? 'application/octet-stream');
  res.end(readFileSync(target));
}).listen(port, () => console.log(`serving dist/ on http://localhost:${port}`));
