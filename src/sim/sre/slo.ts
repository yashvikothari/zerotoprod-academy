/**
 * SLO, error budget and multi-window burn-rate calculator.
 * Burn rate = observed error rate / (1 - SLO). A burn rate of 1 spends the budget exactly over the window.
 * Alert thresholds follow the widely used multi-window pattern: page at 14.4x (1 h and 5 min),
 * page at 6x (6 h and 30 min), ticket at 1x (3 days and 6 h).
 */
export interface SloConfig {
  sloPct: number;
  windowDays: number;
  requestsPerSecond: number;
  /** Observed error rate in percent over each lookback window. */
  errorPct: { m5: number; h1: number; m30: number; h6: number; d3: number };
  budgetSpentPct: number;
}

export const DEFAULT_SLO: SloConfig = {
  sloPct: 99.9,
  windowDays: 30,
  requestsPerSecond: 120,
  errorPct: { m5: 2.1, h1: 1.8, m30: 0.4, h6: 0.35, d3: 0.12 },
  budgetSpentPct: 35,
};

export interface AlertRule {
  id: string;
  severity: 'page' | 'ticket';
  burn: number;
  long: keyof SloConfig['errorPct'];
  short: keyof SloConfig['errorPct'];
  label: string;
  /** Share of the budget this rule's long window spends at threshold. */
  budgetPct: number;
}

export const ALERT_RULES: AlertRule[] = [
  { id: 'fast', severity: 'page', burn: 14.4, long: 'h1', short: 'm5', label: '1 h and 5 min windows above 14.4x', budgetPct: 2 },
  { id: 'medium', severity: 'page', burn: 6, long: 'h6', short: 'm30', label: '6 h and 30 min windows above 6x', budgetPct: 5 },
  { id: 'slow', severity: 'ticket', burn: 1, long: 'd3', short: 'h6', label: '3 day and 6 h windows above 1x', budgetPct: 10 },
];

export interface SloResult {
  allowedErrorPct: number;
  budgetMinutes: number;
  budgetRequests: number;
  burn: Record<keyof SloConfig['errorPct'], number>;
  alerts: { rule: AlertRule; firing: boolean }[];
  hoursToExhaustion: number | null;
}

export function burnRate(errorPct: number, sloPct: number): number {
  const allowed = 100 - sloPct;
  return allowed > 0 ? errorPct / allowed : Infinity;
}

export function calculateSlo(c: SloConfig): SloResult {
  const allowed = 100 - c.sloPct;
  const windowMin = c.windowDays * 24 * 60;
  const burn = Object.fromEntries(Object.entries(c.errorPct).map(([k, v]) => [k, burnRate(v, c.sloPct)])) as SloResult['burn'];
  const alerts = ALERT_RULES.map((rule) => ({ rule, firing: burn[rule.long] >= rule.burn && burn[rule.short] >= rule.burn }));
  const remaining = Math.max(0, 100 - c.budgetSpentPct) / 100;
  // At the current 1-hour burn rate, how long until the rest of the budget is gone?
  const hoursToExhaustion = burn.h1 > 0 ? (remaining * c.windowDays * 24) / burn.h1 : null;
  return {
    allowedErrorPct: allowed,
    budgetMinutes: (allowed / 100) * windowMin,
    budgetRequests: Math.round((allowed / 100) * c.requestsPerSecond * windowMin * 60),
    burn,
    alerts,
    hoursToExhaustion,
  };
}
