import { describe, expect, it } from 'vitest';
import { levelForXp, levelProgress, xpForLevel } from '../../src/domain/levels';
import { awardKey, LESSON_COMPLETE_XP, questionXp } from '../../src/domain/xp';

describe('xp', () => {
  it('reduces question XP by 5 per hint with a floor of 5', () => {
    expect([0, 1, 2, 3].map(questionXp)).toEqual([20, 15, 10, 5]);
  });
  it('awards more for harder tiers', () => {
    expect(LESSON_COMPLETE_XP).toEqual({ beginner: 100, intermediate: 150, production: 200 });
  });
  it('builds stable award keys', () => {
    expect(awardKey.question('databases/x', 'q1')).toBe('quiz:databases/x:q1');
  });
});

describe('levels', () => {
  it('follows 50 * n * (n - 1)', () => {
    expect([1, 2, 3, 5, 10].map(xpForLevel)).toEqual([0, 100, 300, 1000, 4500]);
  });
  it('maps XP to levels', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(4500)).toBe(10);
  });
  it('reports progress within a level', () => {
    expect(levelProgress(150)).toMatchObject({ level: 2, current: 50, needed: 200 });
  });
});
