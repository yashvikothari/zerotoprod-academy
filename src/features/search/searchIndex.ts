import { GLOSSARY, TRACKS } from '../../content/registry';
import { TIER_LABEL } from '../../content/schema';
import type { SearchItem } from '../../domain/search';
import { liveTools } from '../tools/toolList';
import { LAB_SUMMARIES } from '../../content/labs/summaries';

let cache: SearchItem[] | null = null;

export function searchItems(): SearchItem[] {
  if (cache) return cache;
  const items: SearchItem[] = [];
  for (const t of TRACKS) {
    if (t.status !== 'available') continue;
    for (const l of t.lessonIndex) {
      items.push({
        kind: 'lesson',
        id: `${t.id}/${l.id}`,
        title: l.title,
        text: [l.summary, ...l.tags],
        href: `/tracks/${t.id}/${l.id}`,
        meta: `${t.shortTitle} · ${TIER_LABEL[l.tier]}`,
      });
    }
  }
  for (const term of GLOSSARY) {
    items.push({
      kind: 'term',
      id: term.id,
      title: term.term,
      text: [...term.aliases, term.definition],
      href: `/glossary/${term.id}`,
      meta: 'Glossary',
    });
  }
  for (const w of liveTools()) {
    items.push({
      kind: 'tool',
      id: w.id,
      title: w.title,
      text: [w.description],
      href: `/tools/${w.id}`,
      meta: 'Tool',
    });
  }
  for (const lab of LAB_SUMMARIES) {
    items.push({
      kind: 'lab',
      id: lab.id,
      title: `Lab ${lab.letter}: ${lab.title}`,
      text: [lab.summary, ...lab.symptoms],
      href: `/labs/${lab.id}`,
      meta: `Mini-lab · Stage ${lab.stage}`,
    });
  }
  cache = items;
  return items;
}
