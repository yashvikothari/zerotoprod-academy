import type { Lesson } from '../../../schema';
import { dockerBuildsSummary } from '../summaries';

export const dockerBuilds: Lesson = {
  ...dockerBuildsSummary,

  mentalModel: {
    headline:
      'An image is a stack of layers, and Docker only rebuilds from the first layer that changed. Order your Dockerfile from "rarely changes" to "always changes".',
    body: [
      {
        type: 'p',
        text: 'A [[container-image|container image]] packages catalog-svc with everything it needs: an operating system userland, Node.js, dependencies and the built code. The same image runs on a laptop, in CI and in production, which ends "works on my machine".',
      },
      {
        type: 'p',
        text: 'Each Dockerfile instruction that changes files adds an [[image-layer|image layer]] on top of the [[base-image|base image]] from FROM. Docker keeps a [[build-cache|build cache]]: if an instruction and its inputs are unchanged, the old layer is reused. After the first miss, every later layer is rebuilt.',
      },
      {
        type: 'p',
        text: 'That makes order important. If `COPY . .` comes before `RUN npm ci`, editing one line of source invalidates the copy, and dependencies reinstall on every build: a minute or more each time. Copy `package.json` and `package-lock.json` first, install, then copy the source. Code changes now reuse the dependency layer.',
      },
      {
        type: 'p',
        text: 'Size and safety come from a [[multi-stage-build|multi-stage build]]. Stage one has compilers and dev dependencies and builds `dist/`. Stage two starts from a slim base, installs production dependencies only, and copies `dist/` across. A [[dockerignore|.dockerignore]] keeps node_modules, .git and .env out of the build. The final stage sets a [[non-root-container|non-root USER]].',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Layers remember everything',
        text: 'A secret set with ENV or ARG, or copied in and deleted later, stays readable in the image history. Use a [[build-secret|build secret]] mount for credentials needed during the build.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Multi-stage build for catalog-svc',
    description:
      'The build stage starts from node:20-alpine, copies package files, runs npm ci, copies src and runs npm run build. The runtime stage starts from node:20-alpine, installs production dependencies, copies only dist from the build stage and runs as user node.',
    nodes: [
      { id: 'b1', label: 'build: FROM', sublabel: 'node:20-alpine', row: 0, col: 0, kind: 'data' },
      {
        id: 'b2',
        label: 'deps layer',
        sublabel: 'COPY package*.json; npm ci',
        row: 0,
        col: 1,
        kind: 'process',
      },
      {
        id: 'b3',
        label: 'source + build',
        sublabel: 'COPY src; npm run build',
        row: 0,
        col: 2,
        kind: 'process',
      },
      {
        id: 'r1',
        label: 'runtime: FROM',
        sublabel: 'node:20-alpine',
        row: 1,
        col: 0,
        kind: 'data',
      },
      {
        id: 'r2',
        label: 'prod deps',
        sublabel: 'npm ci --omit=dev',
        row: 1,
        col: 1,
        kind: 'process',
      },
      {
        id: 'r3',
        label: 'final image',
        sublabel: 'dist/ + USER node',
        row: 1,
        col: 2,
        kind: 'service',
      },
    ],
    edges: [
      { from: 'b1', to: 'b2', step: 1 },
      { from: 'b2', to: 'b3', label: 'cache hit on code change', step: 2 },
      { from: 'r1', to: 'r2', step: 3 },
      { from: 'r2', to: 'r3', step: 3 },
      { from: 'b3', to: 'r3', label: 'COPY --from=build dist', step: 4 },
    ],
    steps: [
      { step: 1, text: 'The build stage installs all dependencies from the lockfile only.' },
      {
        step: 2,
        text: 'A code change only invalidates the COPY src and build layers; npm ci stays cached.',
      },
      { step: 3, text: 'The runtime stage installs production dependencies only.' },
      {
        step: 4,
        text: 'Only the built dist/ folder crosses over. Dev tools never reach production.',
      },
    ],
  },

  widget: {
    widgetId: 'dockerfile-optimizer',
    intro: [
      {
        type: 'p',
        text: 'This is the first Dockerfile someone wrote for catalog-svc. Edit it freely. The optimizer simulates a rebuild after the change you pick and lists what to fix.',
      },
    ],
    tasks: [
      'Read the findings for the first draft. Which one costs the most time on every build?',
      'Move the COPY of package files before npm install and copy src afterwards. Watch the rebuild time for a code change.',
      'Load the fixed version and compare image size, then switch the rebuild to "package.json change". What is cached now?',
      'Remove USER node from the fixed version. Which finding comes back?',
    ],
  },

  trap: {
    title: 'The npm token anyone could pull',
    scenario: [
      {
        type: 'p',
        text: 'To install private packages, the catalog-svc Dockerfile sets `ENV NPM_TOKEN=...` near the top. The image is pushed to the company registry, which several partner teams can pull from.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'A partner engineer inspecting the image sees the token in plain text. Builds are also slow: about 80 seconds for a one-line change, and the image is 1.5 GB.',
      },
      {
        type: 'code',
        lang: 'bash',
        code: 'docker history --no-trunc shopstack/catalog-svc:1.8.0 | grep NPM_TOKEN\n# ENV NPM_TOKEN=EXAMPLE-NOT-A-SECRET-001',
        caption: 'ENV values are part of the image metadata.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'ENV and ARG values are stored in the image, so the token shipped with every copy. Slowness and size came from the same file: copying all source before installing ([[build-cache|cache]] miss on every change), dev dependencies in the final image, and `node:latest` as a 1.1 GB [[base-image|base]].',
      },
    ],
    fix: [
      {
        type: 'p',
        text: 'Revoke the token first. Then pass it as a [[build-secret]], split the build into stages and pin a slim base.',
      },
      {
        type: 'code',
        lang: 'dockerfile',
        code: 'FROM node:20-alpine AS build\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN --mount=type=secret,id=npm_token npm ci\nCOPY src ./src\nRUN npm run build\n\nFROM node:20-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN --mount=type=secret,id=npm_token npm ci --omit=dev\nCOPY --from=build /app/dist ./dist\nUSER node\nCMD ["node", "dist/server.js"]',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Never put credentials in ENV, ARG or copied files. Use secret mounts at build time and injected secrets at run time.',
          'Scan images for secrets and vulnerabilities in CI (the next lesson).',
          'Pin base images by version, add a .dockerignore, and set a non-root USER.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-cache-order',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Why should COPY package.json package-lock.json ./ and RUN npm ci come before COPY src ./src?',
        },
      ],
      options: [
        { id: 'a', text: 'npm ci only works in an empty directory.' },
        {
          id: 'b',
          text: 'So a source change only invalidates layers after the dependency install, and npm ci stays cached.',
        },
        { id: 'c', text: 'It makes the image smaller.' },
      ],
      correct: 'b',
      hints: [
        'What happens to every layer after the first cache miss?',
        'Source files change far more often than dependency manifests.',
        'Put the slow, rarely changing step before the fast-changing files.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'After a miss, all later layers rebuild. With manifests first, a code change misses only at COPY src, so the expensive install is reused.',
        },
      ],
    },
    {
      id: 'q2-secret',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'A Dockerfile runs RUN rm /app/.env after copying it in. Is the secret gone from the image?',
        },
      ],
      options: [
        { id: 'a', text: 'Yes, rm removes it.' },
        {
          id: 'b',
          text: 'No, it is still in the earlier layer, and anyone with the image can extract it.',
        },
        { id: 'c', text: 'Only if the image is pushed.' },
      ],
      correct: 'b',
      hints: [
        'Layers are stacked and read-only.',
        'A later layer can hide a file but cannot change an earlier layer.',
        'The COPY layer still contains .env.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The rm only adds a "deleted" marker in a new layer. The COPY layer below still contains the file. Keep secrets out of the build context and use secret mounts.',
        },
      ],
    },
    {
      id: 'q3-multistage',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'What does a multi-stage build keep out of the final image? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'Dev dependencies used only to build' },
        { id: 'b', text: 'Compilers and build tools' },
        { id: 'c', text: 'The compiled dist/ folder' },
        { id: 'd', text: 'Source files not needed at run time' },
      ],
      correct: ['a', 'b', 'd'],
      hints: [
        'Only what you COPY --from the build stage reaches the final image.',
        'The final stage needs the built output, not the tools that made it.',
        'One option is exactly what you copy across.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The final stage copies only dist/ (and installs production dependencies). Dev dependencies, compilers and raw sources stay behind in the build stage.',
        },
      ],
    },
    {
      id: 'q4-root',
      type: 'single',
      prompt: [{ type: 'p', text: 'Why add USER node to the final stage?' }],
      options: [
        { id: 'a', text: 'Node.js refuses to run as root.' },
        {
          id: 'b',
          text: 'So the process does not run as root, limiting what an attacker can do if they get in.',
        },
        { id: 'c', text: 'It speeds up startup.' },
      ],
      correct: 'b',
      hints: [
        'Think least privilege, from the Linux lesson.',
        'Without USER, containers run as root by default.',
        'A compromised root process can do much more damage.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Containers run as root unless told otherwise. A non-root user limits the damage from a compromised process and is often required by cluster security policies.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'container-image',
    'base-image',
    'image-layer',
    'build-cache',
    'multi-stage-build',
    'dockerignore',
    'build-secret',
    'non-root-container',
  ],
};
