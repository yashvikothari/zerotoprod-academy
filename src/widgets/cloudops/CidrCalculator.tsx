import { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { cidrInfo, format, overlaps, parseCidr, planSubnets, split, type Cidr } from '../../sim/cloudops/cidr';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { ScrollArea } from '../../ui/ScrollArea';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Field, NumberField, Select } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { cidrStateSchema, DEFAULT_CIDR_STATE, type CidrState } from './states';

export default function CidrCalculator({ onInteract }: WidgetProps) {
  const [st, setSt, reset] = useWidgetState<CidrState>('cidr-calculator', cidrStateSchema, DEFAULT_CIDR_STATE);
  const update = (p: Partial<CidrState>) => {
    setSt({ ...st, ...p });
    onInteract();
  };
  const parsed = parseCidr(st.parent);
  const ok = !('error' in parsed);
  const info = ok ? cidrInfo(parsed, st.parent) : null;
  const subnets = ok ? split(parsed, st.splitPrefix) : [];
  const cmp = parseCidr(st.compare);
  const overlap = ok && !('error' in cmp) ? overlaps(parsed, cmp) : null;
  const plan = useMemo(() => (ok ? planSubnets(parsed as Cidr, st.requests) : null), [ok, parsed, st.requests]);
  return (
    <WidgetFrame
      title="CIDR Subnet Splitter & Calculator"
      state={st}
      schema={cidrStateSchema}
      onApply={(s) => update(s)}
      onReset={reset}
      liveSummary={info ? `${info.cidr}: ${info.size} addresses, ${info.usableCloud} usable in a cloud subnet.${plan?.error ? ` ${plan.error}` : ''}` : 'Invalid CIDR.'}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>IPv4 only. Five addresses per subnet are treated as reserved, which is common in cloud networks; on-premises subnets usually lose two.</li>
          <li>The planner allocates the largest subnets first so every block stays aligned. Real plans also leave room to grow.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Network (CIDR)">
            {(id) => <input id={id} value={st.parent} onChange={(e) => update({ parent: e.target.value })} className="min-h-11 w-full rounded-lg border border-border-strong bg-bg px-3 font-mono" />}
          </Field>
          <Select
            label="Split into"
            value={String(st.splitPrefix)}
            options={[22, 23, 24, 25, 26, 27, 28].map((p) => ({ value: String(p), label: `/${p} subnets` }))}
            onChange={(v) => update({ splitPrefix: Number(v) })}
          />
          <Field label="Does it overlap with…">
            {(id) => <input id={id} value={st.compare} onChange={(e) => update({ compare: e.target.value })} className="min-h-11 w-full rounded-lg border border-border-strong bg-bg px-3 font-mono" />}
          </Field>
        </div>
        {'error' in parsed && (
          <p role="alert" className="text-sm text-danger">
            {parsed.error}
          </p>
        )}
        {info && (
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Network" value={info.network} />
            <Stat label="Broadcast" value={info.broadcast} />
            <Stat label="Netmask" value={info.netmask} />
            <Stat label="Usable (cloud, −5)" value={info.usableCloud.toLocaleString('en-US')} />
          </dl>
        )}
        {info?.normalized && <p className="text-sm text-warning">The address had host bits set; the network is {info.cidr}.</p>}
        {overlap !== null && (
          <p className="text-sm">
            {st.compare} {overlap ? <Badge tone="danger">overlaps</Badge> : <Badge tone="success">does not overlap</Badge>} {info?.cidr}.
            {overlap && ' Overlapping ranges cannot be routed or peered with each other.'}
          </p>
        )}
        {subnets.length > 0 && (
          <ScrollArea label="Subnets" className="max-h-48 rounded-lg border border-border">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-surface-2 font-sans">
                <tr>
                  <th scope="col" className="px-2 py-1">Subnet</th>
                  <th scope="col" className="px-2 py-1">First host</th>
                  <th scope="col" className="px-2 py-1">Last host</th>
                </tr>
              </thead>
              <tbody>
                {subnets.map((s) => {
                  const i = cidrInfo(s);
                  return (
                    <tr key={format(s)} className="border-t border-border">
                      <td className="px-2 py-1">{format(s)}</td>
                      <td className="px-2 py-1">{i.firstHost}</td>
                      <td className="px-2 py-1">{i.lastHost}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollArea>
        )}

        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-semibold">Plan a VPC: subnets by size and tier</legend>
          <ul className="space-y-2">
            {st.requests.map((r, i) => (
              <li key={i} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_6rem_8rem_auto]">
                <Field label="Name">
                  {(id) => (
                    <input
                      id={id}
                      value={r.name}
                      onChange={(e) => update({ requests: st.requests.map((x, j) => (j === i ? { ...x, name: e.target.value.slice(0, 30) } : x)) })}
                      className="min-h-11 w-full rounded-lg border border-border-strong bg-bg px-2 font-mono text-sm"
                    />
                  )}
                </Field>
                <NumberField label="Hosts" value={r.hosts} min={1} max={1_000_000} onChange={(v) => update({ requests: st.requests.map((x, j) => (j === i ? { ...x, hosts: v } : x)) })} />
                <Select
                  label="Tier"
                  value={r.tier}
                  options={[
                    { value: 'public', label: 'public' },
                    { value: 'private', label: 'private' },
                    { value: 'data', label: 'data' },
                  ]}
                  onChange={(tier) => update({ requests: st.requests.map((x, j) => (j === i ? { ...x, tier } : x)) })}
                />
                <Button size="sm" variant="ghost" aria-label={`Remove ${r.name}`} onClick={() => update({ requests: st.requests.filter((_, j) => j !== i) })} icon={<Trash2 size={14} aria-hidden="true" />} />
              </li>
            ))}
          </ul>
          {st.requests.length < 10 && (
            <Button size="sm" className="mt-2" icon={<Plus size={14} aria-hidden="true" />} onClick={() => update({ requests: [...st.requests, { name: `subnet-${st.requests.length + 1}`, hosts: 30, tier: 'private' }] })}>
              Add subnet
            </Button>
          )}
          {plan?.error && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {plan.error}
            </p>
          )}
          {plan && !plan.error && (
            <ScrollArea label="Subnet plan" className="mt-2 rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-2">
                  <tr>
                    <th scope="col" className="px-2 py-1">Subnet</th>
                    <th scope="col" className="px-2 py-1">CIDR</th>
                    <th scope="col" className="px-2 py-1">Usable</th>
                    <th scope="col" className="px-2 py-1">Default route</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.allocations.map((a) => (
                    <tr key={a.name} className="border-t border-border">
                      <td className="px-2 py-1">{a.name}</td>
                      <td className="px-2 py-1 font-mono">{a.cidr}</td>
                      <td className="px-2 py-1 font-mono">{a.usable}</td>
                      <td className="px-2 py-1">{a.route}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="p-2 text-xs text-muted">{plan.freeAddresses.toLocaleString('en-US')} addresses left for growth.</p>
            </ScrollArea>
          )}
        </fieldset>
      </div>
    </WidgetFrame>
  );
}
