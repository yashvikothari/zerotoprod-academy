import { describe, expect, it } from 'vitest';
import {
  bucketStats,
  current,
  initBucket,
  recoverable,
  reduceBucket,
  type BucketAction,
  type BucketState,
} from '../../src/sim/databases/bucket';

const apply = (s: BucketState, ...actions: BucketAction[]) => actions.reduce(reduceBucket, s);
const HERO = 'catalog/hero.png';

describe('bucket lab', () => {
  it('deletes permanently without versioning', () => {
    const s = apply(initBucket('unversioned'), { type: 'delete', key: HERO });
    expect(s.objects[HERO]).toBeUndefined();
    expect(recoverable(s, HERO)).toBe(false);
  });

  it('overwrites in place without versioning', () => {
    const s = apply(initBucket('unversioned'), { type: 'put', key: HERO, sizeMb: 3 });
    expect(s.objects[HERO]).toHaveLength(1);
    expect(s.log.at(-1)?.tone).toBe('warn');
  });

  it('adds a delete marker with versioning and can recover', () => {
    let s = apply(
      initBucket('enabled'),
      { type: 'put', key: HERO, sizeMb: 3 },
      { type: 'delete', key: HERO },
    );
    expect(current(s.objects[HERO])?.deleteMarker).toBe(true);
    expect(s.objects[HERO]).toHaveLength(3);
    s = apply(s, { type: 'get', key: HERO });
    expect(s.log.at(-1)?.text).toMatch(/404/);
    const marker = current(s.objects[HERO])!;
    s = apply(s, { type: 'delete-version', key: HERO, versionId: marker.id });
    expect(current(s.objects[HERO])).toMatchObject({ deleteMarker: false, sizeMb: 3 });
  });

  it('restores an older version by copying it on top', () => {
    const s = apply(
      initBucket('enabled'),
      { type: 'put', key: HERO, sizeMb: 3 },
      { type: 'restore', key: HERO, versionId: 'v1' },
    );
    expect(current(s.objects[HERO])?.sizeMb).toBe(2);
    expect(s.objects[HERO]).toHaveLength(3);
  });

  it('cannot turn versioning off once enabled, only suspend it', () => {
    let s = apply(initBucket('enabled'), { type: 'set-versioning', versioning: 'unversioned' });
    expect(s.versioning).toBe('enabled');
    s = apply(
      s,
      { type: 'set-versioning', versioning: 'suspended' },
      { type: 'put', key: HERO, sizeMb: 5 },
      { type: 'put', key: HERO, sizeMb: 6 },
    );
    expect(s.objects[HERO]?.filter((v) => v.id === 'null')).toHaveLength(1);
    expect(s.objects[HERO]?.some((v) => v.id === 'v1')).toBe(true);
  });

  it('expires noncurrent versions and orphan delete markers with lifecycle rules', () => {
    let s = apply(
      initBucket('enabled'),
      { type: 'set-rules', rules: { expireNoncurrentDays: 30, coldAfterDays: null } },
      { type: 'delete', key: HERO },
      { type: 'advance', days: 29 },
    );
    expect(recoverable(s, HERO)).toBe(true);
    s = apply(s, { type: 'advance', days: 1 });
    expect(s.objects[HERO]).toBeUndefined();
  });

  it('moves old objects to the cold tier and prices them lower', () => {
    const before = bucketStats(initBucket('enabled'));
    const s = apply(
      initBucket('enabled'),
      { type: 'set-rules', rules: { expireNoncurrentDays: null, coldAfterDays: 30 } },
      { type: 'advance', days: 30 },
    );
    expect(current(s.objects[HERO])?.tier).toBe('cold');
    expect(bucketStats(s).monthlyCost).toBeLessThan(before.monthlyCost);
  });
});
