import type { Lesson } from '../../../schema';
import { gitWorkflowsSummary } from '../summaries';

export const gitWorkflows: Lesson = {
  ...gitWorkflowsSummary,

  mentalModel: {
    headline:
      'Git history is a graph of snapshots, and branches are just sticky notes pointing at them.',
    body: [
      {
        type: 'p',
        text: 'A [[git-commit|commit]] is a snapshot of the whole project plus a pointer to the commit before it. Follow the pointers back and you get the history. A [[git-branch|branch]] such as `main` is only a name stuck on one commit; when you commit, the name moves forward. [[git-head|HEAD]] marks which branch you are on.',
      },
      {
        type: 'p',
        text: 'Bringing work together has two styles. A [[git-merge|merge]] joins two lines with a commit that has two parents and keeps history exactly as it happened. A [[git-rebase|rebase]] replays your commits on top of the other branch, giving a straight line, but with brand-new commit ids.',
      },
      {
        type: 'p',
        text: 'The line that matters most is between private and shared history. Once commits are on [[remote-tracking-branch|origin/main]], teammates and CI have them. Changing them under everyone forces a [[force-push|force push]] and leaves others with commits that no longer exist upstream.',
      },
      {
        type: 'list',
        items: [
          '[[git-revert|git revert]] adds a new commit that undoes an old one. History only grows: safe on shared branches.',
          '[[git-reset|git reset]] moves the branch name backwards, effectively deleting the commits after it. Fine for your own unpushed work, dangerous on main.',
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'A rule worth memorizing',
        text: 'Revert on shared branches. Reset and rebase only on commits nobody else has.',
      },
    ],
  },

  diagram: {
    kind: 'flow',
    title: 'Undoing c4 safely',
    description:
      'main has commits c1 to c5, and c4 broke checkout. git revert c4 adds c6, which undoes c4, on top of c5. origin/main fast-forwards from c5 to c6 and nobody loses commits. git reset --hard c3 would instead move main back and require a force push.',
    nodes: [
      { id: 'c3', label: 'c3', sublabel: 'add product search', row: 0, col: 0, kind: 'data' },
      {
        id: 'c4',
        label: 'c4 (bad)',
        sublabel: 'refactor checkout totals',
        row: 0,
        col: 1,
        kind: 'decision',
      },
      { id: 'c5', label: 'c5', sublabel: 'update footer links', row: 0, col: 2, kind: 'data' },
      { id: 'c6', label: 'c6', sublabel: 'Revert c4', row: 0, col: 3, kind: 'service' },
      {
        id: 'reset',
        label: 'reset --hard c3',
        sublabel: 'drops c4 and c5',
        row: 1,
        col: 0,
        kind: 'process',
      },
    ],
    edges: [
      { from: 'c3', to: 'c4', step: 1 },
      { from: 'c4', to: 'c5', step: 1 },
      { from: 'c5', to: 'c6', label: 'git revert c4', step: 2 },
      { from: 'reset', to: 'c3', label: 'needs force push', step: 3 },
    ],
    steps: [
      { step: 1, text: 'c4 is already pushed, and c5 was built on top of it.' },
      {
        step: 2,
        text: 'Revert creates c6 with the opposite change. Everyone pulls it like any other commit.',
      },
      {
        step: 3,
        text: 'Reset would move main back to c3, deleting c5 too, and every teammate’s copy would disagree with origin.',
      },
    ],
  },

  widget: {
    widgetId: 'git-graph-lab',
    intro: [
      {
        type: 'p',
        text: 'Run git commands against a small ShopStack repository and watch the graph change. Nothing runs on a real repository; the lab understands commit, branch, switch, merge, rebase, revert, reset, push, log and status.',
      },
    ],
    tasks: [
      'Run git log and find the bad commit.',
      'Try the unsafe route: git reset --hard c3, then git push. Read the rejection, then the warning from git push --force.',
      'Press Reset and do it safely: revert c4 and push. Both mission checks should go green.',
      'Create a branch, commit on it, switch back and merge it. Is it a fast-forward?',
    ],
  },

  trap: {
    title: 'The force push that deleted a teammate’s hotfix',
    scenario: [
      {
        type: 'p',
        text: 'A bad commit reached main. An engineer runs `git reset --hard HEAD~2` to remove it, sees the push rejected, and retries with `git push --force`.',
      },
    ],
    symptom: [
      {
        type: 'p',
        text: 'The bad commit is gone, but so is a payments hotfix a teammate pushed ten minutes earlier. CI builds from the rewritten main, and the payments bug returns to production. Other developers get confusing "diverged" errors on their next pull.',
      },
    ],
    rootCause: [
      {
        type: 'p',
        text: '[[git-reset|reset]] moved main behind commits that were already on origin, including someone else’s. The [[force-push|force push]] replaced the shared branch with that shorter history.',
      },
    ],
    fix: [
      {
        type: 'p',
        text: 'Restore the lost commit from the teammate’s clone (or the reflog on any machine that had it), push it back, and undo the bad commit with revert instead.',
      },
      {
        type: 'code',
        lang: 'bash',
        code: 'git revert <bad-commit-sha>\ngit push origin main',
      },
    ],
    prevention: [
      {
        type: 'list',
        items: [
          'Protect main on the Git server: no force pushes, changes via reviewed pull requests.',
          'Use git revert for anything already pushed.',
          'If you must rewrite a branch you own, use --force-with-lease, which refuses to overwrite commits you have not seen.',
        ],
      },
    ],
  },

  quickCheck: [
    {
      id: 'q1-branch',
      type: 'single',
      prompt: [{ type: 'p', text: 'What is a Git branch?' }],
      options: [
        { id: 'a', text: 'A full copy of the repository.' },
        { id: 'b', text: 'A movable name pointing at one commit.' },
        { id: 'c', text: 'A folder of changed files.' },
      ],
      correct: 'b',
      hints: [
        'Creating a branch in Git is instant, even in a huge repository. Why?',
        'Nothing is copied: Git only writes one small reference.',
        'It is a label on a commit that moves when you commit.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'A branch is a pointer to a commit. The commits themselves are shared; the branch only says which one is the tip.',
        },
      ],
    },
    {
      id: 'q2-safe-undo',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'A bad commit is on origin/main and teammates have pulled it. What is the safe way to undo it?',
        },
      ],
      options: [
        { id: 'a', text: 'git reset --hard to the commit before it, then git push --force' },
        { id: 'b', text: 'git revert <commit>, then git push' },
        { id: 'c', text: 'Delete main and recreate it' },
      ],
      correct: 'b',
      hints: [
        'Shared history should only ever grow.',
        'One option adds a new commit; the other removes existing ones.',
        'The command whose name means "undo with a new commit".',
      ],
      explanation: [
        {
          type: 'p',
          text: 'git revert adds a commit that undoes the bad one, so everyone can pull it normally. Reset plus force push rewrites history others already have.',
        },
      ],
    },
    {
      id: 'q3-reset-modes',
      type: 'single',
      prompt: [
        {
          type: 'p',
          text: 'You made two local commits that are not pushed yet and want to redo them as one commit. Which command keeps all your changes staged?',
        },
      ],
      options: [
        { id: 'a', text: 'git reset --soft HEAD~2' },
        { id: 'b', text: 'git reset --hard HEAD~2' },
        { id: 'c', text: 'git revert HEAD~2' },
      ],
      correct: 'a',
      hints: [
        'The commits are private, so moving the branch back is fine.',
        'The three reset modes differ in what happens to the changes.',
        'soft keeps them staged, mixed unstaged, hard deletes them.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'reset --soft moves the branch back two commits and leaves their changes staged, ready for a single new commit. --hard would discard the work.',
        },
      ],
    },
    {
      id: 'q4-rebase-shared',
      type: 'multi',
      prompt: [
        { type: 'p', text: 'Which statements about rebase are true? Select all that apply.' },
      ],
      options: [
        { id: 'a', text: 'Rebased commits get new ids.' },
        { id: 'b', text: 'Rebasing your own unpushed feature branch onto main is fine.' },
        { id: 'c', text: 'Rebasing commits that are already on origin/main is safe.' },
        { id: 'd', text: 'Rebase produces a straighter history than merge.' },
      ],
      correct: ['a', 'b', 'd'],
      hints: [
        'Rebase replays commits; replaying creates new ones.',
        'New ids are only a problem when someone else has the old ones.',
        'One option is about shared history.',
      ],
      explanation: [
        {
          type: 'p',
          text: 'Rebase replays commits with new ids and straightens history. That is fine on private work and harmful on commits others already pulled.',
        },
      ],
    },
  ],

  glossaryTerms: [
    'git-commit',
    'git-branch',
    'git-head',
    'remote-tracking-branch',
    'git-merge',
    'git-rebase',
    'git-revert',
    'git-reset',
    'force-push',
  ],
};
