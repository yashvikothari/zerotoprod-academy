/**
 * Dockerfile optimizer for catalog-svc (a Node.js service). Parses a supported subset of the
 * Dockerfile syntax, simulates BuildKit-style layer caching after a code change, estimates the
 * final image size, and reports rule-based findings DF001 to DF008. Sizes and timings are illustrative.
 */

export type Instruction =
  | 'FROM'
  | 'WORKDIR'
  | 'COPY'
  | 'ADD'
  | 'RUN'
  | 'ENV'
  | 'ARG'
  | 'USER'
  | 'EXPOSE'
  | 'CMD'
  | 'ENTRYPOINT'
  | 'LABEL'
  | 'HEALTHCHECK';

const SUPPORTED = new Set<string>([
  'FROM',
  'WORKDIR',
  'COPY',
  'ADD',
  'RUN',
  'ENV',
  'ARG',
  'USER',
  'EXPOSE',
  'CMD',
  'ENTRYPOINT',
  'LABEL',
  'HEALTHCHECK',
]);

export interface ParsedLine {
  line: number;
  instruction: Instruction;
  args: string;
  stage: number;
}

export interface Stage {
  index: number;
  name: string | null;
  image: string;
  lines: ParsedLine[];
}

export interface ParseResult {
  stages: Stage[];
  warnings: string[];
}

export type ChangeScenario = 'none' | 'source' | 'deps';

export interface LayerInfo {
  line: number;
  stage: number;
  text: string;
  cache: 'HIT' | 'MISS' | 'META';
  seconds: number;
  sizeMb: number;
}

export interface Finding {
  id: 'DF001' | 'DF002' | 'DF003' | 'DF004' | 'DF005' | 'DF006' | 'DF007' | 'DF008';
  line?: number;
  title: string;
  detail: string;
  severity: 'high' | 'medium' | 'low';
}

export interface DockerfileResult {
  parse: ParseResult;
  layers: LayerInfo[];
  rebuildSeconds: number;
  coldBuildSeconds: number;
  imageSizeMb: number;
  findings: Finding[];
  finalStage: number;
}

/** Illustrative compressed sizes of common base images, in MB. */
export const BASE_IMAGE_MB: Record<string, number> = {
  'node:20': 1100,
  'node:20-slim': 240,
  'node:20-alpine': 135,
  'node:latest': 1100,
  node: 1100,
  'alpine:3.20': 8,
  'nginx:1.27-alpine': 50,
  'python:3.12-slim': 130,
  scratch: 0,
};

export function parseDockerfile(text: string): ParseResult {
  const warnings: string[] = [];
  const stages: Stage[] = [];
  const physical = text.replace(/\r\n/g, '\n').split('\n');
  let buffer = '';
  let startLine = 0;
  physical.forEach((raw, i) => {
    const trimmed = raw.trim();
    if (!buffer && (trimmed === '' || trimmed.startsWith('#'))) return;
    if (!buffer) startLine = i + 1;
    if (trimmed.endsWith('\\')) {
      buffer += `${trimmed.slice(0, -1).trim()} `;
      return;
    }
    const full = (buffer + trimmed).trim();
    buffer = '';
    const m = /^(\S+)\s*(.*)$/.exec(full);
    if (!m) return;
    const word = (m[1] ?? '').toUpperCase();
    const args = m[2] ?? '';
    if (!SUPPORTED.has(word)) {
      warnings.push(
        `Line ${startLine}: ${word} is not supported by this optimizer and was skipped.`,
      );
      return;
    }
    if (word === 'FROM') {
      const fm = /^(?:--platform=\S+\s+)?(\S+)(?:\s+AS\s+(\S+))?/i.exec(args);
      stages.push({
        index: stages.length,
        name: fm?.[2] ?? null,
        image: fm?.[1] ?? 'scratch',
        lines: [],
      });
    }
    if (stages.length === 0) {
      if (word !== 'ARG')
        warnings.push(`Line ${startLine}: ${word} before the first FROM was ignored.`);
      return;
    }
    const stage = stages[stages.length - 1] as Stage;
    stage.lines.push({
      line: startLine,
      instruction: word as Instruction,
      args,
      stage: stage.index,
    });
  });
  if (buffer) warnings.push('The file ends with a line continuation (\\).');
  if (stages.length === 0) warnings.push('No FROM instruction found.');
  return { stages, warnings };
}

