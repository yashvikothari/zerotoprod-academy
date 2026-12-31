import { useMemo } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { MB_PER_CONNECTION, simulatePool, type PoolConfig } from '../../sim/databases/poolSim';
import { useWidgetState } from '../../hooks/useWidgetState';
import type { WidgetProps } from '../types';
import { Meter, Stat } from '../common/charts';
import { Checkbox, NumberField, Segmented, Slider } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_POOL_STATE, poolStateSchema } from './states';

const ms = (v: number) =>
  Number.isFinite(v) ? `${v < 10 ? v.toFixed(1) : Math.round(v)} ms` : 'unbounded';

export default function PoolSimulator({ onInteract }: WidgetProps) {
  const [cfg, setCfg, reset] = useWidgetState<PoolConfig>(
    'pool-simulator',
    poolStateSchema,
    DEFAULT_POOL_STATE,
  );
  const r = useMemo(() => simulatePool(cfg), [cfg]);
  const update = (patch: Partial<PoolConfig>) => {
    setCfg({ ...cfg, ...patch });
    onInteract();
  };
  const errPct = r.errorRate * 100;
  return (
    <WidgetFrame
      title="PgBouncer Pool Simulator"
      state={cfg}
      schema={poolStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={`${r.serverConnections} PostgreSQL connections open, ${r.refusedConnections} refused, error rate ${errPct.toFixed(1)}%, p95 wait ${ms(r.p95WaitMs)}.`}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Uses a steady-state M/M/c queue (Erlang C): random arrivals and exponential query times.
            Real traffic is burstier, so leave headroom.
          </li>
          <li>
            Memory per connection is an illustrative {MB_PER_CONNECTION} MB. Real usage depends on
            work_mem, caches and the queries running.
          </li>
          <li>
            Without PgBouncer each app replica only uses its own pool, so it is modelled as a
            separate queue per replica.
          </li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Slider
            label="orders-svc replicas"
            value={cfg.appReplicas}
            min={1}
            max={40}
            format={String}
            onChange={(v) => update({ appReplicas: v })}
          />
          <Slider
            label="Pool size per replica"
            value={cfg.poolPerReplica}
            min={1}
            max={50}
            format={String}
            onChange={(v) => update({ poolPerReplica: v })}
          />
          <Slider
            label="Requests per second"
            value={cfg.rps}
            min={0}
            max={5000}
            step={50}
            format={(v) => v.toLocaleString('en-US')}
            onChange={(v) => update({ rps: v })}
          />
          <Slider
            label="Average transaction time"
            value={cfg.queryMs}
            min={1}
            max={200}
            format={(v) => `${v} ms`}
            onChange={(v) => update({ queryMs: v })}
          />
          <NumberField
            label="max_connections"
            value={cfg.maxConnections}
            min={10}
            max={5000}
            onChange={(v) => update({ maxConnections: v })}
            hint={`${cfg.reserved} are reserved for superusers.`}
          />
          <div className="space-y-3">
            <Checkbox
              label="Put PgBouncer (10.60.2.5:6432) in front of PostgreSQL"
              checked={cfg.pgbouncer}
              onChange={(v) => update({ pgbouncer: v })}
            />
            {cfg.pgbouncer && (
              <>
                <Segmented
                  label="pool_mode"
                  value={cfg.poolMode}
                  options={[
                    { value: 'transaction', label: 'transaction' },
                    { value: 'session', label: 'session' },
                  ]}
                  onChange={(poolMode) => update({ poolMode })}
                />
                <Slider
                  label="default_pool_size"
                  value={cfg.defaultPoolSize}
                  min={1}
                  max={150}
                  format={String}
                  onChange={(v) => update({ defaultPoolSize: v })}
                />
              </>
            )}
          </div>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <Meter
            label={
              cfg.pgbouncer
                ? 'PostgreSQL connections opened by PgBouncer'
                : 'PostgreSQL connections requested by the app'
            }
            value={cfg.pgbouncer ? r.serverConnections : r.clientConnections}
            max={r.availableSlots}
            format={String}
            danger={r.refusedConnections > 0}
          />
          <Meter
            label="Busy connections needed on average (offered load)"
            value={Math.round(r.offeredLoad * 10) / 10}
            max={Math.max(1, r.workingServers)}
            format={(v) => String(v)}
            danger={!r.stable}
          />
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="App connections" value={r.clientConnections} />
            <Stat label="Server connections" value={r.serverConnections} />
            <Stat
              label="Requests that wait"
              value={`${(r.pWait * 100).toFixed(0)}%`}
              tone={r.pWait > 0.5 ? 'warning' : undefined}
            />
            <Stat
              label="p95 wait for a connection"
              value={ms(r.p95WaitMs)}
              tone={!r.stable ? 'danger' : undefined}
            />
            <Stat
              label="Error rate"
              value={`${errPct.toFixed(1)}%`}
              tone={errPct > 0.1 ? 'danger' : 'success'}
            />
            <Stat
              label="Utilization"
              value={Number.isFinite(r.utilization) ? `${Math.round(r.utilization * 100)}%` : '∞'}
              tone={r.utilization >= 0.85 ? 'warning' : undefined}
            />
            <Stat
              label="DB memory for connections"
              value={`${r.memoryMb.toLocaleString('en-US')} MB`}
            />
          </dl>
          {r.errors.map((e) => (
            <p
              key={e}
              role="alert"
              className="flex gap-2 rounded-lg border border-danger p-2 font-mono text-sm"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
              {e}
            </p>
          ))}
          {r.notes.map((n) => (
            <p key={n} className="flex gap-2 text-sm text-muted">
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              {n}
            </p>
          ))}
        </div>
      </div>
    </WidgetFrame>
  );
}
