import type { Lesson } from '../../../schema';
import { containerSupplyChainSummary } from '../summaries';

export const containerSupplyChain: Lesson = {
  ...containerSupplyChainSummary,

  mentalModel: {
    headline: 'Treat every image as untrusted until you can say exactly what is in it, who built it, and what it is allowed to do on the node.',
    body: [
      {
        type: 'p',
        text: 'A tag such as `catalog-svc:latest` or even `node:20` is a pointer that can move. A [[image-digest|digest]] (`sha256:...`) is the hash of the image content, so it can never change. Pin base images and deployed images by digest, and let a bot open PRs to bump them.',
      },
      {
        type: 'p',
        text: 'An [[sbom|SBOM]] lists every package inside the image. When the next OpenSSL CVE lands, you search SBOMs instead of guessing which services are affected. [[image-signing|Signing]] with cosign records that your CI built the image; an admission policy then refuses unsigned images, so a laptop push cannot reach production.',
      },
      {
        type: 'p',
        text: 'At runtime, [[container-hardening|hardening]] removes powers the app never needs. Run as a non-root user, make the root filesystem read-only, forbid privilege escalation, and drop all [[linux-capabilities|Linux capabilities]]. Never use `privileged: true` or `hostNetwork: true` for an app container: both give it the node.',
      },
      {
        type: 'code',
        lang: 'yaml',
        caption: 'Hardened Helm values for catalog-svc',
        code: 'image:\n  repository: registry.shopstack.example/catalog-svc\n  digest: sha256:4f9c0d2e7a1b...\nsecurityContext:\n  runAsNonRoot: true\n  runAsUser: 10001\n  readOnlyRootFilesystem: true\n  allowPrivilegeEscalation: false\n  capabilities:\n    drop: [ALL]\nresources:\n  limits:\n    memory: 512Mi',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'From source to a trusted running container',
    description:
      'CI builds the image, generates an SBOM, scans it and signs it. The registry stores the image by digest. At deploy time an admission policy verifies the signature, and the pod runs with a hardened security context.',
    nodes: [
      { id: 'ci', label: 'CI build', row: 0, col: 0, kind: 'process' },
      { id: 'sbom', label: 'SBOM + scan', row: 0, col: 1, kind: 'process' },
      { id: 'sign', label: 'cosign sign', row: 0, col: 2, kind: 'process' },
      { id: 'reg', label: 'Registry', sublabel: 'by digest', row: 1, col: 2, kind: 'data' },
      { id: 'admit', label: 'Admission policy', sublabel: 'verify signature', row: 1, col: 1, kind: 'decision' },
      { id: 'pod', label: 'Pod', sublabel: 'non-root, read-only', row: 1, col: 0, kind: 'service' },
    ],
    edges: [
      { from: 'ci', to: 'sbom', step: 1 },
      { from: 'sbom', to: 'sign', step: 1 },
      { from: 'sign', to: 'reg', step: 2 },
      { from: 'reg', to: 'admit', step: 3 },
      { from: 'admit', to: 'pod', label: 'signed only', step: 4 },
    ],
    steps: [
      { step: 1, text: 'CI produces an SBOM and fails on critical CVEs.' },
      { step: 2, text: 'The signed image is pushed and referenced by digest.' },
      { step: 3, text: 'At deploy time, the cluster checks the signature.' },
      { step: 4, text: 'Only signed images run, with a hardened security context.' },
    ],
  },

  widget: {
    widgetId: 'config-fixer',
    intro: [{ type: 'p', text: 'This values file runs as root, is privileged, uses `latest`, and holds a plaintext database password. Edit it until every check passes.' }],
    tasks: [
      'Fix the three high-severity findings first. Which ones are they?',
      'Pin the image by digest instead of a tag.',
      'Replace the plaintext password with a reference to a Secret.',
    ],
  },

  trap: {
    title: 'The base image that changed overnight',
    scenario: [{ type: 'p', text: 'The catalog-svc Dockerfile starts with `FROM node:latest`. Nothing in the repo changes, but the nightly rebuild picks up a new upstream image.' }],
    symptom: [{ type: 'p', text: 'The next deploy fails health checks: a native module no longer loads. Two days later, the image scan flags a critical OpenSSL CVE in the same image.' }],
    rootCause: [{ type: 'p', text: '`latest` is a moving pointer. The build was not reproducible, so the team shipped a different base image with a new major version and a vulnerable library, without any change in Git.' }],
    fix: [{ type: 'p', text: 'Pin the base image by [[image-digest|digest]], rebuild from the last known good digest, and let a dependency bot propose digest bumps as reviewed PRs with a scan attached.' }],
    prevention: [{ type: 'list', items: ['Pin every FROM and every deployed image by digest.', 'Keep an SBOM per image so you can answer "are we affected?" in minutes.', 'Fail the build on critical CVEs with a fix available.'] }],
  },

  quickCheck: [
    {
      id: 'q1-digest',
      type: 'single',
      prompt: [{ type: 'p', text: 'Why is `image@sha256:...` safer than `image:2.3.2`?' }],
      options: [
        { id: 'a', text: 'Digests download faster.' },
        { id: 'b', text: 'A digest identifies exact content and cannot be moved to a different image; a tag can.' },
        { id: 'c', text: 'Tags are not supported by Kubernetes.' },
      ],
      correct: 'b',
      hints: ['What is a tag, technically?', 'Can someone push a new image under the same tag?', 'A hash of the content cannot point elsewhere.'],
      explanation: [{ type: 'p', text: 'Tags are mutable pointers. A digest is the hash of the image content, so the same digest always means the same bytes.' }],
    },
    {
      id: 'q2-hardening',
      type: 'multi',
      prompt: [{ type: 'p', text: 'Which settings belong in a hardened app container? Select all that apply.' }],
      options: [
        { id: 'a', text: 'runAsNonRoot: true' },
        { id: 'b', text: 'readOnlyRootFilesystem: true' },
        { id: 'c', text: 'privileged: true, to avoid permission errors' },
        { id: 'd', text: 'capabilities drop ALL' },
      ],
      correct: ['a', 'b', 'd'],
      hints: ['Hardening removes powers.', 'One option adds almost every power on the node.', 'Privileged mode is the opposite of hardening.'],
      explanation: [{ type: 'p', text: 'Non-root, read-only root filesystem and dropped capabilities remove powers. Privileged mode gives the container near-full access to the node.' }],
    },
    {
      id: 'q3-sbom',
      type: 'single',
      prompt: [{ type: 'p', text: 'A critical CVE is announced in a compression library. What does an SBOM let you do?' }],
      options: [
        { id: 'a', text: 'Patch the library automatically.' },
        { id: 'b', text: 'List exactly which images contain the affected version.' },
        { id: 'c', text: 'Prove that the image was built by CI.' },
      ],
      correct: 'b',
      hints: ['SBOM stands for software bill of materials.', 'It is an inventory, not a fixer.', 'Proof of origin is the signature’s job.'],
      explanation: [{ type: 'p', text: 'An SBOM is an inventory of packages. Searching SBOMs tells you which images ship the vulnerable version; signing proves origin.' }],
    },
    {
      id: 'q4-signing',
      type: 'single',
      prompt: [{ type: 'p', text: 'Someone builds catalog-svc on a laptop and pushes it over the release tag. What stops it from running?' }],
      options: [
        { id: 'a', text: 'An admission policy that only admits images signed by CI' },
        { id: 'b', text: 'An image scan in CI' },
        { id: 'c', text: 'A read-only root filesystem' },
      ],
      correct: 'a',
      hints: ['The laptop image never went through CI.', 'So any CI-only check is skipped.', 'The check has to happen at deploy time.'],
      explanation: [{ type: 'p', text: 'Only a deploy-time check catches an image that bypassed CI. Signature verification at admission rejects images CI did not sign.' }],
    },
  ],

  glossaryTerms: ['image-digest', 'sbom', 'image-signing', 'container-hardening', 'linux-capabilities'],
};
