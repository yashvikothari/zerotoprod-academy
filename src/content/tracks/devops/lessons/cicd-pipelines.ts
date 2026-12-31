import type { Lesson } from '../../../schema';
import { cicdPipelinesSummary } from '../summaries';

export const cicdPipelines: Lesson = {
  ...cicdPipelinesSummary,

  mentalModel: {
    headline:
      'A pipeline is a graph of checks that every commit must pass on its way to production, with no way to skip the important ones.',
    body: [
      {
        type: 'p',
        text: '[[ci|Continuous integration]] means every push is built and tested automatically, so a broken change is caught minutes after it is written. [[cd|Continuous delivery]] continues from there: every change that passes becomes a releasable [[build-artifact|artifact]], typically an image tagged with the commit id, and moves through staging to production.',
      },
      {
        type: 'p',
        text: 'Stages depend on each other: you cannot scan an image before it is built, or deploy before it is pushed. Drawn out, the stages and their "runs after" arrows form a [[pipeline-dag|directed acyclic graph]]. Stages with no path between them, such as lint and unit tests, can run in parallel.',
      },
      {
        type: 'p',
        text: 'The total time is set by the [[critical-path|critical path]], the longest chain of dependent stages. Making lint faster does nothing if image build and integration tests are the long chain.',
      },
      {
        type: 'p',
        text: 'Speed must not come at the cost of safety. [[deployment-gate|Gates]] make the order non-negotiable: a deploy needs tests upstream, a push needs a passed vulnerability scan, and production needs staging plus a smoke test or an approval.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Build once, deploy many',
        text: 'Build the image once and promote that exact artifact. Rebuilding for production means production runs something your tests never saw.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'A safe, parallel pipeline for catalog-svc',
    description:
      'A commit triggers lint, unit tests, integration tests and an image build in parallel. The image is scanned, then pushed once all checks pass. It deploys to staging, a smoke test runs, a person approves, and the same image deploys to production.',
    nodes: [
      { id: 'commit', label: 'git push', sublabel: 'commit a1b2c3', row: 0, col: 0, kind: 'actor' },
      {
        id: 'checks',
        label: 'lint + tests',
        sublabel: 'in parallel',
        row: 1,
        col: 1,
        kind: 'process',
      },
      {
        id: 'build',
        label: 'build image',
        sublabel: 'tag a1b2c3',
        row: 0,
        col: 1,
        kind: 'process',
      },
      {
        id: 'scan',
        label: 'image scan',
        sublabel: 'no critical CVEs',
        row: 0,
        col: 2,
        kind: 'decision',
      },
      { id: 'push', label: 'push', sublabel: 'registry', row: 1, col: 2, kind: 'process' },
      {
        id: 'staging',
        label: 'staging',
        sublabel: '+ smoke test',
        row: 1,
        col: 3,
        kind: 'service',
      },
      {
        id: 'prod',
        label: 'production',
        sublabel: 'after approval',
        row: 0,
        col: 3,
        kind: 'service',
      },
    ],
    edges: [
      { from: 'commit', to: 'build', step: 1 },
      { from: 'commit', to: 'checks', step: 1 },
      { from: 'build', to: 'scan', step: 2 },
      { from: 'scan', to: 'push', step: 3 },
      { from: 'checks', to: 'push', label: 'all green', step: 3 },
      { from: 'push', to: 'staging', step: 4 },
      { from: 'staging', to: 'prod', label: 'same image', step: 5 },
    ],
    steps: [
      {
        step: 1,
        text: 'Independent work starts at once: checks and the image build run in parallel.',
      },
      { step: 2, text: 'The built image is scanned for known vulnerabilities.' },
      { step: 3, text: 'Only when the scan and all tests pass is the image pushed.' },
      { step: 4, text: 'Staging gets the image first and a smoke test checks the basics.' },
      { step: 5, text: 'After approval, production gets the exact same image tag.' },
    ],
  },

  widget: {
    widgetId: 'pipeline-builder',
    intro: [
      {
        type: 'p',
        text: 'This pipeline is fast and unsafe. Use the "Waits for" chips to add and remove dependencies, add the missing stages, and fix every error without making it much slower.',
      },
    ],
    tasks: [
      'Read the errors for the starting pipeline. Which one would ship untested code to production?',
      'Load "Everything in a line", then "Parallel checks". How much time does parallelism save?',
      'In "Parallel checks", inject a failure in Unit tests. Which stages are skipped?',
      'Find the critical path. Which stage would you speed up first?',
    ],
  },

  trap: {
    title: 'Production deployed while the tests were still running',
    scenario: [
      {
        type: 'p',
        text: 'To speed up releases, someone made deploy-prod depend only on push-image. Tests still run, in parallel, and the pipeline goes red if they fail.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'A commit breaks the price calculation. Unit tests fail after 3 minutes, but production was already updated at minute 4:30 because the image build and push finished first. The pipeline is red, and so is production.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'A red pipeline is only a gate if the deploy depends on it. Here tests were a side branch of the [[pipeline-dag|graph]], not upstream of deploy-prod, so their result could not stop it.',
      },
    ],
    fix: [
      {
        type: 'code',
        lang: 'yaml',
        code: 'deploy-staging:\n  needs: [push-image]\npush-image:\n  needs: [image-scan, lint, unit-test, integration-test]\nsmoke-test:\n  needs: [deploy-staging]\ndeploy-prod:\n  needs: [smoke-test, manual-approval]',
        caption: 'Generic CI syntax: every deploy now waits for every check.',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Make every check that protects production a direct or indirect dependency of the deploy.',
          'Run independent checks in parallel for speed, then join them before the push.',
          'Protect the production environment so only the pipeline, not a person, can deploy to it.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-critical-path',
      type: 'numeric',
      prompt: [
        {
          type: 'p',
          text: 'lint (1 min) and unit tests (3 min) run in parallel. Build (4 min) starts after both finish. Deploy (2 min) runs after build. What is the total pipeline time in minutes?',
        },
      ],
      unit: 'minutes',
      answer: 9,
      tolerance: 0,
      hints: [
        'Parallel stages finish when the slower one finishes.',
        'Find the longest chain: parallel part, then build, then deploy.',
        'max(1, 3) + 4 + 2.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The parallel part takes 3 minutes (the slower stage), then 4 for build and 2 for deploy: 9 minutes. Lint is not on the critical path.',
        },
      ],
    },
    {
      id: 'q2-gate',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Tests run in the same pipeline, but deploy-prod only needs build-image. What happens when a test fails?',
        },
      ],
      options: [
        { id: 'a', text: 'The deploy is cancelled automatically.' },
        {
          id: 'b',
          text: 'The deploy may already have happened, because it never waited for the tests.',
        },
        { id: 'c', text: 'The pipeline restarts.' },
      ],
      correct: 'b',
      hints: [
        'Look at what deploy-prod depends on.',
        'Stages only wait for stages they need.',
        'A failure elsewhere in the graph cannot block a stage that is not downstream of it.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Without a dependency on the tests, deploy-prod starts as soon as build-image finishes. Tests must be upstream of a deploy to act as a gate.',
        },
      ],
    },
    {
      id: 'q3-cycle',
      type: 'single',
      prompt: [{ type: 'p', text: 'Stage A needs B, and B needs A. What does the CI system do?' }],
      options: [
        { id: 'a', text: 'Runs them in parallel.' },
        { id: 'b', text: 'Neither can ever start; the pipeline is invalid.' },
        { id: 'c', text: 'Runs A first.' },
      ],
      correct: 'b',
      hints: [
        'Each one waits for the other to finish.',
        'A valid pipeline is acyclic.',
        'A cycle means a deadlock.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'A cycle means each stage waits forever for the other. CI systems reject pipelines with cycles; the builder shows it as an error.',
        },
      ],
    },
    {
      id: 'q4-build-once',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Why deploy the same image tag to staging and production instead of building again for production?',
        },
      ],
      options: [
        { id: 'a', text: 'Registries charge per build.' },
        {
          id: 'b',
          text: 'A rebuild can produce a different image (new base image, new dependency versions) that was never tested.',
        },
        { id: 'c', text: 'Production cannot run builds.' },
      ],
      correct: 'b',
      hints: [
        'What exactly did your tests and staging verify?',
        'Builds depend on things that change over time.',
        'Promote the tested artifact, do not recreate it.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Rebuilding can pull a newer base image or dependency. Promoting the exact artifact means production runs what staging tested.',
        },
      ],
    },
  ],

  glossaryTerms: ['ci', 'cd', 'pipeline-dag', 'critical-path', 'build-artifact', 'deployment-gate'],
};
