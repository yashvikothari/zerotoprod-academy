/** Browser-local calendar date as YYYY-MM-DD. */
export function localDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toUtcDay(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000;
}

/** Whole calendar days from `a` to `b` (b - a). DST-safe because it compares dates, not instants. */
export function dayDiff(a: string, b: string): number {
  return Math.round(toUtcDay(b) - toUtcDay(a));
}

/** The `count` local dates ending today, oldest first. */
export function lastNDates(count: number, today: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    out.push(localDate(d));
  }
  return out;
}
