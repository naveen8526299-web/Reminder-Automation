import { getPriorityBand } from './urgency';
import type { TaskItem, UserLevel, UserStats } from '../types/models';
export { checkPostRateLimit } from './rateLimitClient';

export interface LevelTier {
  level: UserLevel;
  minXp: number;
}

export const LEVEL_TIERS: LevelTier[] = [
  { level: 'Noob', minXp: 0 },
  { level: 'Bronze', minXp: 100 },
  { level: 'Silver', minXp: 250 },
  { level: 'Gold', minXp: 500 },
  { level: 'Diamond', minXp: 900 },
  { level: 'Master', minXp: 1500 },
];

export type MascotMood = 'calm' | 'happy' | 'worried' | 'dizzy';

/** Maps XP total to level tier and progress towards the next tier. */
export function getLevelForXp(xp: number): {
  level: UserLevel;
  minXp: number;
  nextLevel: UserLevel | null;
  nextLevelXp: number | null;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  let currentIdx = 0;
  for (let i = 0; i < LEVEL_TIERS.length; i++) {
    if (safeXp >= LEVEL_TIERS[i].minXp) {
      currentIdx = i;
    }
  }
  const current = LEVEL_TIERS[currentIdx];
  const next = LEVEL_TIERS[currentIdx + 1] ?? null;

  if (!next) {
    return {
      level: current.level,
      minXp: current.minXp,
      nextLevel: null,
      nextLevelXp: null,
      progressPct: 100,
    };
  }

  const span = next.minXp - current.minXp;
  const pct = Math.min(100, Math.max(0, Math.round(((safeXp - current.minXp) / span) * 100)));
  return {
    level: current.level,
    minXp: current.minXp,
    nextLevel: next.level,
    nextLevelXp: next.minXp,
    progressPct: pct,
  };
}

export function awardTaskCompletionXp(params: {
  onTime: boolean;
  confidence: number;
}): { xp: number; coins: number } {
  const baseXp = params.onTime ? 60 : 25;
  const qualityBonus = params.confidence >= 0.7 ? 15 : 0;
  return {
    xp: baseXp + qualityBonus,
    coins: params.onTime ? 20 : 8,
  };
}

export function awardConfirmedPostXp(): { xp: number; coins: number } {
  return { xp: 30, coins: 10 };
}

export function awardHonestConfirmXp(): { xp: number; coins: number } {
  return { xp: 15, coins: 5 };
}

/** Updates consecutive daily streak given YYYY-MM-DD of last completion. */
export function computeStreak(
  prevStreak: number,
  lastCompletedDate: string | undefined,
  now: Date = new Date(),
): number {
  const today = now.toISOString().slice(0, 10);
  if (!lastCompletedDate) return 1;
  if (lastCompletedDate === today) return Math.max(1, prevStreak);

  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const lastMs = Date.parse(`${lastCompletedDate}T00:00:00Z`);
  const diffDays = Math.round((todayMs - lastMs) / (24 * 60 * 60 * 1000));
  if (diffDays === 1) return Math.max(1, prevStreak) + 1;
  return 1;
}

/**
 * Leaderboard score rewards consistency (streak + on-time completions) and
 * verified helping (honest confirmations + confirmed posts), never raw post spam.
 */
export function computeLeaderboardScore(stats: UserStats): number {
  return (
    stats.streak * 15 +
    stats.tasksCompletedOnTime * 20 +
    stats.honestConfirmations * 12 +
    stats.tasksPostedConfirmed * 10
  );
}

/** Computes character mood from confirmed incomplete tasks & streak. */
export function getMascotMood(
  tasks: TaskItem[],
  completedTaskIds: Set<string>,
  streak: number,
  now: Date = new Date(),
): MascotMood {
  const active = tasks.filter(
    (t) => t.status === 'confirmed' && !completedTaskIds.has(t.id),
  );

  const hasOverdue = active.some((t) => Date.parse(t.dueAt) < now.getTime());
  if (hasOverdue) return 'dizzy';

  const hasUrgent = active.some((t) => {
    const band = getPriorityBand(t.dueAt, false, now);
    return band === 'danger' || band === 'alert';
  });
  if (hasUrgent) return 'worried';

  if (streak >= 1 || completedTaskIds.size > 0) return 'happy';
  return 'calm';
}

export function applyCompletionToStats(
  prev: UserStats,
  params: { onTime: boolean; confidence: number; now?: Date },
): UserStats {
  const now = params.now ?? new Date();
  const reward = awardTaskCompletionXp(params);
  const nextXp = prev.xp + reward.xp;
  const nextLevel = getLevelForXp(nextXp).level;
  const nextStreak = computeStreak(prev.streak, prev.lastCompletedDate, now);

  return {
    ...prev,
    xp: nextXp,
    level: nextLevel,
    coins: prev.coins + reward.coins,
    streak: nextStreak,
    tasksCompletedOnTime: prev.tasksCompletedOnTime + (params.onTime ? 1 : 0),
    lastCompletedDate: now.toISOString().slice(0, 10),
  };
}
