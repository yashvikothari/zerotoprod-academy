import type { Lesson } from '../../../schema';
import { objectStorageSummary } from '../summaries';

export const objectStorage: Lesson = {
  ...objectStorageSummary,

  mentalModel: {
    headline:
      'Object storage is a giant key-value store for whole files. Versioning turns "deleted" into "hidden".',
    body: [
      {
        type: 'p',
        text: 'Product photos, invoice PDFs and nightly database backups do not belong in PostgreSQL rows or on one server\'s disk. [[object-storage|Object storage]] keeps them as objects inside a [[bucket]], each under a key such as `catalog/hero.png`. You PUT a whole object, GET it back, or DELETE it. There is no "edit line 3": a change is a new upload.',
      },
      {
        type: 'p',
        text: 'Without versioning, a PUT to an existing key replaces the old content, and DELETE removes it for good. One wrong script, and the hero image for the homepage is gone.',
      },
      {
        type: 'p',
        text: 'With [[object-versioning|versioning]] enabled, every PUT adds a new version on top of a stack and the old one becomes noncurrent. DELETE adds a [[delete-marker|delete marker]] on top: GET now returns 404, but every version is still stored. Recovery means removing the marker or copying an old version back on top.',
      },
      {
        type: 'p',
        text: 'Old versions cost money, so you pair versioning with [[lifecycle-rule|lifecycle rules]]: delete noncurrent versions after 30 days, move rarely read objects to a cheaper cold tier after 90. The rule you pick is also your recovery window.',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Versioning is a switch you cannot fully undo',
        text: 'Once enabled, versioning can only be suspended. Suspended buckets stop creating new versions (new writes replace the "null" version) but keep the old ones.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'What DELETE does in a versioned bucket',
    description:
      'storefront requests catalog/hero.png from the assets bucket. The version stack has v1, v2 and a delete marker on top, so GET returns 404. Removing the delete marker makes v2 current again and GET returns 200.',
    nodes: [
      {
        id: 'client',
        label: 'storefront',
        sublabel: 'GET catalog/hero.png',
        row: 0,
        col: 0,
        kind: 'actor',
      },
      {
        id: 'bucket',
        label: 'assets bucket',
        sublabel: 'versioning on',
        row: 0,
        col: 1,
        kind: 'service',
      },
      {
        id: 'marker',
        label: 'delete marker',
        sublabel: 'current: 404',
        row: 0,
        col: 2,
        kind: 'decision',
      },
      { id: 'v2', label: 'v2 (3 MB)', sublabel: 'noncurrent', row: 1, col: 2, kind: 'data' },
      { id: 'v1', label: 'v1 (2 MB)', sublabel: 'noncurrent', row: 1, col: 1, kind: 'data' },
    ],
    edges: [
      { from: 'client', to: 'bucket', label: 'GET', step: 1 },
      { from: 'bucket', to: 'marker', label: 'newest version', step: 2 },
      { from: 'marker', to: 'v2', label: 'remove marker', step: 3 },
      { from: 'v2', to: 'v1', label: 'older' },
    ],
    steps: [
      { step: 1, text: 'storefront asks for the newest version of the key.' },
      {
        step: 2,
        text: 'The newest version is a delete marker, so the bucket answers 404 Not Found.',
      },
      {
        step: 3,
        text: 'Delete the marker itself (a versioned delete) and v2 becomes current again: the image is back.',
      },
    ],
  },

  widget: {
    widgetId: 'bucket-lab',
    intro: [
      {
        type: 'p',
        text: 'The ShopStack assets bucket holds three objects. Break things on purpose and try to recover them, with and without versioning.',
      },
    ],
    tasks: [
      'With the bucket unversioned, delete catalog/hero.png. Can you get it back?',
      'Start over with versioning enabled. Upload new content for hero.png, then delete it, then restore it.',
      'Add a rule that expires noncurrent versions after 30 days, delete hero.png again, and advance 30 days. What happened?',
      'Compare "stored versions" and noncurrent data before and after the lifecycle rule runs.',
    ],
  },

  trap: {
    title: 'The cleanup script that deleted the catalog',
    scenario: [
      {
        type: 'p',
        text: 'A cleanup job is meant to remove product images for discontinued SKUs under `catalog/old/`. A typo in the prefix makes it delete everything under `catalog/`. The bucket is unversioned.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'The storefront shows broken images on every product page. The CDN keeps serving some cached copies for a few minutes, then those go too. GET requests to the bucket return 404 for 18,000 keys.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: 'Without versioning, DELETE is permanent. There was no older version to restore and no backup of the bucket, only the original uploads scattered across laptops.',
      },
    ],
    fix: [
      {
        type: 'p',
        text: "Re-upload from the product team's source files and turn on versioning so the next mistake is recoverable. With versioning, recovering a key means deleting its delete marker:",
      },
      {
        type: 'code',
        lang: 'text',
        code: '# 1. List the versions and delete markers of one key (S3-compatible API)\nGET /?versions&prefix=catalog/hero.png\nHost: assets.shopstack.example\n\n# 2. Delete the delete marker itself, by its version id\nDELETE /catalog/hero.png?versionId=<marker-version-id>\nHost: assets.shopstack.example',
        caption:
          'Most object-store CLIs and SDKs wrap these two calls. Double-check the version id: deleting a data version is permanent.',
        destructive: true,
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Enable versioning on any bucket whose contents you cannot recreate.',
          'Add a lifecycle rule that expires noncurrent versions after a window you can live with (for example 30 days), so cost stays bounded.',
          'Give cleanup jobs a dry-run mode that prints the keys first, and limit their credentials to the prefix they own.',
          'Keep a copy of critical buckets in a second account or region, with deletes not replicated.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-delete-versioned',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'Versioning is enabled. You DELETE catalog/hero.png. What is stored afterwards?',
        },
      ],
      options: [
        { id: 'a', text: 'Nothing: the object and its versions are gone.' },
        {
          id: 'b',
          text: 'All previous versions, plus a delete marker on top that makes GET return 404.',
        },
        { id: 'c', text: 'Only the latest version, marked hidden.' },
      ],
      correct: 'b',
      hints: [
        'In a versioned bucket, does a normal DELETE remove data?',
        'A plain DELETE adds something to the version stack instead of removing from it.',
        'That something is a delete marker.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'A non-versioned DELETE in a versioned bucket adds a delete marker. Every earlier version is still stored and billed, which is exactly why it can be recovered.',
        },
      ],
    },
    {
      id: 'q2-recover',
      type: 'multi',
      prompt: [
        {
          type: 'p',
          text: 'Which actions bring back hero.png after a delete in a versioned bucket? Select all that apply.',
        },
      ],
      options: [
        { id: 'a', text: 'Delete the delete marker (by its version id).' },
        { id: 'b', text: 'Copy the previous version back on top as a new version.' },
        { id: 'c', text: 'Run DELETE again.' },
        { id: 'd', text: 'Suspend versioning.' },
      ],
      correct: ['a', 'b'],
      hints: [
        'The data is still there; you only need it to be the newest version again.',
        'Either remove what is on top, or put a copy of the old version on top.',
        'Another DELETE just adds another marker. Suspending changes future writes only.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Removing the marker makes the previous version current. Copying an old version creates a new current version with that content. Neither of the other actions restores anything.',
        },
      ],
    },
    {
      id: 'q3-lifecycle',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'A rule expires noncurrent versions after 1 day. Someone deletes an invoice PDF on Friday evening and notices on Monday. What happens?',
        },
      ],
      options: [
        { id: 'a', text: 'It can be recovered from the noncurrent version.' },
        {
          id: 'b',
          text: 'It is gone: the version became noncurrent on Friday and expired after a day.',
        },
        { id: 'c', text: 'Lifecycle rules never touch deleted objects.' },
      ],
      correct: 'b',
      hints: [
        'When the delete marker was added, what happened to the previous version?',
        'It became noncurrent, which starts the lifecycle clock.',
        'One day after Friday is Saturday, before Monday.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'The delete made the real version noncurrent. With a 1-day rule it was permanently removed on Saturday. Your lifecycle window is your recovery window.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'object-storage',
    'bucket',
    'object-versioning',
    'delete-marker',
    'lifecycle-rule',
  ],
};
