import { describe, expect, it } from 'vitest';
import { cidrInfo, overlaps, parseCidr, planSubnets, prefixFor, split, type Cidr } from '../../src/sim/cloudops/cidr';
import { HOPS, tracePath, type Hop } from '../../src/sim/cloudops/packetPath';
import { evaluateFinops, RESOURCES } from '../../src/sim/cloudops/finops';
import { ATTACKS, evaluateGates, GATES, minimalGateSet } from '../../src/sim/devsecops/pipelineSecurity';
import { HARDENED_VALUES, lintValues, parseValues, VULNERABLE_VALUES } from '../../src/sim/devsecops/configFixer';
import { evaluatePolicy, NARROWER, START_POLICY } from '../../src/sim/cloudsec/iam';
import { crossesBoundary, evaluateThreatModel, FLOWS } from '../../src/sim/cloudsec/threatModel';
import { CONTAINMENT, EVENTS, evaluateTriage } from '../../src/sim/cloudsec/logTriage';
import { burnRate, calculateSlo, DEFAULT_SLO } from '../../src/sim/sre/slo';
import { DEFAULT_CARDINALITY, simulateCardinality } from '../../src/sim/sre/cardinality';
import { ACTIONS, evaluatePostmortem, FACTORS, STATEMENTS } from '../../src/sim/sre/postmortem';

const c = (s: string) => parseCidr(s) as Cidr;

describe('CIDR calculator', () => {
  it('computes ranges and cloud-usable hosts', () => {
    const i = cidrInfo(c('10.60.0.0/21'));
    expect(i).toMatchObject({ network: '10.60.0.0', broadcast: '10.60.7.255', size: 2048, usableClassic: 2046, usableCloud: 2043, netmask: '255.255.248.0' });
    expect(cidrInfo(c('10.60.1.7/24'), '10.60.1.7/24').normalized).toBe(true);
  });
  it('rejects bad input', () => {
    expect('error' in parseCidr('10.60.0.0')).toBe(true);
    expect('error' in parseCidr('10.60.0.300/24')).toBe(true);
    expect('error' in parseCidr('10.0.0.0/4')).toBe(true);
  });
  it('splits and detects overlaps', () => {
    expect(split(c('10.60.0.0/21'), 24).map((x) => x.base % 256)).toHaveLength(8);
    expect(overlaps(c('10.60.4.0/22'), c('10.60.6.0/24'))).toBe(true);
    expect(overlaps(c('10.60.0.0/24'), c('10.60.1.0/24'))).toBe(false);
  });
  it('plans subnets largest first and reports when they do not fit', () => {
    expect(prefixFor(500)).toBe(23);
    const p = planSubnets(c('10.60.0.0/21'), [
      { name: 'public', hosts: 20, tier: 'public' },
      { name: 'pods', hosts: 1000, tier: 'private' },
      { name: 'data', hosts: 100, tier: 'data' },
    ]);
    expect(p.error).toBeUndefined();
    expect(p.allocations.map((a) => a.cidr)).toEqual(['10.60.4.128/27', '10.60.0.0/22', '10.60.4.0/25']);
    expect(planSubnets(c('10.60.0.0/24'), [{ name: 'big', hosts: 500, tier: 'private' }]).error).toMatch(/bigger/);
  });
});

describe('packet path', () => {
  it('requires the right hop order', () => {
    const wrong = [...HOPS] as Hop[];
    [wrong[2], wrong[3]] = [wrong[3] as Hop, wrong[2] as Hop];
    expect(tracePath(wrong, []).orderCorrect).toBe(false);
    expect(tracePath([...HOPS], []).outcome).toMatch(/succeeds/);
  });
  it('stops at the first failing hop', () => {
    const r = tracePath([...HOPS], ['nat-missing', 'traefik-rule']);
    expect(r.firstFailure).toBe('traefik-rule');
    expect(r.hops.find((h) => h.hop === 'nat')?.status).toBe('not-reached');
    expect(tracePath([...HOPS], ['pod-not-ready']).outcome).toMatch(/503/);
  });
});

describe('FinOps hunter', () => {
  it('rewards the correct decisions and flags risky deletes', () => {
    const best = Object.fromEntries(RESOURCES.map((r) => [r.id, r.correct]));
    const r = evaluateFinops(best);
    expect(r.correct).toBe(RESOURCES.length);
    expect(r.saved).toBe(3692);
    expect(r.incidents).toHaveLength(0);
    const reckless = evaluateFinops(Object.fromEntries(RESOURCES.map((x) => [x.id, 'delete' as const])));
    expect(reckless.incidents.map((i) => i.id)).toEqual(expect.arrayContaining(['vol-db', 'snap-legal', 'nat']));
  });
});

describe('pipeline security gatekeeper', () => {
  it('lets everything through with no gates and nothing through with all gates', () => {
    expect(evaluateGates([]).slipped).toHaveLength(ATTACKS.length);
    expect(evaluateGates([...GATES]).slipped).toHaveLength(0);
  });
  it('finds a minimal gate set and redundant gates', () => {
    const min = minimalGateSet();
    expect(evaluateGates(min).slipped).toHaveLength(0);
    expect(min.length).toBeLessThan(GATES.length);
    expect(evaluateGates(['sast', 'dast']).redundant.length).toBeGreaterThan(0);
    expect(evaluateGates(['secret-scan']).blocked.map((a) => a.id)).toEqual(['leaked-key']);
  });
});

