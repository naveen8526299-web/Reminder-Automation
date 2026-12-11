import { calculateUrgencyScore, getPriorityBand } from './urgency';
import type { PriorityBand, TaskItem, UserSettings, UserTaskState } from '../types/models';

export type ReminderMode = 'none' | 'digest' | 'hourly' | 'reduced' | 'alarm';

export interface ReminderDecision {
  shouldAlert: boolean;
  mode: ReminderMode;
  band: PriorityBand;
  reason: string;
  canSnooze: boolean;
  snoozesRemaining: number;
}

export interface EvaluatedTaskReminder {
  task: TaskItem;
  decision: ReminderDecision;
  urgencyScore: number;
}

function parseHhMm(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function localDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Checks whether `now` falls inside the configured quiet hours window.
 * Properly handles overnight ranges such as 22:00 -> 07:00.
 */
export function isInQuietHours(now: Date, quietStart: string, quietEnd: string): boolean {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = parseHhMm(quietStart);
  const endMinutes = parseHhMm(quietEnd);

  if (startMinutes === endMinutes) return false;
  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  // Overnight wrap (e.g., 22:00 to 07:00)
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

/** Evaluates whether a single task should fire a reminder right now. */
export function evaluateTaskReminder(params: {
  task: TaskItem;
  state: UserTaskState;
  settings: UserSettings;
  alertsSentToday: number;
  now?: Date;
}): ReminderDecision {
  const { task, state, settings, alertsSentToday } = params;
  const now = params.now ?? new Date();
  const snoozesRemaining = Math.max(0, settings.maxSnoozes - (state.snoozesUsed ?? 0));
  const canSnooze = snoozesRemaining > 0;
  const band = getPriorityBand(task.dueAt, Boolean(state.completed), now);

  if (state.completed || task.status !== 'confirmed') {
    return { shouldAlert: false, mode: 'none', band, reason: 'inactive_or_done', canSnooze, snoozesRemaining };
  }

  if (alertsSentToday >= settings.dailyAlertCap) {
    return { shouldAlert: false, mode: 'none', band, reason: 'daily_cap_reached', canSnooze, snoozesRemaining };
  }

  if (isInQuietHours(now, settings.quietStart, settings.quietEnd)) {
    return { shouldAlert: false, mode: 'none', band, reason: 'quiet_hours', canSnooze, snoozesRemaining };
  }

  if (state.snoozedUntil && now.getTime() < Date.parse(state.snoozedUntil)) {
    return { shouldAlert: false, mode: 'none', band, reason: 'snoozed', canSnooze, snoozesRemaining };
  }

  if (band === 'calm') {
    const todayKey = localDateKey(now);
    const alreadyDigested = state.lastDigestDate === todayKey;
    if (alreadyDigested || now.getHours() < 7) {
      return { shouldAlert: false, mode: 'none', band, reason: 'digest_already_sent', canSnooze, snoozesRemaining };
    }
    return { shouldAlert: true, mode: 'digest', band, reason: 'morning_digest', canSnooze, snoozesRemaining };
  }

  if (band === 'alert') {
    const lastMs = state.lastNotifiedAt ? Date.parse(state.lastNotifiedAt) : 0;
    const minsSinceLast = lastMs ? (now.getTime() - lastMs) / 60000 : Infinity;

    if (!state.openedAt) {
      if (minsSinceLast >= 60) {
        return { shouldAlert: true, mode: 'hourly', band, reason: 'hourly_unopened', canSnooze, snoozesRemaining };
      }
      return { shouldAlert: false, mode: 'none', band, reason: 'hourly_cooldown', canSnooze, snoozesRemaining };
    }

    // Once opened, drop to lower frequency (every 3 hours) until done
    if (minsSinceLast >= 180) {
      return { shouldAlert: true, mode: 'reduced', band, reason: 'reduced_after_open', canSnooze, snoozesRemaining };
    }
    return { shouldAlert: false, mode: 'none', band, reason: 'reduced_cooldown', canSnooze, snoozesRemaining };
  }

  // Danger band (<= 3h and not done)
  if (state.response === 'doing_it_now' || state.response === 'need_help') {
    return { shouldAlert: false, mode: 'none', band, reason: 'acknowledged', canSnooze, snoozesRemaining };
  }

  return { shouldAlert: true, mode: 'alarm', band, reason: 'danger_deadline', canSnooze, snoozesRemaining };
}

/** Applies a snooze if the user has not exceeded `settings.maxSnoozes`. */
export function applySnooze(
  state: UserTaskState,
  settings: UserSettings,
  now: Date = new Date(),
  snoozeMinutes: number = 15,
): { allowed: boolean; nextState: UserTaskState } {
  const used = state.snoozesUsed ?? 0;
  if (used >= settings.maxSnoozes) {
    return { allowed: false, nextState: state };
  }
  return {
    allowed: true,
    nextState: {
      ...state,
      snoozesUsed: used + 1,
      snoozedUntil: new Date(now.getTime() + snoozeMinutes * 60000).toISOString(),
    },
  };
}

/**
 * Evaluates all tasks and returns the prioritized list of reminders to emit
 * while strictly guaranteeing `alertsSentToday + emitted.length <= dailyAlertCap`.
 */
export function evaluateClassReminders(params: {
  tasks: TaskItem[];
  taskStates: Record<string, UserTaskState>;
  settings: UserSettings;
  alertsSentToday: number;
  now?: Date;
}): EvaluatedTaskReminder[] {
  const { tasks, taskStates, settings, alertsSentToday } = params;
  const now = params.now ?? new Date();
  const remainingCap = Math.max(0, settings.dailyAlertCap - alertsSentToday);
  if (remainingCap === 0) return [];

  const sortedTasks = [...tasks].sort(
    (a, b) => calculateUrgencyScore(b, now) - calculateUrgencyScore(a, now),
  );

  const triggered: EvaluatedTaskReminder[] = [];
  for (const task of sortedTasks) {
    if (triggered.length >= remainingCap) break;
    const state = taskStates[task.id] ?? { taskId: task.id, snoozesUsed: 0 };
    const decision = evaluateTaskReminder({
      task,
      state,
      settings,
      alertsSentToday: alertsSentToday + triggered.length,
      now,
    });
    if (decision.shouldAlert) {
      triggered.push({
        task,
        decision,
        urgencyScore: calculateUrgencyScore(task, now),
      });
    }
  }

  return triggered;
}
