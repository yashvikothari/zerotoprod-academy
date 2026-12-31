/**
 * Git commit-graph lab. A tiny model of commits, branches, HEAD and origin/* refs that interprets
 * an allow-list of git commands. File contents are not modelled: a commit stands for "some change".
 */

export interface Commit {
  id: string;
  parents: string[];
  message: string;
  /** This commit breaks checkout. */
  bad?: boolean;
  /** This commit undoes another one. */
  revertOf?: string;
}

export interface GitState {
  commits: Record<string, Commit>;
  order: string[];
  branches: Record<string, string>;
  remote: Record<string, string>;
  head: string;
  counter: number;
  /** Commits whose changes are staged after a soft reset, or unstaged after a mixed reset. */
  staged: string[];
  unstaged: string[];
}

export interface GitOutput {
  text: string;
  tone?: 'error' | 'warn' | 'ok' | 'muted';
}

export interface GitResult {
  state: GitState;
  output: GitOutput[];
}

export const SHARED_BRANCHES = ['main'];

export function initGit(): GitState {
  const commits: Record<string, Commit> = {};
  const order: string[] = [];
  const add = (id: string, parents: string[], message: string, extra: Partial<Commit> = {}) => {
    commits[id] = { id, parents, message, ...extra };
    order.push(id);
  };
  add('c1', [], 'init storefront');
  add('c2', ['c1'], 'add cart api');
  add('c3', ['c2'], 'add product search');
  add('c4', ['c3'], 'refactor checkout totals', { bad: true });
  add('c5', ['c4'], 'update footer links');
  return {
    commits,
    order,
    branches: { main: 'c5' },
    remote: { main: 'c5' },
    head: 'main',
    counter: 5,
    staged: [],
    unstaged: [],
  };
}

function clone(s: GitState): GitState {
  return {
    ...s,
    commits: { ...s.commits },
    order: [...s.order],
    branches: { ...s.branches },
    remote: { ...s.remote },
    staged: [...s.staged],
    unstaged: [...s.unstaged],
  };
}

export function headCommit(s: GitState): string {
  return s.branches[s.head] ?? s.head;
}

export function ancestors(s: GitState, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const c = stack.pop() as string;
    if (seen.has(c) || !s.commits[c]) continue;
    seen.add(c);
    stack.push(...(s.commits[c]?.parents ?? []));
  }
  return seen;
}

export function isAncestor(s: GitState, a: string, b: string): boolean {
  return ancestors(s, b).has(a);
}

function resolve(s: GitState, ref: string): string | null {
  const m = /^(.+?)~(\d+)$/.exec(ref);
  const base = m ? (m[1] as string) : ref;
  let id: string | null =
    base === 'HEAD'
      ? headCommit(s)
      : (s.branches[base] ??
        (base.startsWith('origin/')
          ? (s.remote[base.slice(7)] ?? null)
          : s.commits[base]
            ? base
            : null));
  if (!id) return null;
  for (let i = 0; i < Number(m?.[2] ?? 0); i++) {
    id = s.commits[id]?.parents[0] ?? null;
    if (!id) return null;
  }
  return id;
}

function newCommit(
  s: GitState,
  parents: string[],
  message: string,
  extra: Partial<Commit> = {},
): string {
  s.counter++;
  const id = `c${s.counter}`;
  s.commits[id] = { id, parents, message, ...extra };
  s.order.push(id);
  return id;
}

function moveHead(s: GitState, id: string) {
  if (s.branches[s.head] !== undefined) s.branches[s.head] = id;
  else s.head = id;
}

function onBranch(s: GitState): string | null {
  return s.branches[s.head] !== undefined ? s.head : null;
}

/** True when moving `branch` to `target` would drop commits that are already on its remote. */
function rewritesPublished(s: GitState, branch: string, target: string): boolean {
  const pushed = s.remote[branch];
  return !!pushed && !isAncestor(s, pushed, target);
}

export function tokenizeGit(line: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  for (const m of line.matchAll(re)) out.push(m[1] ?? m[2] ?? m[3] ?? '');
  return out;
}