const installRe = /\b(npm (ci|install|i)\b|yarn( install)?\b|pnpm install|pip install)/;
const buildRe = /\bnpm run build\b|\byarn build\b|\bpnpm build\b|\btsc\b/;

function copySources(args: string): { from: string | null; srcs: string[] } {
  const parts = args.split(/\s+/).filter(Boolean);
  let from: string | null = null;
  const rest: string[] = [];
  for (const p of parts) {
    const fm = /^--from=(.+)$/.exec(p);
    if (fm) from = fm[1] ?? null;
    else if (!p.startsWith('--')) rest.push(p);
  }
  if (rest[0]?.startsWith('[')) {
    try {
      const arr = JSON.parse(rest.join(' ')) as string[];
      return { from, srcs: arr.slice(0, -1) };
    } catch {
      return { from, srcs: [] };
    }
  }
  return { from, srcs: rest.slice(0, -1) };
}

type FileGroup = 'manifest' | 'source' | 'other';

function groupsCopied(srcs: string[]): Set<FileGroup> {
  const g = new Set<FileGroup>();
  for (const s of srcs) {
    if (s === '.' || s === './' || s === '*') {
      g.add('manifest');
      g.add('source');
      g.add('other');
    } else if (
      /package(-lock)?\.json|package\*\.json|yarn\.lock|pnpm-lock|requirements\.txt/.test(s)
    )
      g.add('manifest');
    else if (/^\.?\/?(src|lib|app)\b/.test(s)) g.add('source');
    else g.add('other');
  }
  return g;
}

function baseSize(image: string): number {
  return BASE_IMAGE_MB[image] ?? BASE_IMAGE_MB[image.split('@')[0] ?? ''] ?? 200;
}

function estimateRun(cmd: string): { seconds: number; sizeMb: number } {
  let seconds = 2;
  let size = 1;
  if (/apt-get (update|install)|apk add/.test(cmd)) {
    seconds += 25;
    size += /--no-cache|rm -rf \/var\/lib\/apt\/lists/.test(cmd) ? 60 : 100;
  }
  if (installRe.test(cmd)) {
    const prodOnly = /--omit=dev|--production|--only=prod/.test(cmd);
    seconds += prodOnly ? 30 : 45;
    size += prodOnly ? 60 : 180;
  }
  if (buildRe.test(cmd)) {
    seconds += 30;
    size += 15;
  }
  return { seconds, sizeMb: size };
}

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
}

function buildKeys(
  parse: ParseResult,
  fileVersion: Record<FileGroup, number>,
  dockerignore: boolean,
) {
  const stageKeys: string[] = [];
  const out: { key: string; seconds: number; sizeMb: number; meta: boolean }[] = [];
  for (const st of parse.stages) {
    let key = hash(`FROM ${st.image}`);
    for (const l of st.lines) {
      if (l.instruction === 'FROM') {
        out.push({ key, seconds: 0, sizeMb: baseSize(st.image), meta: false });
        continue;
      }
      let input = `${l.instruction} ${l.args}`;
      let seconds = 0;
      let sizeMb = 0;
      let meta = [
        'ENV',
        'ARG',
        'USER',
        'EXPOSE',
        'CMD',
        'ENTRYPOINT',
        'LABEL',
        'HEALTHCHECK',
        'WORKDIR',
      ].includes(l.instruction);
      if (l.instruction === 'COPY' || l.instruction === 'ADD') {
        const { from, srcs } = copySources(l.args);
        if (from) {
          const idx = parse.stages.findIndex((x) => x.name === from || String(x.index) === from);
          input += ` @${stageKeys[idx] ?? from}`;
          sizeMb = 15;
        } else {
          const groups = groupsCopied(srcs);
          input += [...groups].map((g) => `${g}:${fileVersion[g]}`).join(',');
          // Without .dockerignore, COPY . . also sends local node_modules and .git into the image.
          sizeMb =
            (groups.has('source') ? 5 : 0) +
            (groups.has('manifest') ? 1 : 0) +
            (groups.has('other') ? (dockerignore ? 25 : 255) : 0);
        }
        seconds = 1;
        meta = false;
      } else if (l.instruction === 'RUN') {
        const e = estimateRun(l.args);
        seconds = e.seconds;
        sizeMb = e.sizeMb;
      }
      key = hash(`${key}|${input}`);
      out.push({ key, seconds, sizeMb, meta });
    }
    stageKeys[st.index] = key;
  }
  return out;
}

