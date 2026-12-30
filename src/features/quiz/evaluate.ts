import type { Question } from '../../content/schema';

export type Answer =
  | { type: 'single'; value: string | null }
  | { type: 'multi'; value: string[] }
  | { type: 'order'; value: string[] }
  | { type: 'numeric'; value: string };

export function initialAnswer(q: Question): Answer {
  switch (q.type) {
    case 'single':
      return { type: 'single', value: null };
    case 'multi':
      return { type: 'multi', value: [] };
    case 'order':
      return { type: 'order', value: q.items.map((i) => i.id) };
    case 'numeric':
      return { type: 'numeric', value: '' };
  }
}

export function parseNumber(text: string): number | null {
  const cleaned = text.replace(/[\s,_]/g, '');
  if (!/^-?\d*\.?\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function isAnswerComplete(a: Answer): boolean {
  switch (a.type) {
    case 'single':
      return a.value !== null;
    case 'multi':
      return a.value.length > 0;
    case 'order':
      return true;
    case 'numeric':
      return parseNumber(a.value) !== null;
  }
}

export function isCorrect(q: Question, a: Answer): boolean {
  if (q.type === 'single' && a.type === 'single') return a.value === q.correct;
  if (q.type === 'multi' && a.type === 'multi') {
    const want = new Set(q.correct);
    return a.value.length === want.size && a.value.every((v) => want.has(v));
  }
  if (q.type === 'order' && a.type === 'order') {
    return (
      a.value.length === q.correctOrder.length && a.value.every((v, i) => v === q.correctOrder[i])
    );
  }
  if (q.type === 'numeric' && a.type === 'numeric') {
    const n = parseNumber(a.value);
    return n !== null && Math.abs(n - q.answer) <= q.tolerance;
  }
  return false;
}
