import { describe, expect, it } from 'vitest';
import { parseInline, termRefs } from '../../src/ui/inlineParser';

describe('inline parser', () => {
  it('parses bold, code and term links', () => {
    expect(parseInline('A **b** `c` [[seq-scan]] [[index-scan|scan]] d')).toEqual([
      { kind: 'text', value: 'A ' },
      { kind: 'bold', value: 'b' },
      { kind: 'text', value: ' ' },
      { kind: 'code', value: 'c' },
      { kind: 'text', value: ' ' },
      { kind: 'term', id: 'seq-scan', label: '' },
      { kind: 'text', value: ' ' },
      { kind: 'term', id: 'index-scan', label: 'scan' },
      { kind: 'text', value: ' d' },
    ]);
  });
  it('never treats HTML specially', () => {
    expect(parseInline('<img src=x onerror=alert(1)>')).toEqual([
      { kind: 'text', value: '<img src=x onerror=alert(1)>' },
    ]);
  });
  it('extracts term ids', () => {
    expect(termRefs('[[a-b]] and [[c|C]]')).toEqual(['a-b', 'c']);
  });
});
