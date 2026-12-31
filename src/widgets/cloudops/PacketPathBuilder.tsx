import { ArrowDown, ArrowUp, CheckCircle2, CircleSlash, XCircle } from 'lucide-react';
import { FAULT_INFO, FAULTS, HOP_INFO, tracePath, type Hop } from '../../sim/cloudops/packetPath';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Checkbox } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { DEFAULT_PACKET_STATE, packetStateSchema, type PacketState } from './states';

export default function PacketPathBuilder({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<PacketState>('packet-path-builder', packetStateSchema, DEFAULT_PACKET_STATE);
  const r = tracePath(st.order, st.faults);
  const update = (p: Partial<PacketState>) => {
    setSt({ ...st, ...p });
    onInteract();
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...st.order];
    [next[i], next[i + d]] = [next[i + d] as Hop, next[i] as Hop];
    update({ order: next });
  };
  return (
    <WidgetFrame
      title="Interactive Packet-Path Builder"
      state={st}
      schema={packetStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={r.orderCorrect ? r.outcome : r.orderError ?? ''}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>One request path for ShopStack checkout. Real paths add retries, keep-alive connections and caches at several layers.</li>
          <li>Only the first failing hop is shown, as a real request would stop there.</li>
        </ul>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-semibold">1. Put the hops in order (inbound, then outbound to the card processor)</p>
          <ol className="space-y-1">
            {st.order.map((h, i) => (
              <li key={h} className="flex items-center gap-2 rounded-lg border border-border p-2 text-sm">
                <span className="w-5 font-mono text-muted">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{HOP_INFO[h].label}</span>
                  <span className="block text-xs text-muted">{HOP_INFO[h].detail}</span>
                </span>
                <Button size="sm" variant="ghost" aria-label={`Move ${HOP_INFO[h].label} up`} disabled={i === 0} onClick={() => move(i, -1)} icon={<ArrowUp size={14} aria-hidden="true" />} />
                <Button size="sm" variant="ghost" aria-label={`Move ${HOP_INFO[h].label} down`} disabled={i === st.order.length - 1} onClick={() => move(i, 1)} icon={<ArrowDown size={14} aria-hidden="true" />} />
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-3">
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">2. Break something</legend>
            {FAULTS.map((f) => (
              <Checkbox key={f} label={FAULT_INFO[f].label} checked={st.faults.includes(f)} onChange={(on) => update({ faults: on ? [...st.faults, f] : st.faults.filter((x) => x !== f) })} />
            ))}
          </fieldset>
          <div aria-live="polite">
            <p className="mb-1 text-sm font-semibold">3. Trace the request</p>
            {!r.orderCorrect ? (
              <p className="rounded-lg border border-warning p-2 text-sm">{r.orderError}</p>
            ) : (
              <>
                <ol className="space-y-1 text-sm">
                  {r.hops.map((h) => (
                    <li key={h.hop} className={cn('flex gap-2 rounded px-2 py-1', h.status === 'fail' && 'border border-danger')}>
                      {h.status === 'ok' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" /> : h.status === 'fail' ? <XCircle size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" /> : <CircleSlash size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />}
                      <span className="min-w-0">
                        <strong>{HOP_INFO[h.hop].label}</strong>
                        <span className="sr-only"> ({h.status})</span>: <span className={h.status === 'not-reached' ? 'text-muted' : ''}>{h.note}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                <p className={cn('mt-2 rounded-lg p-2 text-sm', r.firstFailure ? 'border border-danger' : 'border border-success')}>{r.outcome}</p>
              </>
            )}
          </div>
        </div>
      </div>
    </WidgetFrame>
  );
}
