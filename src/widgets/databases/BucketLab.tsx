import { useMemo, useState } from 'react';
import { ScrollArea } from '../../ui/ScrollArea';
import { CheckCircle2 } from 'lucide-react';
import {
  bucketStats,
  current,
  initBucket,
  recoverable,
  reduceBucket,
  SEED_KEYS,
  type BucketAction,
  type BucketState,
} from '../../sim/databases/bucket';
import { useWidgetState } from '../../hooks/useWidgetState';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { cn } from '../../ui/cn';
import type { WidgetProps } from '../types';
import { Stat } from '../common/charts';
import { Segmented, Select } from '../common/fields';
import { WidgetFrame } from '../common/WidgetFrame';
import { bucketStateSchema, DEFAULT_BUCKET_STATE, type BucketWidgetState } from './states';

export function replayBucket(w: BucketWidgetState): BucketState {
  return w.actions.reduce(reduceBucket, initBucket(w.initial));
}

const HERO = 'catalog/hero.png';

export default function BucketLab({ onInteract }: WidgetProps) {
  const [w, setW, reset] = useWidgetState<BucketWidgetState>(
    'bucket-lab',
    bucketStateSchema,
    DEFAULT_BUCKET_STATE,
  );
  const s = useMemo(() => replayBucket(w), [w]);
  const stats = bucketStats(s);
  const [key, setKey] = useState<string>(HERO);
  const act = (a: BucketAction) => {
    setW({ ...w, actions: [...w.actions, a].slice(-200) });
    onInteract();
  };
  const keys = [...new Set([...SEED_KEYS, ...Object.keys(s.objects)])];
  const versions = s.objects[key] ?? [];
  const heroDeletedOnce = w.actions.some((a) => a.type === 'delete' && a.key === HERO);
  const heroBack =
    heroDeletedOnce && !!current(s.objects[HERO]) && !current(s.objects[HERO])?.deleteMarker;
  const lastLog = s.log[s.log.length - 1];

  return (
    <WidgetFrame
      title="Bucket Lab"
      state={w}
      schema={bucketStateSchema}
      onApply={(x) => {
        setW(x);
        onInteract();
      }}
      onReset={reset}
      liveSummary={lastLog ? lastLog.text : ''}
      modelLimits={
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Versioning, delete markers, suspended versioning and lifecycle rules follow common
            S3-compatible behaviour. Providers differ in details such as minimum storage durations.
          </li>
          <li>
            Prices are illustrative (0.023 and 0.004 per GB-month), not any provider&apos;s price
            list. Retrieval and request fees are ignored.
          </li>
          <li>Object Lock, replication and MFA delete are not modelled.</li>
        </ul>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <Segmented
            label="Start the bucket as"
            value={w.initial}
            options={[
              { value: 'unversioned', label: 'Unversioned' },
              { value: 'enabled', label: 'Versioning enabled' },
            ]}
            onChange={(initial) => {
              setW({ initial, actions: [] });
              onInteract();
            }}
          />
          <Segmented
            label="Versioning now"
            value={s.versioning}
            options={[
              { value: 'unversioned', label: 'Off' },
              { value: 'enabled', label: 'Enabled' },
              { value: 'suspended', label: 'Suspended' },
            ]}
            onChange={(versioning) => act({ type: 'set-versioning', versioning })}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
          <Select
            label="Object"
            value={key}
            options={keys.map((k) => ({ value: k, label: k }))}
            onChange={setKey}
          />
          <div className="flex flex-wrap items-end gap-2">
            <Button
              size="sm"
              onClick={() => act({ type: 'put', key, sizeMb: key.endsWith('.png') ? 3 : 1 })}
            >
              Upload new content
            </Button>
            <Button size="sm" variant="danger" onClick={() => act({ type: 'delete', key })}>
              Delete
            </Button>
            <Button size="sm" onClick={() => act({ type: 'get', key })}>
              Download
            </Button>
          </div>
        </div>

        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-sm font-semibold">
            Version stack for <code>{key}</code>{' '}
            <span className="font-normal text-muted">(newest on top)</span>
          </p>
          {versions.length === 0 && (
            <p className="text-sm text-muted">Nothing stored under this key.</p>
          )}
          <ol className="space-y-1">
            {[...versions].reverse().map((v, i) => (
              <li
                key={`${v.id}-${i}`}
                className={cn(
                  'flex flex-wrap items-center gap-2 rounded-md border px-2 py-1 text-sm',
                  i === 0 ? 'border-accent' : 'border-border',
                )}
              >
                <code className="w-12">{v.id}</code>
                {v.deleteMarker ? (
                  <Badge tone="danger">delete marker</Badge>
                ) : (
                  <span className="font-mono text-xs">{v.sizeMb} MB</span>
                )}
                {i === 0 ? <Badge tone="accent">current</Badge> : <Badge>noncurrent</Badge>}
                {v.tier === 'cold' && <Badge tone="warning">cold tier</Badge>}
                <span className="text-xs text-muted">day {v.createdDay}</span>
                <span className="ml-auto flex gap-1">
                  {!v.deleteMarker && i > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => act({ type: 'restore', key, versionId: v.id })}
                    >
                      Restore this
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => act({ type: 'delete-version', key, versionId: v.id })}
                    aria-label={`Permanently delete version ${v.id}`}
                  >
                    {v.deleteMarker ? 'Remove marker' : 'Delete version'}
                  </Button>
                </span>
              </li>
            ))}
          </ol>
          {versions.length > 0 && !recoverable(s, key) && (
            <p className="mt-2 text-sm text-danger">
              No data versions left: this object cannot be recovered.
            </p>
          )}
        </div>

        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-semibold">Lifecycle rules</legend>
          <div className="flex flex-wrap items-end gap-3">
            <Select
              label="Expire noncurrent versions after"
              value={String(s.rules.expireNoncurrentDays ?? 'never')}
              options={[
                { value: 'never', label: 'never' },
                { value: '1', label: '1 day' },
                { value: '30', label: '30 days' },
                { value: '90', label: '90 days' },
              ]}
              onChange={(v) =>
                act({
                  type: 'set-rules',
                  rules: { ...s.rules, expireNoncurrentDays: v === 'never' ? null : Number(v) },
                })
              }
            />
            <Select
              label="Move to cold tier after"
              value={String(s.rules.coldAfterDays ?? 'never')}
              options={[
                { value: 'never', label: 'never' },
                { value: '30', label: '30 days' },
                { value: '90', label: '90 days' },
              ]}
              onChange={(v) =>
                act({
                  type: 'set-rules',
                  rules: { ...s.rules, coldAfterDays: v === 'never' ? null : Number(v) },
                })
              }
            />
            <Button size="sm" onClick={() => act({ type: 'advance', days: 1 })}>
              +1 day
            </Button>
            <Button size="sm" onClick={() => act({ type: 'advance', days: 30 })}>
              +30 days
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted">Today is day {s.day}.</p>
        </fieldset>

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Visible objects" value={stats.visibleObjects} />
          <Stat label="Stored versions" value={stats.storedVersions} />
          <Stat label="Noncurrent data" value={`${stats.noncurrentMb.toFixed(1)} MB`} />
          <Stat
            label="Storage per month (illustrative)"
            value={`$${stats.monthlyCost.toFixed(5)}`}
          />
        </dl>

        {heroBack && (
          <p className="flex items-center gap-2 rounded-lg border border-success p-2 text-sm text-success">
            <CheckCircle2 size={16} aria-hidden="true" /> You deleted {HERO} and got it back.
          </p>
        )}

        <div>
          <p className="mb-1 text-sm font-semibold">Activity</p>
          <ScrollArea label="Bucket activity log" className="max-h-48 rounded-lg bg-bg p-2">
            <ol className="space-y-0.5 font-mono text-xs">
              {[...s.log].reverse().map((l, i) => (
                <li
                  key={i}
                  className={
                    l.tone === 'error'
                      ? 'text-danger'
                      : l.tone === 'warn'
                        ? 'text-warning'
                        : 'text-muted'
                  }
                >
                  day {l.day}: {l.text}
                </li>
              ))}
            </ol>
          </ScrollArea>
        </div>
      </div>
    </WidgetFrame>
  );
}