export function runGit(state: GitState, line: string): GitResult {
  const s = clone(state);
  const out: GitOutput[] = [];
  const say = (text: string, tone?: GitOutput['tone']) =>
    out.push(tone ? { text, tone } : { text });
  const words = tokenizeGit(line.trim());
  if (words[0] !== 'git')
    return {
      state: s,
      output: [
        {
          text: `${words[0] ?? ''}: command not supported in this sandbox. Commands start with "git".`,
          tone: 'error',
        },
      ],
    };
  const [, cmd, ...args] = words;
  const branch = onBranch(s);

  switch (cmd) {
    case 'commit': {
      const mi = args.indexOf('-m');
      const message = mi >= 0 ? args[mi + 1] : undefined;
      if (!message) {
        say('error: this sandbox needs a message: git commit -m "message"', 'error');
        break;
      }
      const id = newCommit(s, [headCommit(s)], message);
      moveHead(s, id);
      s.staged = [];
      say(`[${branch ?? 'detached HEAD'} ${id}] ${message}`, 'ok');
      break;
    }
    case 'branch': {
      const name = args[0];
      if (!name) {
        for (const b of Object.keys(s.branches)) say(`${b === s.head ? '*' : ' '} ${b}`);
        break;
      }
      if (s.branches[name]) {
        say(`fatal: a branch named '${name}' already exists`, 'error');
        break;
      }
      s.branches[name] = headCommit(s);
      break;
    }
    case 'switch':
    case 'checkout': {
      const create = args[0] === '-c' || args[0] === '-b';
      const name = create ? args[1] : args[0];
      if (!name) {
        say(`fatal: missing branch name`, 'error');
        break;
      }
      if (create) {
        if (s.branches[name]) {
          say(`fatal: a branch named '${name}' already exists`, 'error');
          break;
        }
        s.branches[name] = headCommit(s);
        s.head = name;
        say(`Switched to a new branch '${name}'`, 'ok');
        break;
      }
      if (s.branches[name] !== undefined) {
        s.head = name;
        say(`Switched to branch '${name}'`, 'ok');
      } else if (s.commits[name]) {
        s.head = name;
        say(
          `HEAD is now at ${name} (detached HEAD). Commits made here belong to no branch.`,
          'warn',
        );
      } else say(`fatal: invalid reference: ${name}`, 'error');
      break;
    }
    case 'merge': {
      const noFf = args.includes('--no-ff');
      const name = args.find((a) => !a.startsWith('--'));
      const target = name ? resolve(s, name) : null;
      if (!target || !name) {
        say(`merge: ${name ?? ''} - not something we can merge`, 'error');
        break;
      }
      const cur = headCommit(s);
      if (isAncestor(s, target, cur)) {
        say('Already up to date.');
        break;
      }
      if (!noFf && isAncestor(s, cur, target)) {
        moveHead(s, target);
        say(`Fast-forward to ${target}`, 'ok');
        break;
      }
      const id = newCommit(
        s,
        [cur, target],
        `Merge branch '${name}'${branch ? ` into ${branch}` : ''}`,
      );
      moveHead(s, id);
      say(`Merge made by the 'ort' strategy: ${id}`, 'ok');
      break;
    }
    case 'rebase': {
      const name = args[0];
      const onto = name ? resolve(s, name) : null;
      if (!onto || !branch) {
        say(
          branch
            ? `fatal: invalid upstream '${name ?? ''}'`
            : 'fatal: rebase needs a branch to be checked out',
          'error',
        );
        break;
      }
      const cur = headCommit(s);
      const base = ancestors(s, onto);
      const toReplay = s.order.filter(
        (id) =>
          ancestors(s, cur).has(id) && !base.has(id) && (s.commits[id]?.parents.length ?? 0) <= 1,
      );
      if (!toReplay.length) {
        say(`Current branch ${branch} is up to date.`);
        break;
      }
      let tip = onto;
      for (const id of toReplay) {
        const c = s.commits[id] as Commit;
        tip = newCommit(s, [tip], c.message, { bad: c.bad, revertOf: c.revertOf });
      }
      if (rewritesPublished(s, branch, tip)) {
        say(
          `warning: ${branch} was already pushed. Rebasing gave its commits new ids, so teammates who pulled the old ones will get duplicates. Only rebase commits nobody else has.`,
          'warn',
        );
      }
      s.branches[branch] = tip;
      say(
        `Successfully rebased and updated refs/heads/${branch}. ${toReplay.length} commit(s) replayed with new ids.`,
        'ok',
      );
      break;
    }
    case 'revert': {
      const ref = args.find((a) => !a.startsWith('-'));
      const target = ref ? resolve(s, ref) : null;
      const c = target ? s.commits[target] : undefined;
      if (!c || !target) {
        say(`fatal: bad revision '${ref ?? ''}'`, 'error');
        break;
      }
      if (!ancestors(s, headCommit(s)).has(target)) {
        say(
          `error: ${target} is not in the current history, so there is nothing to revert.`,
          'error',
        );
        break;
      }
      const id = newCommit(s, [headCommit(s)], `Revert "${c.message}"`, { revertOf: target });
      moveHead(s, id);
      say(
        `[${branch ?? 'detached HEAD'} ${id}] Revert "${c.message}". History is unchanged; a new commit undoes ${target}. Safe on shared branches.`,
        'ok',
      );
      break;
    }
    case 'reset': {
      const mode = args.find((a) => a.startsWith('--')) ?? '--mixed';
      const ref = args.find((a) => !a.startsWith('--')) ?? 'HEAD';
      const target = resolve(s, ref);
      if (!target) {
        say(`fatal: ambiguous argument '${ref}': unknown revision`, 'error');
        break;
      }
      const cur = headCommit(s);
      const dropped = s.order.filter(
        (id) => ancestors(s, cur).has(id) && !ancestors(s, target).has(id),
      );
      if (branch && SHARED_BRANCHES.includes(branch) && rewritesPublished(s, branch, target)) {
        say(
          `warning: you moved ${branch} behind origin/${branch}. Those commits are already shared. Pushing this needs --force and rewrites history for everyone. Use git revert on shared branches.`,
          'warn',
        );
      }
      moveHead(s, target);
      if (mode === '--soft') {
        s.staged = [...s.staged, ...dropped];
        say(
          `HEAD is now at ${target}. Changes from ${dropped.join(', ') || 'no commits'} are kept and staged.`,
        );
      } else if (mode === '--hard') {
        s.staged = [];
        s.unstaged = [];
        say(
          `HEAD is now at ${target}. Changes from ${dropped.join(', ') || 'no commits'} were discarded from your working tree.`,
          dropped.length ? 'warn' : undefined,
        );
      } else {
        s.unstaged = [...s.unstaged, ...dropped];
        say(
          `HEAD is now at ${target}. Changes from ${dropped.join(', ') || 'no commits'} are kept in your working tree, unstaged.`,
        );
      }
      break;
    }
    case 'push': {
      if (!branch) {
        say('fatal: You are not currently on a branch.', 'error');
        break;
      }
      const force = args.includes('--force') || args.includes('-f');
      const lease = args.includes('--force-with-lease');
      const local = s.branches[branch] as string;
      const remote = s.remote[branch];
      if (remote === local) {
        say('Everything up-to-date');
        break;
      }
      if (remote && !isAncestor(s, remote, local) && !force && !lease) {
        say(` ! [rejected]        ${branch} -> ${branch} (non-fast-forward)`, 'error');
        say(
          'error: failed to push some refs. The remote has commits your branch does not. Pull first, or revert instead of resetting.',
          'error',
        );
        break;
      }
      if (remote && !isAncestor(s, remote, local)) {
        say(`+ ${remote}...${local} ${branch} -> ${branch} (forced update)`, 'warn');
        if (SHARED_BRANCHES.includes(branch))
          say(
            `warning: you rewrote shared history on ${branch}. Everyone who pulled ${remote} now has commits that no longer exist upstream.`,
            'warn',
          );
      } else say(`   ${remote ?? '(new)'}..${local}  ${branch} -> ${branch}`, 'ok');
      s.remote[branch] = local;
      break;
    }
    case 'log': {
      const tip = headCommit(s);
      const reach = ancestors(s, tip);
      for (const id of [...s.order].reverse().filter((x) => reach.has(x))) {
        const refs = [
          ...Object.entries(s.branches)
            .filter(([, v]) => v === id)
            .map(([b]) => (b === s.head ? `HEAD -> ${b}` : b)),
          ...Object.entries(s.remote)
            .filter(([, v]) => v === id)
            .map(([b]) => `origin/${b}`),
        ];
        say(`${id}${refs.length ? ` (${refs.join(', ')})` : ''} ${s.commits[id]?.message ?? ''}`);
      }
      break;
    }
    case 'status': {
      say(branch ? `On branch ${branch}` : `HEAD detached at ${s.head}`);
      if (branch && s.remote[branch]) {
        const local = s.branches[branch] as string;
        const remote = s.remote[branch] as string;
        const ahead = [...ancestors(s, local)].filter((x) => !ancestors(s, remote).has(x)).length;
        const behind = [...ancestors(s, remote)].filter((x) => !ancestors(s, local).has(x)).length;
        say(
          ahead || behind
            ? `Your branch is ${ahead} ahead and ${behind} behind 'origin/${branch}'.`
            : `Your branch is up to date with 'origin/${branch}'.`,
          behind ? 'warn' : undefined,
        );
      }
      if (s.staged.length) say(`Changes to be committed (from ${s.staged.join(', ')})`, 'ok');
      if (s.unstaged.length)
        say(`Changes not staged for commit (from ${s.unstaged.join(', ')})`, 'warn');
      break;
    }
    case 'add':
      s.staged = [...s.staged, ...s.unstaged];
      s.unstaged = [];
      break;
    default:
      say(
        `git: '${cmd ?? ''}' is not supported in this sandbox. Try: commit, branch, switch, merge, rebase, revert, reset, push, log, status.`,
        'error',
      );
  }
  return { state: s, output: out };
}

