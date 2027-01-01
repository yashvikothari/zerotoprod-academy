import { describe, expect, it } from 'vitest';
import { GLOSSARY, TRACKS, loadTrackLessons } from '../../src/content/registry';
import { START_FROM_ZERO } from '../../src/content/path';
import {
  glossaryTermSchema,
  lessonRef,
  lessonSchema,
  lessonSummarySchema,
  type Block,
  type LessonSummary,
  type Lesson,
  type Question,
} from '../../src/content/schema';
import { termRefs } from '../../src/ui/inlineParser';
import { WIDGETS } from '../../src/widgets/registry';
import { CUSTOM_DIAGRAMS } from '../../src/diagrams/Diagram';
import { DRILLS } from '../../src/content/labs';
import { LAB_SUMMARIES } from '../../src/content/labs/summaries';
import { STAGES, SYMPTOMS } from '../../src/content/stages';
import { EXAM_QUESTIONS } from '../../src/content/exam';
import { TRACK_IDS, SYMPTOM_IDS } from '../../src/content/schema';

async function allLessons(): Promise<Lesson[]> {
  const lists = await Promise.all(
    TRACKS.flatMap((t) => (t.status === 'available' ? [loadTrackLessons(t)] : [])),
  );
  return lists.flat();
}

function blockText(b: Block): string[] {
  switch (b.type) {
    case 'p':
      return [b.text];
    case 'list':
      return b.items;
    case 'callout':
      return [b.text];
    case 'table':
      return b.rows.flat();
    case 'code':
      return [];
  }
}

function lessonInlineStrings(l: Lesson): string[] {
  const blocks: Block[] = [
    ...l.mentalModel.body,
    ...l.widget.intro,
    ...l.trap.scenario,
    ...l.trap.symptom,
    ...l.trap.rootCause,
    ...l.trap.fix,
    ...l.trap.prevention,
    ...l.quickCheck.flatMap((q: Question) => [...q.prompt, ...q.explanation]),
  ];
  const options = l.quickCheck.flatMap((q) =>
    q.type === 'single' || q.type === 'multi'
      ? q.options.map((o) => o.text)
      : q.type === 'order'
        ? q.items.map((o) => o.text)
        : [],
  );
  return [...blocks.flatMap(blockText), ...options];
}

