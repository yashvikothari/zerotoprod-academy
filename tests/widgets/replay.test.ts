import { describe, expect, it } from 'vitest';
import { replayShell } from '../../src/widgets/devops/LinuxSandbox';
import { replayGit } from '../../src/widgets/devops/GitGraphLab';
import { replayBucket } from '../../src/widgets/databases/BucketLab';
import { replayGitOps } from '../../src/widgets/devops/GitOpsSimulator';
import { status } from '../../src/sim/devops/gitops';
import { recoverable } from '../../src/sim/databases/bucket';

describe('stateful labs rebuild from their persisted action history', () => {
  it('Linux sandbox', () => {
    const { state, lines } = replayShell(['kill 3120', 'clear', 'whoami']);
    expect(state.procs.some((p) => p.pid === 3120)).toBe(false);
    expect(lines.map((l) => l.text)).toEqual(['deploy@app-01:/home/deploy$ whoami', 'deploy']);
  });

  it('Git lab', () => {
    const { state, lines } = replayGit(['git revert c4', 'git push']);
    expect(state.remote.main).toBe('c6');
    expect(lines[0]).toEqual({ text: '$ git revert c4', tone: 'input' });
  });

  it('Bucket lab', () => {
    const s = replayBucket({
      initial: 'enabled',
      actions: [{ type: 'delete', key: 'catalog/hero.png' }],
    });
    expect(recoverable(s, 'catalog/hero.png')).toBe(true);
  });

  it('GitOps simulator', () => {
    const s = replayGitOps({
      actions: [
        { type: 'drift-replicas', value: 8 },
        { type: 'policy', automated: true, selfHeal: true, prune: false },
        { type: 'wait' },
      ],
    });
    expect(status(s)).toBe('Synced');
  });
});
