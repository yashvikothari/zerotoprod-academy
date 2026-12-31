import type { Lesson } from '../../../schema';
import { shiftLeftGatesSummary } from '../summaries';

export const shiftLeftGates: Lesson = {
  ...shiftLeftGatesSummary,

  mentalModel: {
    headline: 'Each scanner sees a different thing at a different moment. Put each one where it is cheapest to catch its kind of bug, then make sure nobody can walk around the pipeline.',
    body: [
      {
        type: 'p',
        text: '"Shift left" means catching problems earlier, where they cost minutes instead of incidents. Three families of scanners do the work. [[sast-dast-sca|SAST]] (for example Semgrep rules) reads your source code for patterns like SQL built from strings. SCA (for example Trivy on the lockfile) checks the libraries you depend on against known CVEs. DAST (for example an OWASP ZAP baseline scan) attacks the running app on staging, so it finds what only shows up at runtime, such as a reflected XSS.',
      },
      {
        type: 'p',
        text: '[[secret-scanning|Secret scanning]] runs on every push, because a key in Git history is leaked the moment it is pushed. Image scanning runs after the build, because the base image brings its own CVEs.',
      },
      {
        type: 'p',
        text: 'Scanners only help if every change goes through them. [[branch-protection|Branch protection]] requires review and green checks before anything lands on main. Without it, one direct push skips every gate.',
      },
      {
        type: 'p',
        text: 'Finally, assume the pipeline itself will be attacked. A long-lived cluster-admin credential in CI settings has a huge [[ci-token-blast-radius|blast radius]]: anyone who reads it from a log owns the cluster. [[oidc-federation|OIDC federation]] swaps it for a 15-minute credential scoped to one namespace. Pin third-party actions to a full commit SHA so a moved tag cannot inject code.',
      },
      {
        type: 'table',
        headers: ['Gate', 'Catches', 'When'],
        rows: [
          ['Secret scan', 'Keys and passwords in commits', 'Every push, seconds'],
          ['SAST (Semgrep)', 'Injection, unsafe APIs in your code', 'Every PR, ~2 min'],
          ['SCA (Trivy fs)', 'Known CVEs in dependencies', 'Every PR, ~1 min'],
          ['Image scan (Trivy image)', 'CVEs in the base image and OS packages', 'After build'],
          ['DAST (ZAP baseline)', 'Runtime issues such as XSS, missing headers', 'Against staging'],
        ],
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Security gates along the ShopStack pipeline',
    description:
      'A push triggers secret scanning, then SAST and SCA run on the pull request. Branch protection requires review and green checks before merge. The image is built, scanned and signed, deployed to staging for a DAST scan, then promoted with a short-lived OIDC credential.',
    nodes: [
      { id: 'push', label: 'git push', row: 0, col: 0, kind: 'actor' },
      { id: 'pr', label: 'PR checks', sublabel: 'secrets, SAST, SCA', row: 0, col: 1, kind: 'process' },
      { id: 'merge', label: 'Protected main', sublabel: 'review + green', row: 0, col: 2, kind: 'decision' },
      { id: 'image', label: 'Build image', sublabel: 'scan + sign', row: 1, col: 2, kind: 'process' },
      { id: 'staging', label: 'Staging', sublabel: 'DAST', row: 1, col: 1, kind: 'service' },
      { id: 'prod', label: 'Production', sublabel: 'OIDC, 15 min', row: 1, col: 0, kind: 'service' },
    ],
    edges: [
      { from: 'push', to: 'pr', step: 1 },
      { from: 'pr', to: 'merge', step: 2 },
      { from: 'merge', to: 'image', step: 3 },
      { from: 'image', to: 'staging', step: 4 },
      { from: 'staging', to: 'prod', step: 5 },
    ],
    steps: [
      { step: 1, text: 'Secret scanning runs within seconds of the push.' },
      { step: 2, text: 'SAST and SCA must pass before the PR can merge.' },
      { step: 3, text: 'Branch protection is what makes the checks mandatory.' },
      { step: 4, text: 'The built image is scanned, signed, and deployed to staging for DAST.' },
      { step: 5, text: 'Production deploys use a short-lived, namespace-scoped credential.' },
    ],
  },

  widget: {
    widgetId: 'security-gatekeeper',
    intro: [{ type: 'p', text: 'Every gate starts off. Switch gates on and watch which simulated attacks are blocked and how many minutes each gate adds to the pipeline.' }],
    tasks: [
      'Turn on only SAST. Which attacks does it stop, and which still get through?',
      'Find the smallest set of gates that blocks every attack.',
      'Why does turning off branch protection matter even when all scanners are on?',
    ],
  },

  trap: {
    title: 'The debug step that printed the cluster-admin credential',
    scenario: [{ type: 'p', text: 'A flaky deploy job gets a debugging step, `env | sort`, to "see what is set". The job uses a long-lived kubeconfig stored as a CI variable.' }],
    symptom: [{ type: 'p', text: 'Weeks later, a crypto-miner Deployment appears in a namespace nobody uses. The audit log shows it was created with the CI service account, from an IP the CI runners never use.' }],
    rootCause: [{ type: 'p', text: 'The masked variable was printed in a decoded form and the job log was readable by every contributor. The credential never expired and could do anything in the cluster, so its [[ci-token-blast-radius|blast radius]] was the whole cluster.' }],
    fix: [{ type: 'p', text: 'Revoke the credential and delete the rogue workloads. Move deploys to [[oidc-federation|OIDC]] with a role that can only update Deployments in `shop`, for 15 minutes. Purge the job log.' }],
    prevention: [{ type: 'list', items: ['No long-lived deploy credentials in CI settings.', 'Scope every CI credential to one namespace and the verbs it needs.', 'Block `env`, `printenv` and `set -x` in deploy jobs with a lint rule.', 'Alert on cluster API calls from CI identities outside runner IP ranges.'] }],
  },

  quickCheck: [
    {
      id: 'q1-which-scanner',
      type: 'single',
      prompt: [{ type: 'p', text: 'The order note on the confirmation page is echoed into HTML without encoding. Which gate is designed to find this in the running app?' }],
      options: [
        { id: 'a', text: 'SCA' },
        { id: 'b', text: 'DAST against staging' },
        { id: 'c', text: 'Secret scanning' },
      ],
      correct: 'b',
      hints: ['The bug shows up when a page is rendered.', 'Which scanner sends real requests to a running app?', 'Dynamic, not static.'],
      explanation: [{ type: 'p', text: 'DAST sends crafted input to the running app and checks the response, which is how reflected XSS shows up. SAST may also catch it in code; SCA only looks at dependencies.' }],
    },
    {
      id: 'q2-order',
      type: 'order',
      prompt: [{ type: 'p', text: 'Put these gates in the order a change meets them.' }],
      items: [
        { id: 'dast', text: 'DAST scan on staging' },
        { id: 'secret', text: 'Secret scan on push' },
        { id: 'review', text: 'Required review on the PR' },
        { id: 'image', text: 'Image scan after build' },
      ],
      correctOrder: ['secret', 'review', 'image', 'dast'],
      hints: ['What can run before anything is built?', 'The image exists only after merge and build.', 'DAST needs a running deployment.'],
      explanation: [{ type: 'p', text: 'Secret scanning runs on the push, review happens on the PR, the image is scanned after build, and DAST needs the app running on staging.' }],
    },
    {
      id: 'q3-blast-radius',
      type: 'multi',
      prompt: [{ type: 'p', text: 'Which changes shrink the blast radius of a stolen CI deploy credential? Select all that apply.' }],
      options: [
        { id: 'a', text: 'Use OIDC to get a 15-minute credential per job' },
        { id: 'b', text: 'Limit the role to updating Deployments in one namespace' },
        { id: 'c', text: 'Mask the variable in logs and keep it as cluster-admin' },
        { id: 'd', text: 'Pin third-party actions to a commit SHA' },
      ],
      correct: ['a', 'b'],
      hints: ['Blast radius is "what can the thief do, and for how long".', 'Masking hides it but does not limit what it can do.', 'Pinning reduces the chance of theft, not the damage after it.'],
      explanation: [{ type: 'p', text: 'Short lifetime and narrow scope shrink what a stolen credential can do. Masking and pinning make theft less likely, but a stolen cluster-admin credential is still cluster-wide.' }],
    },
    {
      id: 'q4-branch',
      type: 'single',
      prompt: [{ type: 'p', text: 'All scanners are on, but main is not protected. What is the risk?' }],
      options: [
        { id: 'a', text: 'None: the scanners run on every commit.' },
        { id: 'b', text: 'A direct push can land on main without review, and failed checks do not block it.' },
        { id: 'c', text: 'Scanners become slower.' },
      ],
      correct: 'b',
      hints: ['What makes a failing check actually block anything?', 'Scanners report; something has to enforce.', 'Think of who can push to main.'],
      explanation: [{ type: 'p', text: 'Without branch protection, checks are advice. Anyone with write access can push to main and the pipeline deploys it, red checks or not.' }],
    },
  ],

  glossaryTerms: ['sast-dast-sca', 'secret-scanning', 'branch-protection', 'ci-token-blast-radius', 'oidc-federation'],
};