/** Checkout is broken when a bad commit is reachable and not undone by a reachable revert. */
export function checkoutBroken(s: GitState, ref: string): boolean {
  const id = resolve(s, ref);
  if (!id) return false;
  const reach = ancestors(s, id);
  const reverted = new Set(
    [...reach].flatMap((c) => (s.commits[c]?.revertOf ? [s.commits[c]?.revertOf as string] : [])),
  );
  return [...reach].some((c) => s.commits[c]?.bad && !reverted.has(c));
}

export interface GitMission {
  fixedOnRemote: boolean;
  historyPreserved: boolean;
  done: boolean;
}

/** Goal: origin/main no longer contains the bug, and the original published history is still there. */
export function evaluateMission(s: GitState): GitMission {
  const fixedOnRemote = !checkoutBroken(s, 'origin/main');
  const historyPreserved = isAncestor(s, 'c5', s.remote.main ?? '');
  return { fixedOnRemote, historyPreserved, done: fixedOnRemote && historyPreserved };
}

export interface GraphNode {
  id: string;
  lane: number;
  row: number;
  reachable: boolean;
}

/** Lays commits out in lanes: lane 0 is main's first-parent chain; other branches get their own lanes. */
export function layoutGraph(s: GitState): GraphNode[] {
  const laneOf = new Map<string, number>();
  const names = [
    'main',
    ...Object.keys(s.branches)
      .filter((b) => b !== 'main')
      .sort(),
  ];
  const tips = [
    ...names.map((b) => s.branches[b]),
    s.branches[s.head] === undefined ? s.head : undefined,
  ].filter((x): x is string => !!x);
  tips.forEach((tip, lane) => {
    let c: string | undefined = tip;
    while (c && !laneOf.has(c)) {
      laneOf.set(c, lane);
      c = s.commits[c]?.parents[0];
    }
  });
  const reachable = new Set(
    [...tips, ...Object.values(s.remote)].flatMap((t) => [...ancestors(s, t)]),
  );
  // Commits no local branch points at (for example after a reset) share one extra lane.
  const orphanLane = tips.length;
  return s.order.map((id, row) => {
    if (!laneOf.has(id)) laneOf.set(id, orphanLane);
    return { id, lane: laneOf.get(id) as number, row, reachable: reachable.has(id) };
  });
}
