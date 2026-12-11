import { Coins, Flame, HeartHandshake, Trophy } from 'lucide-react';
import {
  computeLeaderboardScore,
  getLevelForXp,
  getMascotMood,
} from '../lib/gamification';
import { store } from '../services/dataService';
import type { ClassGroup, TaskItem, UserProfile } from '../types/models';
import { MachiMascot } from './MachiMascot';

interface LeaderboardViewProps {
  user: UserProfile;
  activeClass: ClassGroup | null;
  tasks: TaskItem[];
  completedTaskIds: Set<string>;
}

export function LeaderboardView({
  user,
  activeClass,
  tasks,
  completedTaskIds,
}: LeaderboardViewProps) {
  const levelInfo = getLevelForXp(user.stats.xp);
  const mood = getMascotMood(tasks, completedTaskIds, user.stats.streak);

  const optedInMembers = activeClass
    ? Object.values(activeClass.memberProfiles)
        .filter((m) => m.leaderboardOptIn)
        .map((m) => ({
          ...m,
          score: computeLeaderboardScore(m.stats),
        }))
        .sort((a, b) => b.score - a.score)
    : [];

  return (
    <div className="space-y-6">
      <section className="cm-card rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-5">
        <MachiMascot level={levelInfo.level} mood={mood} size={112} />

        <div className="flex-1 w-full space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--cm-teal)]">
                Your Class Avatar
              </span>
              <h2 className="text-xl font-extrabold">
                {user.name} · {levelInfo.level}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--cm-amber-soft)] text-[var(--cm-amber)] text-xs font-bold">
                <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                {user.stats.coins} coins
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--cm-teal-soft)] text-[var(--cm-teal)] text-xs font-bold">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                {user.stats.streak}d streak
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span>{user.stats.xp} XP</span>
              <span>
                {levelInfo.nextLevel
                  ? `${levelInfo.nextLevelXp} XP to ${levelInfo.nextLevel}`
                  : 'Max Master Tier!'}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-[var(--cm-surface-2)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--cm-teal-bright)] transition-all"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
            <div className="p-2 rounded-xl bg-[var(--cm-surface-2)]">
              <p className="font-extrabold text-base">{user.stats.tasksCompletedOnTime}</p>
              <p className="text-[var(--cm-ink-muted)]">On Time</p>
            </div>
            <div className="p-2 rounded-xl bg-[var(--cm-surface-2)]">
              <p className="font-extrabold text-base">{user.stats.tasksPostedConfirmed}</p>
              <p className="text-[var(--cm-ink-muted)]">Confirmed Posts</p>
            </div>
            <div className="p-2 rounded-xl bg-[var(--cm-surface-2)]">
              <p className="font-extrabold text-base">{user.stats.honestConfirmations}</p>
              <p className="text-[var(--cm-ink-muted)]">Peer Helps</p>
            </div>
          </div>
        </div>
      </section>

      <section className="cm-card rounded-2xl p-5 space-y-4" aria-label="Opt-in class leaderboard">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[var(--cm-amber)]" aria-hidden="true" />
              Opt-In Helpers &amp; Consistency Board
            </h3>
            <p className="text-xs text-[var(--cm-ink-muted)]">
              Ranks streaks, on-time completions, and verified helping — zero public shaming.
            </p>
          </div>
          {!user.settings.leaderboardOptIn && (
            <button
              type="button"
              onClick={() => store.updateSettings({ leaderboardOptIn: true })}
              className="px-3.5 py-1.5 rounded-xl bg-[var(--cm-teal-bright)] text-white text-xs font-semibold cursor-pointer"
            >
              Opt In to Leaderboard
            </button>
          )}
        </div>

        {optedInMembers.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--cm-ink-muted)]">
            No classmates have opted in yet. Opt in above or in Settings to celebrate consistency!
          </div>
        ) : (
          <ul className="space-y-2.5">
            {optedInMembers.map((member, index) => (
              <li
                key={member.uid}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--cm-surface-2)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0"
                    style={{
                      backgroundColor: index === 0 ? '#FFB347' : 'var(--cm-surface)',
                      color: index === 0 ? '#14213D' : 'var(--cm-ink)',
                    }}
                  >
                    #{index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">
                      {member.name} {member.uid === user.uid && '(You)'}
                    </p>
                    <p className="text-[11px] text-[var(--cm-ink-muted)]">
                      {member.stats.level} · {member.stats.streak}d streak ·{' '}
                      <span className="inline-flex items-center gap-0.5">
                        <HeartHandshake className="w-3 h-3 inline" aria-hidden="true" />
                        {member.stats.honestConfirmations} helps
                      </span>
                    </p>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[var(--cm-teal)]">
                  {member.score} pts
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
