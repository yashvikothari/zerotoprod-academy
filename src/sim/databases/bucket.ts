/**
 * Object storage bucket lab: versioning, delete markers, lifecycle rules and cost.
 * Semantics follow common object-store behaviour (as in S3-compatible stores). Prices are illustrative.
 */

export type Versioning = 'unversioned' | 'enabled' | 'suspended';
export type Tier = 'standard' | 'cold';

export interface ObjectVersion {
  id: string;
  sizeMb: number;
  createdDay: number;
  deleteMarker: boolean;
  tier: Tier;
  /** Day this version stopped being the current one. */
  noncurrentSince?: number;
}

export interface LifecycleRules {
  /** Permanently delete versions this many days after they become noncurrent. */
  expireNoncurrentDays: number | null;
  /** Move current versions to the cold tier after this many days. */
  coldAfterDays: number | null;
}

export interface BucketState {
  versioning: Versioning;
  day: number;
  objects: Record<string, ObjectVersion[]>;
  rules: LifecycleRules;
  nextVersion: number;
  log: { day: number; text: string; tone: 'ok' | 'warn' | 'error' }[];
}

export type BucketAction =
  | { type: 'put'; key: string; sizeMb: number }
  | { type: 'delete'; key: string }
  | { type: 'delete-version'; key: string; versionId: string }
  | { type: 'restore'; key: string; versionId: string }
  | { type: 'get'; key: string }
  | { type: 'set-versioning'; versioning: Versioning }
  | { type: 'set-rules'; rules: LifecycleRules }
  | { type: 'advance'; days: number };

/** Illustrative monthly prices per GB. */
export const PRICE_PER_GB_MONTH: Record<Tier, number> = { standard: 0.023, cold: 0.004 };

export const SEED_KEYS = [
  'catalog/hero.png',
  'catalog/price-list.csv',
  'invoices/2026-03.pdf',
] as const;

export function initBucket(versioning: Versioning = 'unversioned'): BucketState {
  const s: BucketState = {
    versioning,
    day: 0,
    objects: {},
    rules: { expireNoncurrentDays: null, coldAfterDays: null },
    nextVersion: 1,
    log: [],
  };
  const seeded = reduceBucket(
    reduceBucket(reduceBucket(s, { type: 'put', key: 'catalog/hero.png', sizeMb: 2 }), {
      type: 'put',
      key: 'catalog/price-list.csv',
      sizeMb: 1,
    }),
    {
      type: 'put',
      key: 'invoices/2026-03.pdf',
      sizeMb: 0.5,
    },
  );
  return {
    ...seeded,
    log: [{ day: 0, text: `Bucket "assets" created (${versioning}) with 3 objects.`, tone: 'ok' }],
  };
}

export function current(versions: ObjectVersion[] | undefined): ObjectVersion | undefined {
  return versions?.[versions.length - 1];
}

export function isVisible(versions: ObjectVersion[] | undefined): boolean {
  const c = current(versions);
  return !!c && !c.deleteMarker;
}

function markNoncurrent(list: ObjectVersion[], day: number): ObjectVersion[] {
  return list.map((v, i) =>
    i === list.length - 1 && v.noncurrentSince === undefined ? { ...v, noncurrentSince: day } : v,
  );
}

function withLog(s: BucketState, text: string, tone: 'ok' | 'warn' | 'error' = 'ok'): BucketState {
  return { ...s, log: [...s.log, { day: s.day, text, tone }].slice(-40) };
}

