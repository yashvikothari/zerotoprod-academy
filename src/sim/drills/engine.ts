/**
 * Incident drill engine. A drill is a scripted production situation: the learner picks inspect and
 * change actions, sees their output, and is scored on goals reached and traps avoided.
 * Pure and data-driven: every lab is a DrillScenario, so new labs need no new code.
 */
import type { StageNumber, SymptomId, TrackId } from '../../content/schema';

export type ActionKind = 'inspect' | 'fix' | 'trap';

export interface DrillAction {
  id: string;
  /** What the learner runs or does, usually a command. */
  label: string;
  kind: ActionKind;
  output: string[];
  /** Flags that must already be set; otherwise blockedOutput is shown and nothing changes. */
  needs?: string[];
  blockedOutput?: string[];
  /** Flags set when the action succeeds. */
  sets?: string[];
  /** For traps: why this looks right but hurts. */
  trap?: { title: string; why: string };
}

export interface DrillGoal {
  id: string;
  text: string;
  /** All of these flags must be set. */
  flags: string[];
  /** These actions must all have succeeded, in this order. */
  order?: string[];
}

export interface TakeawayQuestion {
  prompt: string;
  options: { id: string; text: string }[];
  correct: string;
  explanation: string;
}

export interface DrillScenario {
  id: string;
  title: string;
  stage: StageNumber;
  trackId: TrackId;
  symptoms: SymptomId[];
  /** One-line summary for lists. */
  summary: string;
  /** What the pager says and what you know. */
  situation: string[];
  actions: DrillAction[];
  goals: DrillGoal[];
  hints: readonly [string, string, string];
  takeaway: TakeawayQuestion;
  /** Shown once every goal is met. */
  debrief: string[];
  /** Listed in the Production Mini-Labs section (false for drills used only inside a lesson). */
  miniLab: boolean;
}

export interface LogEntry {
  action: DrillAction;
  lines: string[];
  blocked: boolean;
}

export interface DrillResult {
  flags: Set<string>;
  log: LogEntry[];
  goalsMet: string[];
  trapsHit: DrillAction[];
  complete: boolean;
  /** 0..100: goals reached, minus 15 per trap hit. */
  score: number;
}

export function evaluateDrill(scenario: DrillScenario, taken: string[]): DrillResult {
  const flags = new Set<string>();
  const log: LogEntry[] = [];
  const succeeded: string[] = [];
  const trapsHit: DrillAction[] = [];
  for (const id of taken) {
    const action = scenario.actions.find((a) => a.id === id);
    if (!action || succeeded.includes(id)) continue;
    const missing = (action.needs ?? []).filter((f) => !flags.has(f));
    if (missing.length > 0) {
      log.push({ action, lines: action.blockedOutput ?? ['Not yet: you are missing information you need first.'], blocked: true });
      continue;
    }
    for (const f of action.sets ?? []) flags.add(f);
    succeeded.push(action.id);
    if (action.kind === 'trap' && !trapsHit.includes(action)) trapsHit.push(action);
    log.push({ action, lines: action.output, blocked: false });
  }
  const goalsMet = scenario.goals
    .filter((g) => g.flags.every((f) => flags.has(f)))
    .filter((g) => {
      if (!g.order) return true;
      const idx = g.order.map((a) => succeeded.indexOf(a));
      return idx.every((i) => i >= 0) && idx.every((i, k) => k === 0 || i > (idx[k - 1] ?? -1));
    })
    .map((g) => g.id);
  const complete = goalsMet.length === scenario.goals.length;
  const base = scenario.goals.length ? (100 * goalsMet.length) / scenario.goals.length : 0;
  const score = Math.max(0, Math.round(base - 15 * trapsHit.length));
  return { flags, log, goalsMet, trapsHit, complete, score };
}

/** Adds an action to the history. An action that already succeeded is not repeated; a blocked one can be retried. */
export function takeAction(scenario: DrillScenario, taken: string[], id: string): string[] {
  const done = evaluateDrill(scenario, taken).log.some((e) => e.action.id === id && !e.blocked);
  return done ? taken : [...taken, id].slice(-200);
}
