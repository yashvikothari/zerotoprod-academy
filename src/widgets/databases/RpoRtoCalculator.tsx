import { useMemo } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { calculateRecovery, formatMinutes, type RecoveryConfig } from '../../sim/databases/rpoRto';
import { useWidgetState } from '../../hooks/useWidgetState';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { StackedBar } from '../common/charts';
import { Checkbox, NumberField, Segmented } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_RECOVERY_STATE, recoveryStateSchema } from './states';

const SCENARIOS: { value: RecoveryConfig['scenario']; label: string }[] = [
  { value: 'node-loss', label: 'Primary server dies' },
  { value: 'bad-migration', label: 'Bad migration drops a table' },
  { value: 'region-loss', label: 'Whole region lost' },
];

function Verdict({
  label,
  value,
  target,
  pass,
}: {
  label: string;
  value: string;
  target: string;
  pass: boolean;
}) {
  const Icon = pass ? CheckCircle2 : XCircle;
  return (
    <div className={cn('rounded-lg border p-3', pass ? 'border-success' : 'border-danger')}>
      <p className="text-sm text-muted">{label}</p>
      <p className="font-mono text-2xl font-bold">{value}</p>
      <p className={cn('flex items-center gap-1 text-sm', pass ? 'text-success' : 'text-danger')}>
        <Icon size={16} aria-hidden="true" /> {pass ? 'Meets' : 'Misses'} target of {target}
      </p>
    </div>
  );
}