export function analyzeDockerfile(
  text: string,
  scenario: ChangeScenario,
  dockerignore: boolean,
): DockerfileResult {
  const parse = parseDockerfile(text);
  const lines = parse.stages.flatMap((s) => s.lines);
  const before = buildKeys(parse, { manifest: 1, source: 1, other: 1 }, dockerignore);
  const after = buildKeys(
    parse,
    {
      manifest: scenario === 'deps' ? 2 : 1,
      source: scenario === 'source' ? 2 : 1,
      other: scenario === 'source' ? 2 : 1,
    },
    dockerignore,
  );
  const finalStage = parse.stages.length - 1;
  const layers: LayerInfo[] = lines.map((l, i) => {
    const a = after[i] as (typeof after)[number];
    const hit = a.key === before[i]?.key;
    return {
      line: l.line,
      stage: l.stage,
      text: `${l.instruction} ${l.args}`.trim(),
      cache: a.meta ? 'META' : hit ? 'HIT' : 'MISS',
      seconds: hit ? 0 : a.seconds,
      sizeMb: a.sizeMb,
    };
  });
  // Stages the final image does not depend on are skipped by BuildKit.
  const needed = neededStages(parse);
  const rebuildSeconds = layers
    .filter((l) => needed.has(l.stage))
    .reduce((sum, l) => sum + l.seconds, 0);
  const coldBuildSeconds = after
    .filter((_, i) => needed.has(lines[i]?.stage ?? -1))
    .reduce((sum, l) => sum + l.seconds, 0);
  const imageSizeMb = layers
    .filter((l) => l.stage === finalStage)
    .reduce((sum, l) => sum + l.sizeMb, 0);
  return {
    parse,
    layers,
    rebuildSeconds,
    coldBuildSeconds,
    imageSizeMb,
    findings: lint(parse, dockerignore),
    finalStage,
  };
}

function neededStages(parse: ParseResult): Set<number> {
  const need = new Set<number>();
  const visit = (i: number) => {
    if (need.has(i) || !parse.stages[i]) return;
    need.add(i);
    for (const l of parse.stages[i]?.lines ?? []) {
      if (l.instruction !== 'COPY') continue;
      const { from } = copySources(l.args);
      if (!from) continue;
      const idx = parse.stages.findIndex((x) => x.name === from || String(x.index) === from);
      if (idx >= 0) visit(idx);
    }
  };
  visit(parse.stages.length - 1);
  return need;
}

const SECRET_NAME = /(SECRET|PASSWORD|PASSWD|TOKEN|API_?KEY|PRIVATE_?KEY|CREDENTIAL)/i;