export function reduceBucket(s: BucketState, a: BucketAction): BucketState {
  switch (a.type) {
    case 'put': {
      const list = s.objects[a.key] ?? [];
      const nullId = s.versioning !== 'enabled';
      const id = nullId ? 'null' : `v${s.nextVersion}`;
      const v: ObjectVersion = {
        id,
        sizeMb: a.sizeMb,
        createdDay: s.day,
        deleteMarker: false,
        tier: 'standard',
      };
      let next: ObjectVersion[];
      if (s.versioning === 'unversioned') next = [v];
      else {
        // With versioning suspended, a new write replaces any existing "null" version.
        const kept = nullId ? list.filter((x) => x.id !== 'null') : list;
        next = [...markNoncurrent(kept, s.day), v];
      }
      const overwrote = list.length > 0 && isVisible(list);
      const lost =
        overwrote &&
        (s.versioning === 'unversioned' ||
          (nullId && list.some((x) => x.id === 'null' && !x.deleteMarker)));
      return withLog(
        {
          ...s,
          objects: { ...s.objects, [a.key]: next },
          nextVersion: nullId ? s.nextVersion : s.nextVersion + 1,
        },
        `PUT ${a.key} (${a.sizeMb} MB) -> version ${id}${lost ? '. The previous content is gone for good.' : overwrote ? '. The previous version is kept as noncurrent.' : ''}`,
        lost ? 'warn' : 'ok',
      );
    }
    case 'delete': {
      const list = s.objects[a.key];
      if (!list || !isVisible(list))
        return withLog(s, `DELETE ${a.key}: object not found (404).`, 'error');
      if (s.versioning === 'unversioned') {
        const objects = { ...s.objects };
        delete objects[a.key];
        return withLog(
          { ...s, objects },
          `DELETE ${a.key}: permanently deleted. There is nothing to recover.`,
          'warn',
        );
      }
      const id = s.versioning === 'enabled' ? `v${s.nextVersion}` : 'null';
      const kept = s.versioning === 'suspended' ? list.filter((x) => x.id !== 'null') : list;
      const marker: ObjectVersion = {
        id,
        sizeMb: 0,
        createdDay: s.day,
        deleteMarker: true,
        tier: 'standard',
      };
      return withLog(
        {
          ...s,
          objects: { ...s.objects, [a.key]: [...markNoncurrent(kept, s.day), marker] },
          nextVersion: s.versioning === 'enabled' ? s.nextVersion + 1 : s.nextVersion,
        },
        `DELETE ${a.key}: added delete marker ${id}. The object looks deleted, but older versions are still stored.`,
      );
    }
    case 'delete-version': {
      const list = s.objects[a.key];
      const target = list?.find((v) => v.id === a.versionId);
      if (!list || !target)
        return withLog(s, `DELETE ${a.key}?versionId=${a.versionId}: no such version.`, 'error');
      const rest = list.filter((v) => v !== target);
      const objects = { ...s.objects };
      if (rest.length === 0) delete objects[a.key];
      else
        objects[a.key] = rest.map((v, i) =>
          i === rest.length - 1 ? { ...v, noncurrentSince: undefined } : v,
        );
      return withLog(
        { ...s, objects },
        target.deleteMarker
          ? `Removed delete marker ${a.versionId} from ${a.key}. The previous version is current again.`
          : `Permanently deleted version ${a.versionId} of ${a.key}.`,
        target.deleteMarker ? 'ok' : 'warn',
      );
    }
    case 'restore': {
      const list = s.objects[a.key];
      const target = list?.find((v) => v.id === a.versionId && !v.deleteMarker);
      if (!target)
        return withLog(s, `Cannot restore ${a.key} ${a.versionId}: version not found.`, 'error');
      const restored = reduceBucket(s, { type: 'put', key: a.key, sizeMb: target.sizeMb });
      return withLog(
        { ...restored, log: restored.log.slice(0, -1) },
        `Recovered ${a.key} by copying version ${a.versionId} over the current one.`,
      );
    }
    case 'get': {
      const list = s.objects[a.key];
      const c = current(list);
      if (!c) return withLog(s, `GET ${a.key}: 404 Not Found.`, 'error');
      if (c.deleteMarker)
        return withLog(
          s,
          `GET ${a.key}: 404 Not Found (the current version is a delete marker).`,
          'error',
        );
      return withLog(
        s,
        `GET ${a.key}: 200 OK, version ${c.id}, ${c.sizeMb} MB${c.tier === 'cold' ? ' (cold tier: slower and charged per retrieval)' : ''}.`,
      );
    }
    case 'set-versioning': {
      if (a.versioning === 'unversioned' && s.versioning !== 'unversioned') {
        return withLog(
          s,
          'Once versioning has been enabled it can only be suspended, not turned off.',
          'error',
        );
      }
      return withLog({ ...s, versioning: a.versioning }, `Versioning set to ${a.versioning}.`);
    }
    case 'set-rules':
      return withLog({ ...s, rules: a.rules }, describeRules(a.rules));
    case 'advance': {
      let next: BucketState = { ...s, day: s.day + a.days };
      const objects: Record<string, ObjectVersion[]> = {};
      let expired = 0;
      let moved = 0;
      for (const [key, list] of Object.entries(next.objects)) {
        let kept = list.filter((v, i) => {
          const isCurrent = i === list.length - 1;
          if (isCurrent || s.rules.expireNoncurrentDays === null || v.noncurrentSince === undefined)
            return true;
          const gone = next.day - v.noncurrentSince >= s.rules.expireNoncurrentDays;
          if (gone) expired++;
          return !gone;
        });
        // A delete marker with no versions behind it is an "expired object delete marker" and is cleaned up.
        if (kept.length === 1 && kept[0]?.deleteMarker && s.rules.expireNoncurrentDays !== null)
          kept = [];
        kept = kept.map((v, i) => {
          const isCurrent = i === kept.length - 1;
          if (
            isCurrent &&
            !v.deleteMarker &&
            v.tier === 'standard' &&
            s.rules.coldAfterDays !== null &&
            next.day - v.createdDay >= s.rules.coldAfterDays
          ) {
            moved++;
            return { ...v, tier: 'cold' };
          }
          return v;
        });
        if (kept.length) objects[key] = kept;
      }
      next = { ...next, objects };
      return withLog(
        next,
        `${a.days} days passed (day ${next.day}).${expired ? ` Lifecycle expired ${expired} noncurrent version${expired === 1 ? '' : 's'}.` : ''}${moved ? ` ${moved} object${moved === 1 ? '' : 's'} moved to cold tier.` : ''}`,
        expired ? 'warn' : 'ok',
      );
    }
  }
}

