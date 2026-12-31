import { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Lightbulb } from 'lucide-react';
import {
  COMMAND_CHIPS,
  HOST,
  initShell,
  MISSIONS,
  runCommand,
  type ShellState,
} from '../../sim/devops/linuxShell';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Button } from '../../ui/Button';
import type { WidgetProps } from '../types';
import { Terminal, type TermLine } from '../common/Terminal';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_HISTORY_STATE, linuxStateSchema, type HistoryState } from './states';

export function replayShell(history: string[]): { state: ShellState; lines: TermLine[] } {
  let state = initShell();
  let lines: TermLine[] = [];
  for (const cmd of history) {
    const r = runCommand(state, cmd);
    state = r.state;
    if (r.clear) lines = [];
    else
      lines = [
        ...lines,
        { text: `${state.user}@${HOST.name}:${state.cwd}$ ${cmd}`, tone: 'input' as const },
        ...r.output.map((o) => ({ text: o.text, tone: o.tone })),
      ];
  }
  return { state, lines: lines.slice(-300) };
}

export default function LinuxSandbox({ onInteract }: WidgetProps) {
  const [w, setW, reset] = useWidgetState<HistoryState>(
    'linux-sandbox',
    linuxStateSchema,
    DEFAULT_HISTORY_STATE,
  );
  const { state, lines } = useMemo(() => replayShell(w.history), [w.history]);
  const [hints, setHints] = useState<Record<string, number>>({});
  const done = MISSIONS.filter((m) => m.done(state)).length;

  return (
    <WidgetFrame
      title="Linux Sandbox"
      state={w}
      schema={linuxStateSchema}
      onApply={(x) => {
        setW(x);
        onInteract();
      }}
      onReset={() => {
        reset();
        setHints({});
      }}
      liveSummary={`${done} of ${MISSIONS.length} missions complete.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            No real commands run. A fixed set of commands works on an in-memory model of the host{' '}
            {HOST.name} ({HOST.ip}).
          </li>
          <li>
            Permissions follow owner/group/other rwx rules on files. Directory permissions, ACLs,
            SELinux and capabilities are not modelled.
          </li>
          <li>
            sudo never asks for a password here, and systemd only models Restart=, start, stop,
            enable and daemon-reload.
          </li>
        </ul>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Terminal
          label="Linux sandbox"
          prompt={`${state.user}@${HOST.name}:${state.cwd === '/home/deploy' ? '~' : state.cwd}$`}
          lines={lines}
          history={w.history}
          chips={COMMAND_CHIPS}
          onRun={(cmd) => {
            if (!cmd.trim()) return;
            setW({ history: [...w.history, cmd].slice(-200) });
            onInteract();
          }}
        />
        <section aria-labelledby="missions-h">
          <h4 id="missions-h" className="mb-2 font-semibold">
            Missions ({done}/{MISSIONS.length})
          </h4>
          <ol className="space-y-3">
            {MISSIONS.map((m, i) => {
              const ok = m.done(state);
              const shown = hints[m.id] ?? 0;
              return (
                <li key={m.id} className="rounded-lg border border-border p-2 text-sm">
                  <p className="flex items-start gap-2 font-medium">
                    {ok ? (
                      <CheckCircle2
                        size={18}
                        className="shrink-0 text-success"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle size={18} className="shrink-0 text-muted" aria-hidden="true" />
                    )}
                    <span>
                      {i + 1}. {m.title}
                      <span className="sr-only">{ok ? ' (done)' : ' (not done)'}</span>
                    </span>
                  </p>
                  <p className="mt-1 text-muted">{m.goal}</p>
                  {m.hints.slice(0, shown).map((h, j) => (
                    <p key={j} className="mt-1 rounded bg-surface-2 p-1.5 text-xs">
                      <strong>Hint {j + 1}:</strong> {h}
                    </p>
                  ))}
                  {!ok && shown < 3 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="mt-1"
                      icon={<Lightbulb size={14} aria-hidden="true" />}
                      onClick={() => setHints({ ...hints, [m.id]: shown + 1 })}
                    >
                      Hint {shown + 1} of 3
                    </Button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </WidgetFrame>
  );
}