describe('content contract', () => {
  it('defines all six tracks in order with unique ids', () => {
    expect(TRACKS.map((t) => t.order)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(TRACKS.map((t) => t.id)).size).toBe(6);
  });

  it('planned tracks have an outline and a sprint', () => {
    for (const t of TRACKS) {
      if (t.status !== 'planned') continue;
      expect(t.outline.length).toBeGreaterThan(0);
      expect([2, 3]).toContain(t.plannedSprint);
      for (const l of t.outline) {
        expect(lessonSummarySchema.safeParse(l).success).toBe(true);
        expect(l.trackId).toBe(t.id);
      }
    }
  });

  it('every lesson follows the 5-part contract (schema)', async () => {
    for (const l of await allLessons()) {
      const r = lessonSchema.safeParse(l);
      expect(r.success, `${l.id}: ${r.success ? '' : JSON.stringify(r.error.issues[0])}`).toBe(
        true,
      );
    }
  });

  it('every question has exactly 3 hints and a valid answer key', async () => {
    for (const l of await allLessons()) {
      expect(l.quickCheck.length).toBeGreaterThanOrEqual(3);
      for (const q of l.quickCheck) {
        expect(q.hints, `${l.id}/${q.id}`).toHaveLength(3);
        if (q.type === 'single') expect(q.options.map((o) => o.id)).toContain(q.correct);
        if (q.type === 'multi')
          for (const c of q.correct) expect(q.options.map((o) => o.id)).toContain(c);
        if (q.type === 'order') {
          expect([...q.correctOrder].sort()).toEqual(q.items.map((i) => i.id).sort());
          expect(q.items.map((i) => i.id)).not.toEqual(q.correctOrder);
        }
      }
    }
  });

  it('summaries match their full lessons', async () => {
    const lessons = await allLessons();
    for (const t of TRACKS) {
      if (t.status !== 'available') continue;
      for (const s of t.lessonIndex) {
        const full = lessons.find((l) => l.id === s.id && l.trackId === t.id);
        expect(full, `${t.id}/${s.id} has a full lesson`).toBeDefined();
        expect(full?.tier).toBe(s.tier);
        expect(full?.questionCount).toBe(full?.quickCheck.length);
        expect(s.questionCount).toBe(full?.quickCheck.length);
      }
      const loaded = lessons.filter((l) => l.trackId === t.id).map((l) => l.id);
      expect(loaded.sort()).toEqual(t.lessonIndex.map((l) => l.id).sort());
    }
  });

  it('uses unique lesson, question, term and widget ids', async () => {
    const lessons = await allLessons();
    const allLessonIds = TRACKS.flatMap((t) =>
      (t.status === 'available' ? t.lessonIndex : t.outline).map((l) => l.id),
    );
    expect(new Set(allLessonIds).size).toBe(allLessonIds.length);
    for (const l of lessons) {
      const qids = l.quickCheck.map((q) => q.id);
      expect(new Set(qids).size).toBe(qids.length);
    }
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length);
    expect(new Set(WIDGETS.map((w) => w.id)).size).toBe(WIDGETS.length);
  });

  it('every lesson widget exists in the registry and points back at its lesson', async () => {
    for (const l of await allLessons()) {
      const w = WIDGETS.find((x) => x.id === l.widget.widgetId);
      expect(w, `${l.id} widget ${l.widget.widgetId}`).toBeDefined();
      expect(w?.lessonRef).toBe(lessonRef(l.trackId, l.id));
      expect(w?.stateSchema.safeParse(w.defaultState).success).toBe(true);
    }
  });

  it('glossary references resolve and definitions are two sentences or fewer', async () => {
    const ids = new Set(GLOSSARY.map((g) => g.id));
    for (const g of GLOSSARY) {
      expect(glossaryTermSchema.safeParse(g).success, g.id).toBe(true);
      const sentences = g.definition.split(/[.!?](?=\s|$)/).filter((s) => s.trim()).length;
      expect(sentences, `${g.id} definition`).toBeLessThanOrEqual(2);
      for (const r of g.related) expect(ids.has(r), `${g.id} related ${r}`).toBe(true);
    }
    for (const l of await allLessons()) {
      for (const t of l.glossaryTerms)
        expect(ids.has(t), `${l.id} teaches unknown term ${t}`).toBe(true);
      for (const s of lessonInlineStrings(l)) {
        for (const t of termRefs(s))
          expect(ids.has(t), `${l.id} links unknown term ${t}`).toBe(true);
      }
    }
  });

  it('custom diagrams are registered', async () => {
    for (const l of await allLessons()) {
      if (l.diagram.kind === 'custom')
        expect(CUSTOM_DIAGRAMS[l.diagram.componentId], `${l.id} diagram`).toBeDefined();
    }
  });

  it('every glossary term is taught by at least one lesson', async () => {
    const taught = new Set((await allLessons()).flatMap((l) => l.glossaryTerms));
    expect(GLOSSARY.filter((g) => !taught.has(g.id)).map((g) => g.id)).toEqual([]);
  });

  it('flow diagrams only connect nodes that exist', async () => {
    for (const l of await allLessons()) {
      if (l.diagram.kind !== 'flow') continue;
      const ids = new Set(l.diagram.nodes.map((n) => n.id));
      for (const e of l.diagram.edges) {
        expect(ids.has(e.from) && ids.has(e.to), `${l.id} edge ${e.from}->${e.to}`).toBe(true);
      }
    }
  });
});

describe('learning path', () => {
  const available = new Map<string, LessonSummary>(
    TRACKS.flatMap((t) =>
      t.status === 'available' ? t.lessonIndex.map((l) => [lessonRef(t.id, l.id), l] as const) : [],
    ),
  );

  it('references only existing lessons and planned tracks', () => {
    for (const e of START_FROM_ZERO) {
      if ('ref' in e) expect(available.has(e.ref), e.ref).toBe(true);
      else expect(TRACKS.find((t) => t.id === e.plannedTrack)?.status).toBe('planned');
    }
  });

  it('includes every available lesson exactly once', () => {
    const refs = START_FROM_ZERO.flatMap((e) => ('ref' in e ? [e.ref] : []));
    expect(new Set(refs).size).toBe(refs.length);
    expect([...available.keys()].sort()).toEqual([...refs].sort());
  });

  it('places every lesson after its prerequisites, with known ids and no cycles', () => {
    const order: string[] = START_FROM_ZERO.flatMap((e) => ('ref' in e ? [e.ref] : []));
    for (const [ref, l] of available) {
      for (const p of l.prerequisites) {
        expect(available.has(p), `${ref} prerequisite ${p} exists`).toBe(true);
        expect(order.indexOf(p), `${p} before ${ref}`).toBeLessThan(order.indexOf(ref));
      }
    }
    // Cycle check via DFS.
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (ref: string): void => {
      if (state.get(ref) === 'done') return;
      expect(state.get(ref), `cycle at ${ref}`).not.toBe('visiting');
      state.set(ref, 'visiting');
      for (const p of available.get(ref)?.prerequisites ?? []) visit(p);
      state.set(ref, 'done');
    };
    for (const ref of available.keys()) visit(ref);
  });
});

