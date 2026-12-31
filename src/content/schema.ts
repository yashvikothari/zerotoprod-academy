/**
 * Content schema for ZeroToProd Academy.
 * Content is data: adding a track or lesson means adding modules that satisfy these types.
 * Zod schemas mirror the TypeScript types and are used by the content test suite.
 */
import { z } from 'zod';

export const TRACK_IDS = [
  'databases',
  'devops',
  'cloud-ops',
  'devsecops',
  'cloud-security',
  'sre',
] as const;
export type TrackId = (typeof TRACK_IDS)[number];

export const TIERS = ['beginner', 'intermediate', 'production'] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABEL: Record<Tier, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  production: 'Production-Ready',
};

/** The six rungs of the "Start from Zero" ladder. */
export const STAGE_NUMBERS = [1, 2, 3, 4, 5, 6] as const;
export type StageNumber = (typeof STAGE_NUMBERS)[number];

/** Symptoms a learner can jump from ("my pod keeps restarting") to the lessons and labs that explain them. */
export const SYMPTOM_IDS = [
  'pod-oom-restarts',
  'db-locks',
  '502-tls',
  'config-reverted',
  'cost-leak',
  'slo-timeout',
  'secret-leak',
  'bad-deploy',
] as const;
export type SymptomId = (typeof SYMPTOM_IDS)[number];

/** `${trackId}/${lessonId}`, for example `databases/indexes-query-plans`. */
export type LessonRef = `${TrackId}/${string}`;

export function lessonRef(trackId: TrackId, lessonId: string): LessonRef {
  return `${trackId}/${lessonId}`;
}

export function parseLessonRef(ref: string): { trackId: string; lessonId: string } | null {
  const i = ref.indexOf('/');
  if (i <= 0 || i === ref.length - 1) return null;
  return { trackId: ref.slice(0, i), lessonId: ref.slice(i + 1) };
}

export type IconName = 'database' | 'rocket' | 'cloud' | 'shield-check' | 'lock' | 'activity';

/* ---------- Rich text ---------- */

/** Inline text supports **bold**, `code`, and [[term-id]] or [[term-id|shown text]] glossary links. */
export type Inline = string;

export type CodeLang = 'bash' | 'sql' | 'yaml' | 'dockerfile' | 'text' | 'ini' | 'json';

export type Block =
  | { type: 'p'; text: Inline }
  | { type: 'list'; ordered?: boolean; items: Inline[] }
  | { type: 'code'; lang: CodeLang; code: string; caption?: string; destructive?: boolean }
  | { type: 'callout'; tone: 'info' | 'warn' | 'success'; title?: string; text: Inline }
  | { type: 'table'; headers: string[]; rows: Inline[][] };

/* ---------- Diagrams ---------- */

export interface FlowNode {
  id: string;
  label: string;
  sublabel?: string;
  row: number;
  col: number;
  kind?: 'actor' | 'service' | 'process' | 'data' | 'decision';
}

export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
  /** Step number for the "play" walkthrough. */
  step?: number;
}

export interface FlowStep {
  step: number;
  text: string;
}

export type DiagramSpec = { title: string; description: string } & (
  | { kind: 'flow'; nodes: FlowNode[]; edges: FlowEdge[]; steps?: FlowStep[] }
  | { kind: 'custom'; componentId: string }
);

/* ---------- Questions ---------- */

export interface Option {
  id: string;
  text: Inline;
}

/** Exactly three hints: Tier 1 nudge, Tier 2 concept, Tier 3 near-answer. */
export type Hints = readonly [nudge: string, concept: string, nearAnswer: string];

interface QuestionBase {
  id: string;
  prompt: Block[];
  hints: Hints;
  explanation: Block[];
}

export type Question = QuestionBase &
  (
    | { type: 'single'; options: Option[]; correct: string }
    | { type: 'multi'; options: Option[]; correct: string[] }
    | { type: 'order'; items: Option[]; correctOrder: string[] }
    | { type: 'numeric'; unit?: string; answer: number; tolerance: number }
  );

/* ---------- Lessons and tracks ---------- */

export interface LessonSummary {
  id: string;
  trackId: TrackId;
  title: string;
  summary: string;
  tier: Tier;
  minutes: number;
  tags: string[];
  prerequisites: LessonRef[];
  questionCount: number;
  /** Position on the Start from Zero ladder. Prerequisites must sit in the same or an earlier stage. */
  stage: StageNumber;
  /** Symptoms this lesson helps diagnose, for the Symptom Quick-Jump filter. */
  symptoms: SymptomId[];
}

export interface Lesson extends LessonSummary {
  mentalModel: { headline: string; body: Block[] };
  diagram: DiagramSpec;
  widget: { widgetId: string; intro: Block[]; tasks: string[] };
  trap: {
    title: string;
    scenario: Block[];
    symptom: Block[];
    rootCause: Block[];
    fix: Block[];
    prevention: Block[];
  };
  quickCheck: Question[];
  glossaryTerms: string[];
}