function describeRules(r: LifecycleRules): string {
  const parts: string[] = [];
  if (r.expireNoncurrentDays !== null)
    parts.push(`expire noncurrent versions after ${r.expireNoncurrentDays} days`);
  if (r.coldAfterDays !== null)
    parts.push(`move current versions to cold after ${r.coldAfterDays} days`);
  return parts.length ? `Lifecycle rules: ${parts.join('; ')}.` : 'Lifecycle rules removed.';
}

export interface BucketStats {
  visibleObjects: number;
  storedVersions: number;
  storedMb: number;
  noncurrentMb: number;
  monthlyCost: number;
}

export function bucketStats(s: BucketState): BucketStats {
  let storedVersions = 0;
  let storedMb = 0;
  let noncurrentMb = 0;
  let cost = 0;
  let visibleObjects = 0;
  for (const list of Object.values(s.objects)) {
    if (isVisible(list)) visibleObjects++;
    list.forEach((v, i) => {
      if (v.deleteMarker) return;
      storedVersions++;
      storedMb += v.sizeMb;
      if (i !== list.length - 1) noncurrentMb += v.sizeMb;
      cost += (v.sizeMb / 1024) * PRICE_PER_GB_MONTH[v.tier];
    });
  }
  return { visibleObjects, storedVersions, storedMb, noncurrentMb, monthlyCost: cost };
}

/** True when `key` can be brought back: some non-marker version still exists. */
export function recoverable(s: BucketState, key: string): boolean {
  return (s.objects[key] ?? []).some((v) => !v.deleteMarker);
}
