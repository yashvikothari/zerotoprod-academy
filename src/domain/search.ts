export interface SearchItem {
  kind: 'lesson' | 'term' | 'tool' | 'lab';
  id: string;
  title: string;
  /** Secondary fields: summary, aliases, definition, tags. */
  text: string[];
  href: string;
  meta?: string;
}

export interface SearchHit extends SearchItem {
  score: number;
}

export function normalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function fieldScore(field: string, q: string): number {
  const f = normalize(field);
  if (!f || !q) return 0;
  if (f === q) return 100;
  if (f.startsWith(q)) return 80;
  if (f.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) return 60;
  if (f.includes(q)) return 40;
  return 0;
}

/** Ranks items: exact > prefix > word-start > substring. Titles weigh more than secondary text. */
export function search(items: SearchItem[], query: string, limit = 20): SearchHit[] {
  const q = normalize(query);
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const hits: SearchHit[] = [];
  for (const item of items) {
    let total = 0;
    let all = true;
    for (const t of terms) {
      const title = fieldScore(item.title, t) * 1.5;
      const rest = Math.max(0, ...item.text.map((x) => fieldScore(x, t)));
      const best = Math.max(title, rest);
      if (best === 0) {
        all = false;
        break;
      }
      total += best;
    }
    if (all) hits.push({ ...item, score: total });
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