export interface TrackMeta {
  id: TrackId;
  order: number;
  title: string;
  shortTitle: string;
  description: string;
  icon: IconName;
}

export type AvailableTrack = TrackMeta & {
  status: 'available';
  lessonIndex: LessonSummary[];
  loadLessons: () => Promise<Lesson[]>;
};

export type PlannedTrack = TrackMeta & {
  status: 'planned';
  plannedSprint: 2 | 3;
  outline: LessonSummary[];
};

export type TrackDefinition = AvailableTrack | PlannedTrack;

export interface GlossaryTerm {
  id: string;
  term: string;
  aliases: string[];
  trackIds: TrackId[];
  definition: string;
  example?: string;
  related: string[];
}

export type PathEntry = { ref: LessonRef } | { plannedTrack: TrackId };

/* ---------- Zod mirrors (used by content tests) ---------- */

const nonEmpty = z.string().trim().min(1);
const blockSchema: z.ZodType<Block> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('p'), text: nonEmpty }),
  z.object({
    type: z.literal('list'),
    ordered: z.boolean().optional(),
    items: z.array(nonEmpty).min(1),
  }),
  z.object({
    type: z.literal('code'),
    lang: z.enum(['bash', 'sql', 'yaml', 'dockerfile', 'text', 'ini', 'json']),
    code: nonEmpty,
    caption: z.string().optional(),
    destructive: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('callout'),
    tone: z.enum(['info', 'warn', 'success']),
    title: z.string().optional(),
    text: nonEmpty,
  }),
  z.object({
    type: z.literal('table'),
    headers: z.array(nonEmpty).min(1),
    rows: z.array(z.array(z.string())).min(1),
  }),
]);
const blocks = z.array(blockSchema).min(1);

const optionSchema = z.object({ id: nonEmpty, text: nonEmpty });
const hintsSchema = z.tuple([nonEmpty, nonEmpty, nonEmpty]);
const questionBase = { id: nonEmpty, prompt: blocks, hints: hintsSchema, explanation: blocks };

export const questionSchema = z.discriminatedUnion('type', [
  z.object({
    ...questionBase,
    type: z.literal('single'),
    options: z.array(optionSchema).min(2),
    correct: nonEmpty,
  }),
  z.object({
    ...questionBase,
    type: z.literal('multi'),
    options: z.array(optionSchema).min(2),
    correct: z.array(nonEmpty).min(1),
  }),
  z.object({
    ...questionBase,
    type: z.literal('order'),
    items: z.array(optionSchema).min(2),
    correctOrder: z.array(nonEmpty).min(2),
  }),
  z.object({
    ...questionBase,
    type: z.literal('numeric'),
    unit: z.string().optional(),
    answer: z.number(),
    tolerance: z.number().min(0),
  }),
]);

const diagramSchema = z.union([
  z.object({
    kind: z.literal('flow'),
    title: nonEmpty,
    description: nonEmpty,
    nodes: z
      .array(
        z.object({
          id: nonEmpty,
          label: nonEmpty,
          sublabel: z.string().optional(),
          row: z.number().int().min(0),
          col: z.number().int().min(0),
          kind: z.enum(['actor', 'service', 'process', 'data', 'decision']).optional(),
        }),
      )
      .min(2),
    edges: z
      .array(
        z.object({
          from: nonEmpty,
          to: nonEmpty,
          label: z.string().optional(),
          step: z.number().optional(),
        }),
      )
      .min(1),
    steps: z.array(z.object({ step: z.number(), text: nonEmpty })).optional(),
  }),
  z.object({
    kind: z.literal('custom'),
    title: nonEmpty,
    description: nonEmpty,
    componentId: nonEmpty,
  }),
]);

export const lessonSummarySchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  trackId: z.enum(TRACK_IDS),
  title: nonEmpty,
  summary: nonEmpty,
  tier: z.enum(TIERS),
  minutes: z.number().int().positive(),
  tags: z.array(z.string()),
  prerequisites: z.array(z.string()),
  questionCount: z.number().int().min(0),
  stage: z.number().int().min(1).max(6),
  symptoms: z.array(z.enum(SYMPTOM_IDS)),
});

export const lessonSchema = lessonSummarySchema.extend({
  questionCount: z.number().int().min(3),
  mentalModel: z.object({ headline: nonEmpty, body: blocks }),
  diagram: diagramSchema,
  widget: z.object({ widgetId: nonEmpty, intro: blocks, tasks: z.array(nonEmpty).min(1) }),
  trap: z.object({
    title: nonEmpty,
    scenario: blocks,
    symptom: blocks,
    rootCause: blocks,
    fix: blocks,
    prevention: blocks,
  }),
  quickCheck: z.array(questionSchema).min(3).max(5),
  glossaryTerms: z.array(nonEmpty).min(1),
});

export const glossaryTermSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  term: nonEmpty,
  aliases: z.array(z.string()),
  trackIds: z.array(z.enum(TRACK_IDS)).min(1),
  definition: nonEmpty,
  example: z.string().optional(),
  related: z.array(z.string()),
});
