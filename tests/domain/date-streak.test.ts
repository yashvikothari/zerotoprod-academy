import { describe, expect, it } from 'vitest';
import { dayDiff, lastNDates, localDate } from '../../src/domain/date';
import {
  displayStreak,
  EMPTY_STREAK,
  recordActivity,
  streakFromDates,
} from '../../src/domain/streak';

describe('date helpers', () => {
  it('formats local dates', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('counts calendar days across a DST change', () => {
    expect(dayDiff('2026-03-07', '2026-03-09')).toBe(2);
    expect(dayDiff('2026-10-31', '2026-11-01')).toBe(1);
    expect(dayDiff('2026-12-31', '2027-01-01')).toBe(1);
  });
  it('lists the last N dates oldest first', () => {
    expect(lastNDates(3, new Date(2026, 2, 1))).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
  });
});

describe('streak', () => {
  it('starts at 1', () => {
    const s = recordActivity(EMPTY_STREAK, '2026-05-01');
    expect(s).toMatchObject({
      current: 1,
      longest: 1,
      lastActiveDate: '2026-05-01',
      activeDates: ['2026-05-01'],
    });
  });
  it('does not change on the same day', () => {
    const s = recordActivity(recordActivity(EMPTY_STREAK, '2026-05-01'), '2026-05-01');
    expect(s.current).toBe(1);
    expect(s.activeDates).toHaveLength(1);
  });
  it('increments on consecutive days and resets after a gap', () => {
    let s = recordActivity(EMPTY_STREAK, '2026-05-01');
    s = recordActivity(s, '2026-05-02');
    s = recordActivity(s, '2026-05-03');
    expect(s.current).toBe(3);
    s = recordActivity(s, '2026-05-06');
    expect(s.current).toBe(1);
    expect(s.longest).toBe(3);
  });
  it('ignores a clock moving backwards', () => {
    const s = recordActivity(EMPTY_STREAK, '2026-05-10');
    expect(recordActivity(s, '2026-05-09')).toBe(s);
  });
  it('keeps at most 30 active dates', () => {
    let s = EMPTY_STREAK;
    for (let d = 1; d <= 31; d++) s = recordActivity(s, `2026-01-${String(d).padStart(2, '0')}`);
    s = recordActivity(s, '2026-02-01');
    expect(s.activeDates).toHaveLength(30);
    expect(s.current).toBe(32);
  });
  it('displays 0 once a day has been missed', () => {
    const s = recordActivity(EMPTY_STREAK, '2026-05-01');
    expect(displayStreak(s, '2026-05-02')).toBe(1);
    expect(displayStreak(s, '2026-05-03')).toBe(0);
    expect(displayStreak(EMPTY_STREAK, '2026-05-03')).toBe(0);
  });
  it('recomputes a streak from dates', () => {
    expect(streakFromDates(['2026-01-01', '2026-01-03', '2026-01-04'])).toBe(2);
    expect(streakFromDates([])).toBe(0);
  });
});
