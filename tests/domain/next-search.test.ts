import { describe, expect, it } from 'vitest';
import { TRACKS } from '../../src/content/registry';
import { START_FROM_ZERO } from '../../src/content/path';
import { nextLesson } from '../../src/domain/nextLesson';
import { search, type SearchItem } from '../../src/domain/search';

describe('nextLesson', () => {
  it('returns the first incomplete path lesson', () => {
    const r = nextLesson(START_FROM_ZERO, TRACKS, {});
    expect(r.kind).toBe('lesson');
    if (r.kind === 'lesson') expect(r.position).toBe(1);
  });
  it('skips planned placeholders and reports all-done', () => {
    const progress = Object.fromEntries(
      START_FROM_ZERO.flatMap((e) =>
        'ref' in e
          ? [[e.ref, { widgetUsed: true, completedAt: 'x', updatedAt: 'x', quiz: {} }]]
          : [],
      ),
    );
    expect(nextLesson(START_FROM_ZERO, TRACKS, progress).kind).toBe('all-done');
  });
});

describe('search', () => {
  const items: SearchItem[] = [
    { kind: 'term', id: 'a', title: 'Seq Scan', text: ['reads every page'], href: '/a' },
    { kind: 'term', id: 'b', title: 'Index Scan', text: ['walks a b-tree'], href: '/b' },
    { kind: 'lesson', id: 'c', title: 'Indexes & Query Plans', text: ['explain'], href: '/c' },
  ];
  it('ranks title prefix matches first', () => {
    expect(search(items, 'index').map((h) => h.id)).toEqual(['b', 'c']);
  });
  it('requires every word to match', () => {
    expect(search(items, 'scan every').map((h) => h.id)).toEqual(['a']);
  });
  it('is accent- and case-insensitive and ignores empty queries', () => {
    expect(search(items, 'SÉQ').map((h) => h.id)).toEqual(['a']);
    expect(search(items, '   ')).toEqual([]);
  });
});
