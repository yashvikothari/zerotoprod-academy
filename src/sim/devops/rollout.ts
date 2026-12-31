/**
 * Progressive delivery simulator: canary, blue-green and big-bang releases of payments-svc.
 * One tick is one minute. Metrics are sampled with seeded noise, so runs are reproducible.
 */
import { mulberry32, type Rng } from '../rng';

export type Strategy = 'canary' | 'blue-green' | 'big-bang';
export type ReleaseQuality = 'good' | 'bad' | 'slow';

export interface RolloutConfig {
  strategy: Strategy;
  /** Canary traffic weights in percent, for example [5, 25, 50, 100]. */
  steps: number[];
  pauseTicks: number;
  maxErrorRatePct: number;
  maxP95Ms: number;
  /** Consecutive failed analysis checks before an automatic rollback. */
  failureLimit: number;
  rps: number;
  release: ReleaseQuality;
  /** Big-bang only: minutes until a human notices and rolls back. */
  humanDetectTicks: number;
  ticks: number;
  seed: number;
}

export const DEFAULT_ROLLOUT_CONFIG: RolloutConfig = {
  strategy: 'canary',
  steps: [5, 25, 50, 100],
  pauseTicks: 3,
  maxErrorRatePct: 2,
  maxP95Ms: 400,
  failureLimit: 2,
  rps: 50,
  release: 'bad',
  humanDetectTicks: 10,
  ticks: 30,
  seed: 11,
};

export const BASELINE = { errorRatePct: 0.4, p95Ms: 180 };
export const RELEASE_EFFECT: Record<
  ReleaseQuality,
  { errorRatePct: number; p95Ms: number; label: string }
> = {
  good: { errorRatePct: 0, p95Ms: 0, label: 'Good release' },
  bad: { errorRatePct: 6, p95Ms: 0, label: 'Bad release: +6% errors on card payments' },
  slow: { errorRatePct: 0, p95Ms: 260, label: 'Slow release: +260 ms p95' },
};

export type Phase = 'progressing' | 'paused' | 'promoted' | 'rolled-back';

export interface RolloutTick {
  tick: number;
  weight: number;
  newRequests: number;
  newErrors: number;
  newErrorRatePct: number | null;
  newP95Ms: number | null;
  baselineErrors: number;
  check: 'pass' | 'fail' | null;
  phase: Phase;
  decision?: string;
}

export interface RolloutResult {
  ticks: RolloutTick[];
  outcome: 'promoted' | 'rolled-back' | 'in-progress';
  /** Failed requests caused by the new version (errors above the baseline rate). */
  extraFailedRequests: number;
  /** Requests served by a broken version (errors or slow responses): the blast radius. */
  affectedRequests: number;
  usersAffectedPct: number;
  peakExtraCapacityPct: number;
  log: string[];
}

