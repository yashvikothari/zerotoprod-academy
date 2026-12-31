import { useMemo } from 'react';
import { ChevronLeft, ChevronRight, FastForward } from 'lucide-react';
import {
  runScenario,
  SCENARIOS,
  sqlFor,
  verdict,
  type Isolation,
} from '../../sim/databases/transactions';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Segmented, Select } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_TRANSACTION_STATE, transactionStateSchema, type TransactionState } from './states';

const ISOLATION_LABEL: Record<Isolation, string> = {
  'read-committed': 'Read Committed',
  'repeatable-read': 'Repeatable Read',
  serializable: 'Serializable',
};

const KIND_CLASS = {
  ok: 'border-border',
  resume: 'border-accent',
  wait: 'border-warning',
  error: 'border-danger',
  info: 'border-border-strong',
} as const;

export default function TransactionTimeline({ onInteract }: WidgetProps) {
  const [state, setState, reset] = useWidgetState<TransactionState>(
    'transaction-timeline',
    transactionStateSchema,
    DEFAULT_TRANSACTION_STATE,
  );
  const scenario =
    SCENARIOS.find((s) => s.id === state.scenario) ?? (SCENARIOS[0] as (typeof SCENARIOS)[number]);
  const total = scenario.steps.length;
  const step = Math.min(state.step, total);
  const sim = useMemo(
    () => runScenario(scenario, state.isolation, step),
    [scenario, state.isolation, step],
  );
  const done = step === total;
  const v = done ? verdict(scenario, sim) : null;

  const update = (patch: Partial<TransactionState>) => {
    setState({ ...state, ...patch });
    onInteract();
  };

  const nextStep = scenario.steps[step];
  const rows = Object.entries(sim.versions).map(
    ([k, list]) => [k, list[list.length - 1]?.value ?? 0] as const,
  );

  return (
    <WidgetFrame
      title="Transaction Timeline"
      state={state}
      schema={transactionStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={v ? v.summary : `Step ${step} of ${total}.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Behaviour follows PostgreSQL: row locks on UPDATE and FOR UPDATE, snapshots taken at the
            first statement, and first-updater-wins under Repeatable Read.
          </li>
          <li>
            Serializable is simplified: a commit fails when a concurrent, already-committed
            transaction both read what this one wrote and wrote what this one read. Real SSI tracks
            more cases and can also fail earlier.
          </li>
          <li>
            Each session runs one step at a time in the order shown. Real applications also see
            timeouts, connection drops and retries.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Select
            label="Scenario"
            value={state.scenario}
            options={SCENARIOS.map((s) => ({
              value: s.id as TransactionState['scenario'],
              label: s.title,
            }))}
            onChange={(id) => update({ scenario: id, step: 0 })}
          />
          <Segmented
            label="Isolation level"
            value={state.isolation}
            options={(Object.keys(ISOLATION_LABEL) as Isolation[]).map((k) => ({
              value: k,
              label: ISOLATION_LABEL[k],
            }))}
            onChange={(isolation) => update({ isolation })}
          />
        </div>
        <p className="text-sm text-muted">{scenario.description}</p>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => update({ step: Math.max(0, step - 1) })}
            disabled={step === 0}
            icon={<ChevronLeft size={16} aria-hidden="true" />}
          >
            Back
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => update({ step: step + 1 })}
            disabled={done}
            icon={<ChevronRight size={16} aria-hidden="true" />}
          >
            Next step
          </Button>
          <Button
            size="sm"
            onClick={() => update({ step: total })}
            disabled={done}
            icon={<FastForward size={16} aria-hidden="true" />}
          >
            Run to the end
          </Button>
          <span className="text-sm text-muted">
            Step {step} of {total}
          </span>
        </div>
        {nextStep && (
          <p className="text-sm">
            Next: <strong>Session {nextStep.session}</strong> runs{' '}
            <code>{sqlFor(nextStep.op, scenario.table)}</code>
          </p>
        )}

        <div className="grid grid-cols-2 gap-2" role="table" aria-label="Timeline by session">
          <div role="row" className="contents">
            {(['A', 'B'] as const).map((sid) => (
              <div
                key={sid}
                role="columnheader"
                className="rounded-t-lg bg-surface-2 px-2 py-1 text-sm font-semibold"
              >
                Session {sid}
                <span className="ml-2 font-normal text-muted">
                  {sim.tx[sid].waiting
                    ? '(waiting for a lock)'
                    : sim.tx[sid].status === 'active'
                      ? '(in transaction)'
                      : ''}
                </span>
              </div>
            ))}
          </div>
          {sim.events.map((e, i) => (
            <div role="row" key={i} className="contents">
              {(['A', 'B'] as const).map((sid) => (
                <div role="cell" key={sid} className="min-w-0">
                  {e.session === sid && (
                    <div
                      className={cn('rounded-md border-l-4 bg-bg px-2 py-1', KIND_CLASS[e.kind])}
                    >
                      <code className="block text-xs break-words">{e.sql}</code>
                      <span
                        className={cn(
                          'text-xs',
                          e.kind === 'error'
                            ? 'text-danger'
                            : e.kind === 'wait'
                              ? 'text-warning'
                              : 'text-muted',
                        )}
                      >
                        {e.kind === 'wait'
                          ? '⏳ '
                          : e.kind === 'error'
                            ? '✗ '
                            : e.kind === 'resume'
                              ? '↻ '
                              : '→ '}
                        {e.result}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-border p-3 text-sm">
          <p className="font-semibold">
            Committed data in <code>{scenario.table}</code>
          </p>
          <ul className="mt-1 flex flex-wrap gap-3 font-mono">
            {rows.map(([k, val]) => (
              <li key={k}>
                {k} = {val}
              </li>
            ))}
          </ul>
          {v && (
            <p
              className={cn(
                'mt-2 flex flex-wrap items-center gap-2',
                v.invariantHeld ? 'text-success' : 'text-danger',
              )}
            >
              <Badge tone={v.invariantHeld ? 'success' : 'danger'}>
                {v.invariantHeld ? 'Correct' : 'Anomaly'}
              </Badge>
              <span className="text-text">{v.summary}</span>
            </p>
          )}
        </div>
      </div>
    </WidgetFrame>
  );
}
