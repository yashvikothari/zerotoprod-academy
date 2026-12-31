/** Blameless postmortem builder for the ShopStack checkout outage of 14 May. */
export interface Statement {
  id: string;
  text: string;
  blameful: boolean;
  rewrite: string;
}

export const STATEMENTS: Statement[] = [
  { id: 's1', text: 'At 14:02 a migration intended for staging ran against production and dropped order_items.', blameful: false, rewrite: '' },
  { id: 's2', text: 'Sam was careless and ran the wrong command.', blameful: true, rewrite: 'The migration tool used the production connection because both environments share one default profile.' },
  { id: 's3', text: 'Checkout returned errors for 47 minutes; about 1,900 orders failed.', blameful: false, rewrite: '' },
  { id: 's4', text: 'The on-call engineer should have noticed the alert sooner.', blameful: true, rewrite: 'The first alert fired 9 minutes after impact because the checkout error alert used a 10-minute window.' },
  { id: 's5', text: 'WAL archiving had been failing silently for three days, so point-in-time recovery was not possible.', blameful: false, rewrite: '' },
  { id: 's6', text: 'Nobody bothered to test the backups.', blameful: true, rewrite: 'There was no scheduled restore test, so the broken archive went unnoticed.' },
];

export const FACTORS = [
  { id: 'shared-profile', text: 'Staging and production share a default database profile', contributing: true },
  { id: 'no-archive-alert', text: 'No alert on WAL archiving failures', contributing: true },
  { id: 'slow-alert', text: 'Checkout error alert window too long (10 min)', contributing: true },
  { id: 'bad-engineer', text: 'The engineer lacked experience', contributing: false },
  { id: 'postgres-bug', text: 'A bug in PostgreSQL', contributing: false },
  { id: 'no-restore-test', text: 'No scheduled restore test', contributing: true },
] as const;

export const ACTIONS = [
  { id: 'a-profiles', text: 'Separate credentials and require an explicit --env for production migrations', kind: 'prevent' },
  { id: 'a-archive-alert', text: 'Alert when pg_stat_archiver.failed_count increases', kind: 'detect' },
  { id: 'a-alert-window', text: 'Add a 1-minute fast-burn alert on checkout errors', kind: 'detect' },
  { id: 'a-restore-drill', text: 'Weekly automated restore test with row-count checks', kind: 'detect' },
  { id: 'a-runbook', text: 'Write a PITR runbook and rehearse it quarterly', kind: 'mitigate' },
  { id: 'a-train-sam', text: 'Send Sam to training', kind: 'blame' },
  { id: 'a-be-careful', text: 'Remind everyone to be more careful', kind: 'vague' },
] as const;

export interface PostmortemInput {
  /** statement id -> marked as blameful by the learner */
  flagged: Record<string, boolean>;
  factors: string[];
  actions: { id: string; owner: string; due: string }[];
}

export interface PostmortemResult {
  blameCorrect: number;
  factorsCorrect: number;
  factorsWrong: number;
  actionIssues: string[];
  coverage: { prevent: boolean; detect: boolean; mitigate: boolean };
  score: number;
  markdown: string;
}

export function evaluatePostmortem(p: PostmortemInput): PostmortemResult {
  const blameCorrect = STATEMENTS.filter((s) => !!p.flagged[s.id] === s.blameful).length;
  const factorsCorrect = FACTORS.filter((f) => f.contributing && p.factors.includes(f.id)).length;
  const factorsWrong = FACTORS.filter((f) => !f.contributing && p.factors.includes(f.id)).length;
  const issues: string[] = [];
  const chosen = p.actions.map((a) => ({ ...a, def: ACTIONS.find((x) => x.id === a.id) })).filter((a) => a.def);
  for (const a of chosen) {
    if (a.def?.kind === 'blame') issues.push(`"${a.def.text}" targets a person, not the system.`);
    if (a.def?.kind === 'vague') issues.push(`"${a.def.text}" is not an action anyone can complete or verify.`);
    if (!a.owner.trim()) issues.push(`"${a.def?.text}" has no owner.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.due)) issues.push(`"${a.def?.text}" needs a due date (YYYY-MM-DD).`);
  }
  const kinds = new Set(chosen.map((a) => a.def?.kind));
  const coverage = { prevent: kinds.has('prevent'), detect: kinds.has('detect'), mitigate: kinds.has('mitigate') };
  const score = Math.max(
    0,
    Math.round(
      (blameCorrect / STATEMENTS.length) * 40 +
        (factorsCorrect / FACTORS.filter((f) => f.contributing).length) * 30 -
        factorsWrong * 10 +
        (Object.values(coverage).filter(Boolean).length / 3) * 30 -
        issues.length * 5,
    ),
  );
  const timeline = STATEMENTS.map((s) => `- ${p.flagged[s.id] ? s.rewrite : s.text}`).join('\n');
  const markdown = [
    '# Postmortem: checkout outage, 14 May',
    '## Impact',
    'Checkout errors for 47 minutes; about 1,900 failed orders.',
    '## What happened',
    timeline,
    '## Contributing factors',
    ...FACTORS.filter((f) => p.factors.includes(f.id)).map((f) => `- ${f.text}`),
    '## Action items',
    ...chosen.map((a) => `- [ ] ${a.def?.text} (owner: ${a.owner || 'TBD'}, due: ${a.due || 'TBD'})`),
  ].join('\n');
  return { blameCorrect, factorsCorrect, factorsWrong, actionIssues: issues, coverage, score, markdown };
}