function gaussian(rng: Rng): number {
  const u = Math.max(1e-12, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function sampleErrors(rng: Rng, n: number, ratePct: number): number {
  if (n <= 0) return 0;
  const p = ratePct / 100;
  const x = n * p + Math.sqrt(n * p * (1 - p)) * gaussian(rng);
  return Math.max(0, Math.min(n, Math.round(x)));
}

export function simulateRollout(c: RolloutConfig): RolloutResult {
  const rng = mulberry32(c.seed);
  const steps = c.steps.length ? [...c.steps].sort((a, b) => a - b) : [100];
  if (steps[steps.length - 1] !== 100) steps.push(100);
  const effect = RELEASE_EFFECT[c.release];
  const perTick = Math.round(c.rps * 60);
  const out: RolloutTick[] = [];
  const log: string[] = [];
  let phase: Phase = 'progressing';
  let stepIndex = 0;
  let ticksAtStep = 0;
  let consecutiveFails = 0;
  let extraFailed = 0;
  let affected = 0;
  let maxWeight = 0;
  let exposedRequests = 0;
  let totalRequests = 0;
  let peakExtra = 0;
  let firstFullTick: number | null = null;

  for (let tick = 0; tick < c.ticks; tick++) {
    let weight: number;
    if (phase === 'rolled-back') weight = 0;
    else if (phase === 'promoted') weight = 100;
    else if (c.strategy === 'canary') weight = steps[stepIndex] ?? 100;
    else weight = 100; // blue-green switches all traffic at once; big-bang replaces everything
    maxWeight = Math.max(maxWeight, weight);
    // Blue-green keeps a full copy of the old version running until promotion.
    const extraCapacity =
      c.strategy === 'blue-green' && phase !== 'promoted' && phase !== 'rolled-back'
        ? 100
        : c.strategy === 'canary' && phase === 'progressing'
          ? Math.ceil(weight / 25) * 25
          : 0;
    peakExtra = Math.max(peakExtra, extraCapacity);

    const newRequests = Math.round((perTick * weight) / 100);
    const oldRequests = perTick - newRequests;
    const newRate = BASELINE.errorRatePct + effect.errorRatePct;
    const newErrors = sampleErrors(rng, newRequests, newRate);
    const baselineErrors = sampleErrors(rng, oldRequests, BASELINE.errorRatePct);
    const expectedBaseline = Math.round((newRequests * BASELINE.errorRatePct) / 100);
    extraFailed += newErrors - expectedBaseline;
    if (c.release !== 'good') affected += newRequests;
    exposedRequests += newRequests;
    totalRequests += perTick;
    const newErrorRatePct = newRequests ? (100 * newErrors) / newRequests : null;
    // Smaller samples are noisier: scale the p95 noise by 1/sqrt(n).
    const newP95Ms = newRequests
      ? Math.round(BASELINE.p95Ms + effect.p95Ms + gaussian(rng) * (400 / Math.sqrt(newRequests)))
      : null;

    let check: RolloutTick['check'] = null;
    let decision: string | undefined;
    const analysisActive = phase === 'progressing' && c.strategy !== 'big-bang' && newRequests > 0;
    if (analysisActive && newErrorRatePct !== null && newP95Ms !== null) {
      const fail = newErrorRatePct > c.maxErrorRatePct || newP95Ms > c.maxP95Ms;
      check = fail ? 'fail' : 'pass';
      consecutiveFails = fail ? consecutiveFails + 1 : 0;
      if (consecutiveFails >= c.failureLimit) {
        phase = 'rolled-back';
        decision = `Analysis failed ${consecutiveFails} times in a row (error rate ${newErrorRatePct.toFixed(1)}%, p95 ${newP95Ms} ms). Rolled back: 100% of traffic to the stable version.`;
      } else {
        ticksAtStep++;
        if (!fail && ticksAtStep >= c.pauseTicks) {
          if (c.strategy === 'blue-green' || stepIndex >= steps.length - 1) {
            phase = 'promoted';
            decision = 'All checks passed. Promoted: the new version is now stable.';
          } else {
            stepIndex++;
            ticksAtStep = 0;
            decision = `Checks passed for ${c.pauseTicks} min. Shifting to ${steps[stepIndex]}% of traffic.`;
          }
        }
      }
    }
    if (c.strategy === 'big-bang' && phase === 'progressing') {
      firstFullTick ??= tick;
      if (effect.errorRatePct > 0 || effect.p95Ms > 0) {
        if (tick - firstFullTick + 1 >= c.humanDetectTicks) {
          phase = 'rolled-back';
          decision = `After ${c.humanDetectTicks} min, customer complaints reach on-call, who rolls back by hand.`;
        }
      } else if (tick - firstFullTick + 1 >= c.pauseTicks) {
        phase = 'promoted';
        decision = 'No one complained. The release stays.';
      }
    }
    if (decision) log.push(`t+${tick} min: ${decision}`);
    out.push({
      tick,
      weight,
      newRequests,
      newErrors,
      newErrorRatePct,
      newP95Ms,
      baselineErrors,
      check,
      phase,
      ...(decision ? { decision } : {}),
    });
  }
  return {
    ticks: out,
    outcome:
      phase === 'promoted' ? 'promoted' : phase === 'rolled-back' ? 'rolled-back' : 'in-progress',
    extraFailedRequests: Math.max(0, extraFailed),
    affectedRequests: affected,
    usersAffectedPct: totalRequests ? (100 * exposedRequests) / totalRequests : 0,
    peakExtraCapacityPct: peakExtra,
    log,
  };
}

export function compareStrategies(c: RolloutConfig): Record<Strategy, RolloutResult> {
  return {
    canary: simulateRollout({ ...c, strategy: 'canary' }),
    'blue-green': simulateRollout({ ...c, strategy: 'blue-green' }),
    'big-bang': simulateRollout({ ...c, strategy: 'big-bang' }),
  };
}