export default function RpoRtoCalculator({ onInteract }: WidgetProps) {
  const [cfg, setCfg, reset] = useWidgetState<RecoveryConfig>(
    'rpo-rto-calculator',
    recoveryStateSchema,
    DEFAULT_RECOVERY_STATE,
  );
  const r = useMemo(() => calculateRecovery(cfg), [cfg]);
  const update = (patch: Partial<RecoveryConfig>) => {
    setCfg({ ...cfg, ...patch });
    onInteract();
  };
  let t = 0;
  const timeline = r.steps.map((s) => {
    const start = t;
    t += s.minutes;
    return { ...s, start, end: t };
  });

  return (
    <WidgetFrame
      title="RPO/RTO Calculator"
      state={cfg}
      schema={recoveryStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`Worst-case RPO ${formatMinutes(r.rpoMin)} (${r.rpoPass ? 'meets' : 'misses'} target), RTO ${formatMinutes(r.rtoMin)} (${r.rtoPass ? 'meets' : 'misses'} target), recovery by ${r.path}.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Worst case: the failure happens just before the next backup or WAL segment would have
            been shipped, and WAL replay covers the whole interval since the last base backup.
          </li>
          <li>
            Steps run one after another. Real runbooks can overlap some of them (for example
            provisioning while still diagnosing).
          </li>
          <li>
            Throughput numbers are inputs, not measurements. Measure your own with regular restore
            drills.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <Segmented
          label="What went wrong?"
          value={cfg.scenario}
          options={SCENARIOS}
          onChange={(scenario) => update({ scenario })}
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField
            label="Database size"
            unit="GB"
            value={cfg.dbSizeGb}
            min={1}
            max={100_000}
            onChange={(v) => update({ dbSizeGb: v })}
          />
          <NumberField
            label="Full backup every"
            unit="hours"
            value={cfg.fullBackupIntervalH}
            min={1}
            max={744}
            onChange={(v) => update({ fullBackupIntervalH: v })}
          />
          <div className="space-y-2">
            <Checkbox
              label="WAL archiving (point-in-time recovery)"
              checked={cfg.walArchiving}
              onChange={(v) => update({ walArchiving: v })}
            />
            {cfg.walArchiving && (
              <NumberField
                label="archive_timeout"
                unit="min"
                value={cfg.walArchiveIntervalMin}
                min={0.1}
                max={1440}
                step={0.5}
                onChange={(v) => update({ walArchiveIntervalMin: v })}
              />
            )}
          </div>
          <Segmented
            label="Replica"
            value={cfg.replication}
            options={[
              { value: 'none', label: 'None' },
              { value: 'async', label: 'Async' },
              { value: 'sync', label: 'Sync' },
            ]}
            onChange={(replication) => update({ replication })}
          />
          {cfg.replication === 'async' && (
            <NumberField
              label="Replication lag"
              unit="s"
              value={cfg.asyncLagSec}
              min={0}
              max={86_400}
              onChange={(v) => update({ asyncLagSec: v })}
            />
          )}
          <NumberField
            label="Detection time"
            unit="min"
            value={cfg.detectionMin}
            min={0}
            max={1440}
            onChange={(v) => update({ detectionMin: v })}
          />
          <NumberField
            label="Promotion time"
            unit="min"
            value={cfg.promotionMin}
            min={0}
            max={1440}
            onChange={(v) => update({ promotionMin: v })}
          />
          <NumberField
            label="Repoint clients (DNS TTL / PgBouncer)"
            unit="min"
            value={cfg.repointMin}
            min={0}
            max={1440}
            onChange={(v) => update({ repointMin: v })}
          />
          <NumberField
            label="Restore throughput"
            unit="GB/min"
            value={cfg.restoreGbPerMin}
            min={0.01}
            max={1000}
            step={0.5}
            onChange={(v) => update({ restoreGbPerMin: v })}
          />
          <NumberField
            label="WAL generated"
            unit="GB/hour"
            value={cfg.walGbPerHour}
            min={0}
            max={10_000}
            onChange={(v) => update({ walGbPerHour: v })}
          />
          <NumberField
            label="WAL replay speed"
            unit="GB/min"
            value={cfg.walReplayGbPerMin}
            min={0.01}
            max={1000}
            step={0.5}
            onChange={(v) => update({ walReplayGbPerMin: v })}
          />
          <NumberField
            label="Off-site copy delay"
            unit="min"
            value={cfg.offsiteCopyMin}
            min={0}
            max={1440}
            onChange={(v) => update({ offsiteCopyMin: v })}
          />
          <NumberField
            label="Target RPO"
            unit="min"
            value={cfg.targetRpoMin}
            min={0}
            max={100_000}
            onChange={(v) => update({ targetRpoMin: v })}
          />
          <NumberField
            label="Target RTO"
            unit="min"
            value={cfg.targetRtoMin}
            min={0}
            max={100_000}
            onChange={(v) => update({ targetRtoMin: v })}
          />
        </div>

        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
          <Verdict
            label="Worst-case data loss (RPO)"
            value={formatMinutes(r.rpoMin)}
            target={formatMinutes(cfg.targetRpoMin)}
            pass={r.rpoPass}
          />
          <Verdict
            label="Time until orders-db is back (RTO)"
            value={formatMinutes(r.rtoMin)}
            target={formatMinutes(cfg.targetRtoMin)}
            pass={r.rtoPass}
          />
        </div>
        <p className="text-sm">{r.rpoExplanation}</p>
        <StackedBar
          title={r.path === 'failover' ? 'Failover timeline' : 'Restore timeline'}
          segments={r.steps.map((s) => ({ label: s.label, value: s.minutes, detail: s.detail }))}
          format={formatMinutes}
        />
        <ol
          className="space-y-1 border-l-2 border-border pl-4 text-sm"
          aria-label="Recovery timeline"
        >
          <li>
            <span className="font-mono text-muted">t+0</span> orders-db fails
          </li>
          {timeline.map((s) => (
            <li key={s.label}>
              <span className="font-mono text-muted">t+{formatMinutes(s.end)}</span> {s.label}{' '}
              finished
            </li>
          ))}
          <li className="font-semibold">
            <span className="font-mono text-muted">t+{formatMinutes(r.rtoMin)}</span> checkout works
            again
          </li>
        </ol>
        {r.notes.map((n) => (
          <p key={n} className="flex gap-2 text-sm text-muted">
            <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {n}
          </p>
        ))}
      </div>
    </WidgetFrame>
  );
}
