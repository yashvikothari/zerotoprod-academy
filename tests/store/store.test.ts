import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../../src/store';
import { resetStore } from '../helpers';

const ref = 'databases/indexes-query-plans' as const;
const qs = ['q1', 'q2'];

describe('app store', () => {
  beforeEach(resetStore);

  it('awards XP once per key and updates the streak', () => {
    const s = useAppStore.getState();
    expect(s.awardXp('k', 10)).toBe(true);
    expect(useAppStore.getState().awardXp('k', 10)).toBe(false);
    expect(useAppStore.getState().xp.total).toBe(10);
    expect(useAppStore.getState().streak.current).toBe(1);
  });

  it('gives first-try XP minus hints, and nothing for later attempts', () => {
    const s = useAppStore.getState();
    s.revealHint(ref, 'q1');
    s.submitAnswer(ref, 'q1', true);
    expect(useAppStore.getState().xp.total).toBe(15);
    s.submitAnswer(ref, 'q2', false);
    s.submitAnswer(ref, 'q2', true);
    const st = useAppStore.getState();
    expect(st.xp.total).toBe(15);
    expect(st.lessons[ref]?.quiz.q2).toMatchObject({
      attempts: 2,
      firstTryCorrect: false,
      correct: true,
    });
  });

  it('stops counting hints and attempts once a question is correct', () => {
    const s = useAppStore.getState();
    s.submitAnswer(ref, 'q1', true);
    s.revealHint(ref, 'q1');
    s.submitAnswer(ref, 'q1', false);
    expect(useAppStore.getState().lessons[ref]?.quiz.q1).toMatchObject({
      attempts: 1,
      hintsUsed: 0,
      correct: true,
    });
  });

  it('caps hints at 3', () => {
    const s = useAppStore.getState();
    for (let i = 0; i < 5; i++) s.revealHint(ref, 'q1');
    expect(useAppStore.getState().lessons[ref]?.quiz.q1?.hintsUsed).toBe(3);
  });

  it('completes a lesson only after widget use and all answers correct, once', () => {
    const s = useAppStore.getState();
    s.submitAnswer(ref, 'q1', true);
    s.submitAnswer(ref, 'q2', true);
    expect(useAppStore.getState().completeLessonIfEligible(ref, 'intermediate', qs)).toBe(false);
    s.recordWidgetUse(ref);
    expect(useAppStore.getState().completeLessonIfEligible(ref, 'intermediate', qs)).toBe(true);
    expect(useAppStore.getState().completeLessonIfEligible(ref, 'intermediate', qs)).toBe(false);
    // 20 + 20 (questions) + 10 (widget) + 150 (intermediate lesson)
    expect(useAppStore.getState().xp.total).toBe(200);
  });

  it('toggles bookmarks', () => {
    const s = useAppStore.getState();
    s.toggleBookmark('term', 'seq-scan');
    expect(useAppStore.getState().bookmarks).toHaveLength(1);
    useAppStore.getState().toggleBookmark('term', 'seq-scan');
    expect(useAppStore.getState().bookmarks).toHaveLength(0);
  });

  it('persists to localStorage under one versioned key', () => {
    useAppStore.getState().toggleBookmark('tool', 'query-plan-analyzer');
    const raw = JSON.parse(window.localStorage.getItem('ztp-academy') ?? '{}');
    expect(raw.version).toBe(2);
    expect(raw.state.bookmarks[0].id).toBe('query-plan-analyzer');
    expect(raw.state.awardXp).toBeUndefined();
  });

  it('mirrors the theme for the pre-paint script', () => {
    useAppStore.getState().setTheme('light');
    expect(window.localStorage.getItem('ztp-theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    useAppStore.getState().setTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('reset keeps the theme and clears progress', () => {
    const s = useAppStore.getState();
    s.awardXp('k', 50);
    s.setTheme('light');
    useAppStore.getState().resetAll();
    const st = useAppStore.getState();
    expect(st.xp.total).toBe(0);
    expect(st.settings.theme).toBe('light');
  });
});
