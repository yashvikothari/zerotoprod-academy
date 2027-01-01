import type { Lesson } from '../../../schema';
import { iamLeastPrivilegeSummary } from '../summaries';

export const iamLeastPrivilege: Lesson = {
  ...iamLeastPrivilegeSummary,

  mentalModel: {
    headline: 'In the cloud, identity is the perimeter. Every person and service should have the smallest permissions that logs prove it uses, for the shortest time that works.',
    body: [
      {
        type: 'p',
        text: 'An [[iam-policy|IAM policy]] is a list of grants: which actions, on which resources. `storage:*` on `*` lets orders-svc delete backups and make buckets public, even though it only ever writes invoices. Least privilege means trimming grants to what 90 days of access logs show it actually uses.',
      },
      {
        type: 'p',
        text: 'For people, go identity-first. [[sso|SSO]] gives everyone one login with MFA, so leavers lose all access in one place. [[rbac|RBAC]] grants permissions to roles such as "shop-developer", not to individuals. [[pim|Just-in-time access (PIM)]] keeps admin rights off by default; an engineer requests them for an hour with a reason, and the request is logged.',
      },
      {
        type: 'p',
        text: 'Replace long-lived keys with [[short-lived-certs|short-lived certificates]]: SSH certificates valid for 8 hours, or a database login issued for 1 hour. A stolen credential then expires on its own.',
      },
      {
        type: 'p',
        text: 'Encrypt data at rest with keys in a [[kms|KMS]]. Services get `kms:Decrypt` on their own key only, and nobody routinely gets `kms:ScheduleKeyDeletion`. In transit, TLS everywhere, including between services where possible.',
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Trim with data, not guesses',
        text: 'Cut a grant that logs show in use and checkout breaks. Cut only what logs show unused, and keep the deny-by-default.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Who gets access, and for how long',
    description:
      'An engineer signs in through SSO with MFA and joins an RBAC role. Admin rights are requested just in time and expire after an hour. Services use their own narrow role, and decrypt only with their own KMS key.',
    nodes: [
      { id: 'eng', label: 'Engineer', row: 0, col: 0, kind: 'actor' },
      { id: 'sso', label: 'SSO + MFA', row: 0, col: 1, kind: 'process' },
      { id: 'role', label: 'RBAC role', sublabel: 'shop-developer', row: 0, col: 2, kind: 'process' },
      { id: 'pim', label: 'JIT admin', sublabel: '1 hour, logged', row: 1, col: 2, kind: 'decision' },
      { id: 'svc', label: 'orders-svc role', sublabel: 'PutObject invoices', row: 1, col: 0, kind: 'service' },
      { id: 'kms', label: 'KMS orders-key', sublabel: 'Decrypt only', row: 1, col: 1, kind: 'data' },
    ],
    edges: [
      { from: 'eng', to: 'sso', step: 1 },
      { from: 'sso', to: 'role', step: 2 },
      { from: 'role', to: 'pim', label: 'request', step: 3 },
      { from: 'svc', to: 'kms', label: 'decrypt', step: 4 },
    ],
    steps: [
      { step: 1, text: 'One identity with MFA for every person.' },
      { step: 2, text: 'Permissions come from roles, not individual grants.' },
      { step: 3, text: 'Admin is temporary, requested with a reason and logged.' },
      { step: 4, text: 'Services can only use their own key, only to decrypt.' },
    ],
  },

  widget: {
    widgetId: 'iam-trimmer',
    intro: [{ type: 'p', text: 'orders-svc has a wildcard policy. The panel shows 90 days of real usage. Replace or remove grants until the policy allows exactly what is used.' }],
    tasks: [
      'Which starting grant is the most dangerous, and why?',
      'Replace `storage:*` with narrower grants without breaking any used action.',
      'Reach a policy with zero over-allowed actions and zero broken ones.',
    ],
  },

  trap: {
    title: 'The broad policy that made invoices public',
    scenario: [{ type: 'p', text: 'orders-svc was given `storage:*` on `*` "to get it working" during launch. A dependency in orders-svc is later compromised.' }],
    symptom: [{ type: 'p', text: 'The audit log shows `PutBucketPolicy` on the assets bucket from orders-svc’s role, followed by thousands of anonymous invoice downloads.' }],
    rootCause: [{ type: 'p', text: 'The service only needed PutObject and GetObject on one prefix. The wildcard also granted policy changes, so the attacker used the service’s own identity to open the bucket.' }],
    fix: [{ type: 'p', text: 'Revert the bucket policy, rotate the role’s sessions, and trim the [[iam-policy|policy]] to the two used actions on `assets/invoices/`. Block public bucket policies at the account level.' }],
    prevention: [{ type: 'list', items: ['Start from deny and add grants from logs.', 'Review unused permissions every quarter.', 'Account-wide guardrails such as "no public buckets" that no role can override.'] }],
  },

  quickCheck: [
    {
      id: 'q1-trim',
      type: 'single',
      prompt: [{ type: 'p', text: 'Logs show orders-svc only uses PutObject and GetObject on `assets/invoices/`. What should replace `storage:*` on `*`?' }],
      options: [
        { id: 'a', text: '`storage:*` on `storage:assets/*`' },
        { id: 'b', text: 'PutObject and GetObject on `storage:assets/invoices/`' },
        { id: 'c', text: 'Nothing; remove all storage access' },
      ],
      correct: 'b',
      hints: ['Least privilege matches observed usage.', 'One option still allows deletes and policy changes.', 'One option breaks invoices.'],
      explanation: [{ type: 'p', text: 'Granting exactly the two used actions on the used prefix breaks nothing and removes deletes and policy changes.' }],
    },
    {
      id: 'q2-pim',
      type: 'single',
      prompt: [{ type: 'p', text: 'What does just-in-time admin access (PIM) change?' }],
      options: [
        { id: 'a', text: 'Admins get rights only when they request them, for a limited time, with a logged reason.' },
        { id: 'b', text: 'Admins share one account so access is easy to audit.' },
        { id: 'c', text: 'Admin rights are granted permanently but monitored.' },
      ],
      correct: 'a',
      hints: ['Think about standing access.', 'What can a stolen admin session do at 3 AM if nobody requested access?', 'Temporary, requested, logged.'],
      explanation: [{ type: 'p', text: 'PIM removes standing admin rights. Elevation is requested, time-boxed and logged, so a stolen login is usually not an admin login.' }],
    },
    {
      id: 'q3-short-lived',
      type: 'multi',
      prompt: [{ type: 'p', text: 'Why prefer 8-hour SSH certificates over long-lived SSH keys? Select all that apply.' }],
      options: [
        { id: 'a', text: 'A stolen certificate stops working on its own' },
        { id: 'b', text: 'Removing someone’s access does not require editing every server' },
        { id: 'c', text: 'Certificates make SSH faster' },
      ],
      correct: ['a', 'b'],
      hints: ['What happens to a key copied from a laptop?', 'Where do long-lived public keys live?', 'Speed is not the point.'],
      explanation: [{ type: 'p', text: 'Certificates expire, and servers trust the issuing authority instead of a list of keys. Access ends by not issuing new certificates.' }],
    },
    {
      id: 'q4-kms',
      type: 'single',
      prompt: [{ type: 'p', text: 'Which KMS grant should orders-svc have on its key?' }],
      options: [
        { id: 'a', text: '`kms:*`' },
        { id: 'b', text: '`kms:Decrypt` only' },
        { id: 'c', text: '`kms:ScheduleKeyDeletion` so it can clean up' },
      ],
      correct: 'b',
      hints: ['Check what the logs show it uses.', 'Deleting a key destroys every value it encrypted.', 'One action is enough.'],
      explanation: [{ type: 'p', text: 'The logs show only Decrypt. Key deletion would make every encrypted value unreadable, so it belongs to no service.' }],
    },
  ],

  glossaryTerms: ['iam-policy', 'sso', 'rbac', 'pim', 'short-lived-certs', 'kms'],
};
