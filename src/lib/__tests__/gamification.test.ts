import { describe, expect, it } from 'vitest';
import {
  awardConfirmedPostXp,
  awardHonestConfirmXp,
  awardTaskCompletionXp,
  checkPostRateLimit,
  computeLeaderboardScore,
  computeStreak,
  getLevelForXp,
  getMascotMood,
} from '../gamification';
import type { TaskItem, UserStats } from '../../types/models';

const NOW = new Date('2026-12-11T10:00:00+05:30');

describe('gamification, levels, mascot mood and anti-spam', () => {
  it('maps XP accurately across Noob, Bronze, Silver, Gold, Diamond, and Master', () => {
    expect(getLevelForXp(0).level).toBe('Noob');
    expect(getLevelForXp(100).level).toBe('Bronze');
    expect(getLevelForXp(250).level).toBe('Silver');
    expect(getLevelForXp(500).level).toBe('Gold');
    expect(getLevelForXp(900).level).toBe('Diamond');
    expect(getLevelForXp(1500).level).toBe('Master');
  });

  it('awards higher XP for on-time completion than late completion', () => {
    const onTime = awardTaskCompletionXp({ onTime: true, confidence: 0.9 });
    const late = awardTaskCompletionXp({ onTime: false, confidence: 0.9 });
    expect(onTime.xp).toBeGreaterThan(late.xp);
    expect(awardConfirmedPostXp().xp).toBeGreaterThan(0);
    expect(awardHonestConfirmXp().xp).toBeGreaterThan(0);
  });

  it('computes streaks properly across consecutive days and resets on gaps', () => {
    expect(computeStreak(0, undefined, NOW)).toBe(1);
    expect(computeStreak(3, '2026-12-10', NOW)).toBe(4);
    expect(computeStreak(3, '2026-12-11', NOW)).toBe(3);
    expect(computeStreak(5, '2026-12-08', NOW)).toBe(1);
  });

  it('ranks consistency and verified helping above raw spam posting', () => {
    const helperStats: UserStats = {
      xp: 600,
      level: 'Gold',
      coins: 120,
      streak: 7,
      tasksCompletedOnTime: 8,
      tasksPostedConfirmed: 4,
      honestConfirmations: 10,
    };
    const spammerStats: UserStats = {
      xp: 200,
      level: 'Bronze',
      coins: 30,
      streak: 1,
      tasksCompletedOnTime: 1,
      tasksPostedConfirmed: 1,
      honestConfirmations: 0,
    };
    expect(computeLeaderboardScore(helperStats)).toBeGreaterThan(
      computeLeaderboardScore(spammerStats),
    );
  });

  it('sets mascot mood to dizzy when overdue, worried in danger/alert, happy with streak, calm otherwise', () => {
    const baseTask: TaskItem = {
      id: 't1',
      classId: 'c1',
      title: 'Test',
      type: 'homework',
      subject: 'Math',
      dueAt: new Date(NOW.getTime() - 3600000).toISOString(),
      effortHours: 1,
      createdBy: 'u1',
      source: 'text',
      rawText: 'Test',
      status: 'confirmed',
      confirmations: ['u2', 'u3'],
      createdAt: NOW.toISOString(),
    };

    expect(getMascotMood([baseTask], new Set(), 0, NOW)).toBe('dizzy');
    expect(
      getMascotMood(
        [{ ...baseTask, dueAt: new Date(NOW.getTime() + 2 * 3600000).toISOString() }],
        new Set(),
        0,
        NOW,
      ),
    ).toBe('worried');
    expect(getMascotMood([baseTask], new Set(['t1']), 2, NOW)).toBe('happy');
    expect(getMascotMood([], new Set(), 0, NOW)).toBe('calm');
  });

  it('rate-limits excessive task posting per user', () => {
    const base = NOW.getTime();
    const recent = [base - 1000, base - 2000, base - 3000, base - 4000, base - 5000];
    expect(checkPostRateLimit(recent, NOW, 5).allowed).toBe(false);
    expect(checkPostRateLimit(recent.slice(0, 4), NOW, 5).allowed).toBe(true);
  });
});