describe('Helm values fixer', () => {
  it('parses nested YAML and lists', () => {
    const v = parseValues(VULNERABLE_VALUES).values;
    expect(v['image.tag']).toBe('latest');
    expect(v['securityContext.capabilities.add']).toBe('NET_ADMIN');
  });
  it('flags the vulnerable values and accepts the hardened ones', () => {
    const ids = lintValues(VULNERABLE_VALUES).findings.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['HV001', 'HV002', 'HV003', 'HV004', 'HV005', 'HV006', 'HV007', 'HV008', 'HV009']));
    expect(lintValues(HARDENED_VALUES).findings).toEqual([]);
  });
});

describe('IAM trimmer', () => {
  it('starts wildly over-privileged', () => {
    const r = evaluatePolicy(START_POLICY);
    expect(r.broken).toHaveLength(0);
    expect(r.dangerous.length).toBeGreaterThan(5);
  });
  it('reaches least privilege with the narrow grants, and catches breakage', () => {
    const tight = [...NARROWER.g1!.slice(0, 2), ...NARROWER.g2!, ...NARROWER.g3!];
    expect(evaluatePolicy(tight)).toMatchObject({ broken: [], excess: [], score: 100 });
    const broken = evaluatePolicy(NARROWER.g2!);
    expect(broken.broken.length).toBe(3);
    expect(broken.score).toBe(0);
  });
});

describe('threat model mapper', () => {
  it('scores boundaries and controls', () => {
    const perfect = Object.fromEntries(FLOWS.map((f) => [f.id, { crosses: crossesBoundary(f), control: f.good[0] ?? null }]));
    expect(evaluateThreatModel(perfect).score).toBe(100);
    const blank = evaluateThreatModel({});
    expect(blank.missedBoundaries.length).toBe(FLOWS.filter(crossesBoundary).length);
  });
});

describe('log triage', () => {
  it('scores verdicts and containment', () => {
    const perfect = Object.fromEntries(EVENTS.map((e) => [e.id, e.verdict]));
    expect(evaluateTriage(perfect, 'disable-user').score).toBe(100);
    const r = evaluateTriage({}, 'delete-bucket');
    expect(r.missedMalicious.length).toBe(3);
    expect(r.containmentCorrect).toBe(false);
    expect(CONTAINMENT.filter((x) => x.correct)).toHaveLength(1);
  });
});

describe('SLO calculator', () => {
  it('computes the budget and burn rate', () => {
    const r = calculateSlo(DEFAULT_SLO);
    expect(r.budgetMinutes).toBeCloseTo(43.2);
    expect(burnRate(1.44, 99.9)).toBeCloseTo(14.4);
    expect(r.alerts.find((a) => a.rule.id === 'fast')?.firing).toBe(true);
    expect(r.alerts.find((a) => a.rule.id === 'medium')?.firing).toBe(false);
    expect(r.hoursToExhaustion).toBeCloseTo((0.65 * 720) / 18);
  });
  it('needs both windows to fire, which avoids paging on short blips', () => {
    const blip = calculateSlo({ ...DEFAULT_SLO, errorPct: { ...DEFAULT_SLO.errorPct, m5: 5, h1: 0.2 } });
    expect(blip.alerts.find((a) => a.rule.id === 'fast')?.firing).toBe(false);
  });
});

describe('cardinality simulator', () => {
  it('multiplies label values into series', () => {
    const r = simulateCardinality(DEFAULT_CARDINALITY);
    expect(r.seriesPerMetric).toBe(480);
    expect(r.totalSeries).toBe(19_200);
    expect(r.limitedBy).toBe('time');
  });
  it('explodes with an unbounded label and hits the size cap first', () => {
    const labels = DEFAULT_CARDINALITY.labels.map((l) => (l.name === 'user_id' ? { ...l, on: true } : l));
    const r = simulateCardinality({ ...DEFAULT_CARDINALITY, labels });
    expect(r.totalSeries).toBe(960_000_000);
    expect(r.limitedBy).toBe('size');
    expect(r.effectiveRetentionDays).toBeLessThan(1);
    expect(r.warning).toMatch(/user_id/);
  });
});

describe('postmortem builder', () => {
  it('rewards blameless wording, real factors and owned actions', () => {
    const flagged = Object.fromEntries(STATEMENTS.map((s) => [s.id, s.blameful]));
    const factors = FACTORS.filter((f) => f.contributing).map((f) => f.id);
    const actions = ACTIONS.filter((a) => ['prevent', 'detect', 'mitigate'].includes(a.kind)).map((a) => ({ id: a.id, owner: 'platform', due: '2026-06-01' }));
    const r = evaluatePostmortem({ flagged, factors, actions });
    expect(r.score).toBe(100);
    expect(r.markdown).toMatch(/shared one default profile|share one default profile/);
    const bad = evaluatePostmortem({ flagged: {}, factors: ['bad-engineer'], actions: [{ id: 'a-train-sam', owner: '', due: '' }] });
    expect(bad.actionIssues.length).toBeGreaterThanOrEqual(3);
    expect(bad.score).toBeLessThan(30);
  });
});
