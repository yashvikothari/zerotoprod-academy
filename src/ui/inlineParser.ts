export type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'term'; id: string; label: string };

const TOKEN_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[\[[a-z0-9-]+(?:\|[^\]]+)?\]\])/g;

/** Parses the tiny inline grammar used in lesson text. Never produces HTML. */
export function parseInline(text: string): InlineToken[] {
  const out: InlineToken[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ kind: 'text', value: text.slice(last, idx) });
    const t = m[0];
    if (t.startsWith('**')) out.push({ kind: 'bold', value: t.slice(2, -2) });
    else if (t.startsWith('`')) out.push({ kind: 'code', value: t.slice(1, -1) });
    else {
      const [id, label] = t.slice(2, -2).split('|') as [string, string | undefined];
      out.push({ kind: 'term', id, label: label ?? '' });
    }
    last = idx + t.length;
  }
  if (last < text.length) out.push({ kind: 'text', value: text.slice(last) });
  return out;
}

/** Glossary term ids referenced by [[...]] in a string. */
export function termRefs(text: string): string[] {
  return parseInline(text).flatMap((t) => (t.kind === 'term' ? [t.id] : []));
}
