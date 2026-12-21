import { describe, expect, it } from 'vitest';
import { activeDays, gitlabDays, leetcodeDays, longestStreak } from '../../src/scripts/activity.js';

const total = (days) => days.reduce((n, d) => n + d.value, 0);
const lastDate = (days) => days.at(-1).date.toISOString().slice(0, 10);

describe('activity data', () => {
  it('matches the LeetCode profile totals', () => {
    const y2025 = leetcodeDays('2025');
    expect([total(y2025), activeDays(y2025), longestStreak(y2025)]).toEqual([2802, 275, 54]);
    expect(lastDate(y2025)).toBe('2025-12-31');
    const y2024 = leetcodeDays('2024');
    expect([total(y2024), activeDays(y2024)]).toEqual([839, 132]);
    expect(lastDate(y2024)).toBe('2024-12-31');
  });

  it('covers one full year of GitLab days', () => {
    const days = gitlabDays();
    expect(lastDate(days)).toBe('2026-11-30');
    expect(activeDays(days)).toBe(133);
  });
});