describe('stage ladder', () => {
  const available = new Map<string, LessonSummary>(
    TRACKS.flatMap((t) =>
      t.status === 'available' ? t.lessonIndex.map((l) => [lessonRef(t.id, l.id), l] as const) : [],
    ),
  );
  const order = START_FROM_ZERO.flatMap((e) => ('ref' in e ? [e.ref] : []));

  it('defines six stages and labels for every symptom', () => {
    expect(STAGES.map((s) => s.stage)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(SYMPTOMS.map((s) => s.id).sort()).toEqual([...SYMPTOM_IDS].sort());
  });

  it('never places a prerequisite in a later stage than the lesson that needs it', () => {
    for (const [ref, l] of available)
      for (const p of l.prerequisites)
        expect(available.get(p)!.stage, `${p} stage <= ${ref} stage`).toBeLessThanOrEqual(l.stage);
  });

  it('orders the Start from Zero path by stage, never going backwards', () => {
    const stages = order.map((r) => available.get(r)!.stage);
    expect(stages).toEqual([...stages].sort((a, b) => a - b));
    for (const s of STAGES) expect(stages, `stage ${s.stage} has lessons`).toContain(s.stage);
  });

  it('every widget points at an existing lesson', () => {
    for (const w of WIDGETS) expect(available.has(w.lessonRef), `${w.id} -> ${w.lessonRef}`).toBe(true);
  });
});

describe('production mini-labs', () => {
  it('lists only mini-lab drills, A to E', () => {
    expect(DRILLS.filter((d) => d.miniLab).map((d) => d.id).sort()).toEqual(LAB_SUMMARIES.map((l) => l.id).sort());
  });

  it('lists labs A to E in sync with their drill scenarios', () => {
    expect(LAB_SUMMARIES.map((l) => l.letter)).toEqual(['A', 'B', 'C', 'D', 'E']);
    for (const lab of LAB_SUMMARIES) {
      const d = DRILLS.find((x) => x.id === lab.id);
      expect(d, lab.id).toBeDefined();
      expect(d?.title).toBe(lab.title);
      expect(d?.stage).toBe(lab.stage);
      expect(d?.symptoms).toEqual(lab.symptoms);
      expect(d?.trackId).toBe(lab.trackId);
      expect(d?.miniLab).toBe(true);
      expect(WIDGETS.find((w) => w.id === lab.id), `${lab.id} widget`).toBeDefined();
      expect([5, 6]).toContain(lab.stage);
    }
  });

  it('every drill has goals, traps, 3-tier hints and a first-principles takeaway', () => {
    for (const d of DRILLS) {
      expect(d.goals.length, d.id).toBeGreaterThan(0);
      expect(d.actions.some((a) => a.kind === 'trap'), `${d.id} traps`).toBe(true);
      expect(d.hints, `${d.id} hints`).toHaveLength(3);
      expect(d.takeaway.options.some((o) => o.id === d.takeaway.correct), d.id).toBe(true);
    }
  });
});

describe('readiness exam', () => {
  it('has 18 to 24 scenario questions covering all six tracks evenly', () => {
    expect(EXAM_QUESTIONS.length).toBeGreaterThanOrEqual(18);
    expect(EXAM_QUESTIONS.length).toBeLessThanOrEqual(24);
    expect(new Set(EXAM_QUESTIONS.map((q) => q.id)).size).toBe(EXAM_QUESTIONS.length);
    for (const t of TRACK_IDS)
      expect(EXAM_QUESTIONS.filter((q) => q.trackId === t).length, t).toBeGreaterThanOrEqual(3);
  });

  it('every question has a valid answer and links to a real lesson or lab', () => {
    const refs = new Set(TRACKS.flatMap((t) => (t.status === 'available' ? t.lessonIndex.map((l) => lessonRef(t.id, l.id)) : [])));
    for (const q of EXAM_QUESTIONS) {
      expect(q.options.some((o) => o.id === q.correct), q.id).toBe(true);
      expect(refs.has(q.study), `${q.id} study ${q.study}`).toBe(true);
      if (q.labId) expect(LAB_SUMMARIES.some((l) => l.id === q.labId), q.id).toBe(true);
    }
  });
});