function lint(parse: ParseResult, dockerignore: boolean): Finding[] {
  const f: Finding[] = [];
  const final = parse.stages[parse.stages.length - 1];
  for (const st of parse.stages) {
    const tag = st.image.includes('@')
      ? 'digest'
      : st.image.includes(':')
        ? st.image.split(':').pop()
        : null;
    const fromLine = st.lines[0]?.line;
    if (
      st.image !== 'scratch' &&
      !parse.stages.some((x) => x.name === st.image) &&
      (!tag || tag === 'latest')
    ) {
      f.push({
        id: 'DF004',
        line: fromLine,
        severity: 'medium',
        title: 'Base image is not pinned',
        detail: `FROM ${st.image} can point at a different image tomorrow. Pin a version such as node:20-alpine, or a digest.`,
      });
    }
    let copiedAll: ParsedLine | null = null;
    for (const l of st.lines) {
      if ((l.instruction === 'COPY' || l.instruction === 'ADD') && !copySources(l.args).from) {
        const g = groupsCopied(copySources(l.args).srcs);
        if (g.has('source') && !copiedAll) copiedAll = l;
        if (l.instruction === 'ADD' && !/https?:|\.tar/.test(l.args)) {
          f.push({
            id: 'DF007',
            line: l.line,
            severity: 'low',
            title: 'ADD used for local files',
            detail:
              'ADD also extracts archives and fetches URLs. Use COPY for plain files so the behaviour is obvious.',
          });
        }
        if (!dockerignore && g.has('other')) {
          f.push({
            id: 'DF008',
            line: l.line,
            severity: 'medium',
            title: 'No .dockerignore',
            detail:
              'COPY . . sends everything in the folder, including node_modules, .git and local .env files. Add a .dockerignore.',
          });
        }
      }
      if (l.instruction === 'RUN' && installRe.test(l.args) && copiedAll) {
        f.push({
          id: 'DF001',
          line: copiedAll.line,
          severity: 'high',
          title: 'Source copied before dependencies are installed',
          detail: `Line ${copiedAll.line} copies source code before line ${l.line} installs dependencies, so every code change reinstalls all packages. Copy package.json and package-lock.json first, install, then copy the source.`,
        });
        copiedAll = null;
      }
      if (l.instruction === 'ENV' || l.instruction === 'ARG') {
        const name = l.args.split(/[=\s]/)[0] ?? '';
        if (SECRET_NAME.test(name)) {
          f.push({
            id: 'DF005',
            line: l.line,
            severity: 'high',
            title: `Secret in ${l.instruction}`,
            detail: `${name} is stored in the image metadata and layer history, where anyone who can pull the image can read it. Use a build secret (RUN --mount=type=secret) or inject it at runtime.`,
          });
        }
      }
      if (
        l.instruction === 'RUN' &&
        /apt-get install/.test(l.args) &&
        !/rm -rf \/var\/lib\/apt\/lists/.test(l.args)
      ) {
        f.push({
          id: 'DF006',
          line: l.line,
          severity: 'low',
          title: 'Package cache left in the layer',
          detail:
            'Clean up in the same RUN: && rm -rf /var/lib/apt/lists/*. A later RUN cannot shrink an earlier layer.',
        });
      }
      if (l.instruction === 'RUN' && /apk add/.test(l.args) && !/--no-cache/.test(l.args)) {
        f.push({
          id: 'DF006',
          line: l.line,
          severity: 'low',
          title: 'Package cache left in the layer',
          detail: 'Use apk add --no-cache so the package index is not stored in the image.',
        });
      }
    }
  }
  if (final) {
    const user = [...final.lines].reverse().find((l) => l.instruction === 'USER');
    if (!user || /^(root|0)(:|$)/.test(user.args.trim())) {
      f.push({
        id: 'DF003',
        line: user?.line,
        severity: 'high',
        title: 'Container runs as root',
        detail:
          'Add USER node (or another non-root user) in the final stage. A compromised process then cannot write to the image or easily escalate.',
      });
    }
    if (
      parse.stages.length === 1 &&
      final.lines.some(
        (l) =>
          l.instruction === 'RUN' &&
          (buildRe.test(l.args) ||
            (installRe.test(l.args) && !/--omit=dev|--production/.test(l.args))),
      )
    ) {
      f.push({
        id: 'DF002',
        severity: 'medium',
        title: 'No multi-stage build',
        detail:
          'Build tools and dev dependencies end up in the production image. Build in one stage, then copy only dist/ and production dependencies into a slim final stage.',
      });
    }
  }
  const order: Finding['id'][] = [
    'DF001',
    'DF002',
    'DF003',
    'DF004',
    'DF005',
    'DF006',
    'DF007',
    'DF008',
  ];
  return f.sort(
    (a, b) => order.indexOf(a.id) - order.indexOf(b.id) || (a.line ?? 0) - (b.line ?? 0),
  );
}

export const NAIVE_DOCKERFILE = `FROM node:latest
WORKDIR /app
ENV NPM_TOKEN=EXAMPLE-NOT-A-SECRET-001
COPY . .
RUN npm install
RUN npm run build
EXPOSE 8080
CMD ["node", "dist/server.js"]
`;

export const OPTIMIZED_DOCKERFILE = `# Stage 1: build with dev dependencies
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npm_token npm ci
COPY src ./src
RUN npm run build

# Stage 2: slim runtime image
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npm_token npm ci --omit=dev
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "dist/server.js"]
`;
