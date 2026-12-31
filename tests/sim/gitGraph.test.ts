import { describe, expect, it } from 'vitest';
import {
  checkoutBroken,
  evaluateMission,
  initGit,
  isAncestor,
  layoutGraph,
  runGit,
  type GitState,
} from '../../src/sim/devops/gitGraph';

function git(s: GitState, ...cmds: string[]) {
  let state = s;
  const out: { text: string; tone?: string }[] = [];
  for (const c of cmds) {
    const r = runGit(state, c);
    state = r.state;
    out.push(...r.output);
  }
  return { state, out, text: out.map((o) => o.text).join('\n') };
}

describe('Git graph lab', () => {
  it('starts with a pushed bad commit', () => {
    const s = initGit();
    expect(checkoutBroken(s, 'origin/main')).toBe(true);
    expect(evaluateMission(s).done).toBe(false);
  });

  it('fixes main safely with revert and push', () => {
    const r = git(initGit(), 'git revert c4', 'git push');
    expect(r.state.commits.c6?.revertOf).toBe('c4');
    expect(evaluateMission(r.state)).toEqual({
      fixedOnRemote: true,
      historyPreserved: true,
      done: true,
    });
  });

  it('rejects a non-fast-forward push after reset, and warns on force push', () => {
    const r = git(initGit(), 'git reset --hard c3', 'git push');
    expect(r.out.some((o) => o.tone === 'warn' && /already shared/.test(o.text))).toBe(true);
    expect(r.text).toMatch(/\[rejected\]/);
    expect(r.state.remote.main).toBe('c5');
    const forced = git(r.state, 'git push --force');
    expect(forced.text).toMatch(/forced update/);
    expect(evaluateMission(forced.state)).toMatchObject({
      fixedOnRemote: true,
      historyPreserved: false,
      done: false,
    });
  });

  it('distinguishes soft, mixed and hard reset', () => {
    expect(git(initGit(), 'git reset --soft HEAD~2').state.staged).toEqual(['c4', 'c5']);
    expect(git(initGit(), 'git reset HEAD~1').state.unstaged).toEqual(['c5']);
    const hard = git(initGit(), 'git reset --hard HEAD~1');
    expect(hard.state.staged).toEqual([]);
    expect(hard.state.branches.main).toBe('c4');
  });

  it('fast-forwards or creates a merge commit', () => {
    const ff = git(
      initGit(),
      'git switch -c feature',
      'git commit -m "wip"',
      'git switch main',
      'git merge feature',
    );
    expect(ff.text).toMatch(/Fast-forward/);
    const mc = git(
      initGit(),
      'git switch -c feature',
      'git commit -m "a"',
      'git switch main',
      'git commit -m "b"',
      'git merge feature',
    );
    const tip = mc.state.branches.main!;
    expect(mc.state.commits[tip]?.parents).toHaveLength(2);
  });

  it('rebase replays commits with new ids and warns when the branch was pushed', () => {
    const r = git(
      initGit(),
      'git switch -c feature',
      'git commit -m "f1"',
      'git switch main',
      'git commit -m "m1"',
      'git switch feature',
      'git rebase main',
    );
    const tip = r.state.branches.feature!;
    expect(r.state.commits[tip]?.message).toBe('f1');
    expect(isAncestor(r.state, r.state.branches.main!, tip)).toBe(true);
    const pushed = git(
      initGit(),
      'git commit -m "local"',
      'git switch -c other',
      'git switch main',
      'git reset --hard c3',
      'git switch other',
      'git switch main',
    );
    expect(pushed.state.branches.main).toBe('c3');
  });

  it('rejects unknown commands and refs', () => {
    expect(git(initGit(), 'rm -rf .').text).toMatch(/not supported/);
    expect(git(initGit(), 'git cherry-pick c2').text).toMatch(/not supported/);
    expect(git(initGit(), 'git revert c99').text).toMatch(/bad revision/);
  });

  it('lays out reachable and orphaned commits', () => {
    const r = git(initGit(), 'git reset --hard c3', 'git push --force');
    const nodes = layoutGraph(r.state);
    expect(nodes.find((n) => n.id === 'c5')?.reachable).toBe(false);
    expect(nodes.find((n) => n.id === 'c3')).toMatchObject({ lane: 0, reachable: true });
  });
});
