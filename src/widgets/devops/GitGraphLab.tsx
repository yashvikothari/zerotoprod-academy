import { useMemo } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import { CheckCircle2, Circle } from 'lucide-react';
import {
  checkoutBroken,
  evaluateMission,
  headCommit,
  initGit,
  layoutGraph,
  runGit,
  type GitState,
} from '../../sim/devops/gitGraph';
import { useWidgetState } from '../../hooks/useWidgetState';
import type { WidgetProps } from '../types';
import { Terminal, type TermLine } from '../common/Terminal';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_HISTORY_STATE, gitStateSchema, type HistoryState } from './states';

export function replayGit(history: string[]): { state: GitState; lines: TermLine[] } {
  let state = initGit();
  const lines: TermLine[] = [];
  for (const cmd of history) {
    const r = runGit(state, cmd);
    state = r.state;
    lines.push(
      { text: `$ ${cmd}`, tone: 'input' },
      ...r.output.map((o) => ({ text: o.text, tone: o.tone })),
    );
  }
  return { state, lines: lines.slice(-300) };
}

const CHIPS = [
  'git log',
  'git status',
  'git revert c4',
  'git push',
  'git reset --hard c3',
  'git push --force',
  'git switch -c fix/totals',
  'git commit -m "fix totals"',
  'git switch main',
  'git merge fix/totals',
];

function Graph({ s }: { s: GitState }) {
  const nodes = layoutGraph(s);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const lanes = Math.max(1, ...nodes.map((n) => n.lane + 1));
  const ROW = 44;
  const LANE = 34;
  const W = 60 + lanes * LANE + 260;
  const H = nodes.length * ROW + 16;
  const y = (row: number) => H - 22 - row * ROW;
  const x = (lane: number) => 24 + lane * LANE;
  const head = headCommit(s);
  const labels = (id: string) => [
    ...Object.entries(s.branches)
      .filter(([, v]) => v === id)
      .map(([b]) => (b === s.head ? `HEAD → ${b}` : b)),
    ...Object.entries(s.remote)
      .filter(([, v]) => v === id)
      .map(([b]) => `origin/${b}`),
    ...(s.branches[s.head] === undefined && s.head === id ? ['HEAD (detached)'] : []),
  ];
  const description = [...nodes]
    .reverse()
    .map((n) => {
      const c = s.commits[n.id];
      const l = labels(n.id);
      return `${n.id} ${c?.message ?? ''}${l.length ? ` [${l.join(', ')}]` : ''}${n.reachable ? '' : ' (unreachable)'}`;
    })
    .join('; ');
  return (
    <ScrollArea label="Commit graph" className="rounded-lg border border-border bg-bg">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        role="img"
        aria-label={`Commit graph, newest first: ${description}`}
        className="block max-w-none"
      >
        {nodes.map((n) =>
          (s.commits[n.id]?.parents ?? []).map((p) => {
            const pn = byId.get(p);
            if (!pn) return null;
            return (
              <line
                key={`${n.id}-${p}`}
                x1={x(n.lane)}
                y1={y(n.row)}
                x2={x(pn.lane)}
                y2={y(pn.row)}
                strokeWidth={2}
                style={{ stroke: n.reachable ? 'var(--border-strong)' : 'var(--border)' }}
                strokeDasharray={n.reachable ? undefined : '4 3'}
              />
            );
          }),
        )}
        {nodes.map((n) => {
          const c = s.commits[n.id];
          const l = labels(n.id);
          const color = c?.bad ? 'var(--danger)' : c?.revertOf ? 'var(--success)' : 'var(--accent)';
          return (
            <g key={n.id} opacity={n.reachable ? 1 : 0.45}>
              <circle
                cx={x(n.lane)}
                cy={y(n.row)}
                r={n.id === head ? 9 : 7}
                strokeWidth={n.id === head ? 3 : 2}
                style={{ fill: 'var(--bg)', stroke: color }}
              />
              {c?.bad && (
                <text
                  x={x(n.lane)}
                  y={y(n.row) + 4}
                  textAnchor="middle"
                  fontSize={10}
                  style={{ fill: 'var(--danger)' }}
                >
                  ✗
                </text>
              )}
              <text x={x(lanes) + 4} y={y(n.row) + 4} fontSize={12} style={{ fill: 'var(--text)' }}>
                <tspan fontFamily="var(--font-mono)" style={{ fill: 'var(--text-muted)' }}>
                  {n.id}
                </tspan>{' '}
                {c?.message.slice(0, 32)}
                {l.length > 0 && (
                  <tspan style={{ fill: 'var(--warning)', fontWeight: 600 }}>
                    {'  '}({l.join(', ')})
                  </tspan>
                )}
              </text>
            </g>
          );
        })}
      </svg>
    </ScrollArea>
  );
}

export default function GitGraphLab({ onInteract }: WidgetProps) {
  const [w, setW, reset] = useWidgetState<HistoryState>(
    'git-graph-lab',
    gitStateSchema,
    DEFAULT_HISTORY_STATE,
  );
  const { state, lines } = useMemo(() => replayGit(w.history), [w.history]);
  const mission = evaluateMission(state);
  const brokenLocal = checkoutBroken(state, 'HEAD');

  return (
    <WidgetFrame
      title="Git Graph Lab"
      state={w}
      schema={gitStateSchema}
      onApply={(x) => {
        setW(x);
        onInteract();
      }}
      onReset={reset}
      liveSummary={`Checkout on origin/main is ${mission.fixedOnRemote ? 'working' : 'broken'}. Published history ${mission.historyPreserved ? 'preserved' : 'rewritten'}.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Commits stand for &quot;some change&quot;: there are no files, so merges never conflict
            and reverts always apply cleanly.
          </li>
          <li>
            There is one remote (origin) and no teammates pushing at the same time. The warnings
            describe what would happen to them.
          </li>
          <li>Only the commands listed in the chips and git help-style messages are supported.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg bg-surface-2 p-3 text-sm">
          <p className="font-semibold">
            Mission: commit c4 broke checkout on main, and it is already pushed. Undo it without
            rewriting shared history.
          </p>
          <ul className="mt-2 space-y-1">
            {[
              [mission.fixedOnRemote, 'origin/main no longer has the bug'],
              [
                mission.historyPreserved,
                'Commits already on origin/main (c1 to c5) are still there',
              ],
            ].map(([ok, text]) => (
              <li key={String(text)} className="flex items-center gap-2">
                {ok ? (
                  <CheckCircle2 size={16} className="text-success" aria-hidden="true" />
                ) : (
                  <Circle size={16} className="text-muted" aria-hidden="true" />
                )}
                {text}
                <span className="sr-only">{ok ? '(done)' : '(not yet)'}</span>
              </li>
            ))}
          </ul>
          <p className={`mt-2 ${brokenLocal ? 'text-danger' : 'text-success'}`}>
            Your current checkout:{' '}
            {brokenLocal ? 'broken (c4 is in history and not reverted)' : 'working'}
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Graph s={state} />
          <Terminal
            label="Git sandbox"
            prompt={`(${state.branches[state.head] !== undefined ? state.head : state.head.slice(0, 7)}) $`}
            lines={lines}
            history={w.history}
            chips={CHIPS}
            onRun={(cmd) => {
              if (!cmd.trim()) return;
              setW({ history: [...w.history, cmd].slice(-200) });
              onInteract();
            }}
          />
        </div>
        <p className="text-xs text-muted">
          Legend: red ✗ = the bad commit, green = a revert commit, thick ring = HEAD, faded dashed =
          no longer on any branch.
        </p>
      </div>
    </WidgetFrame>
  );
}
