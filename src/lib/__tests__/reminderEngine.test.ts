import { describe, expect, it } from 'vitest';
import {
  applySnooze,
  evaluateClassReminders,
  evaluateTaskReminder,
  isInQuietHours,
} from '../reminderEngine';
import type { TaskItem, UserSettings, UserTaskState } from '../../types/models';

const baseSettings: UserSettings = {
  quietStart: '22:00',
  quietEnd: '07:00',
  dailyAlertCap: 6,
  maxSnoozes: 2,
  soundId: 'temple-bell',
  buddyNudgeConsent: true,
  leaderboardOptIn: true,
  theme: 'light',
};

function makeTask(id: string, hoursFromNow: number, now: Date): TaskItem {
  const due = new Date(now.getTime() + hoursFromNow * 60 * 60 * 1000);
  return {
    id,
    classId: 'c1',
    title: `Task ${id}`,
    type: 'assignment',
    subject: 'OS',
    dueAt: due.toISOString(),
    effortHours: 2,
    createdBy: 'u2',
    source: 'text',
    rawText: 'Task',
    status: 'confirmed',
    confirmations: ['u3', 'u4'],
    createdAt: new Date(now.getTime() - 3600000).toISOString(),
  };
}

const emptyState = (taskId: string): UserTaskState => ({
  taskId,
  snoozesUsed: 0,
});

describe('reminderEngine', () => {
  it('detects quiet hours including overnight wrap (22:00 to 07:00)', () => {
    expect(isInQuietHours(new Date(2026, 11, 11, 23, 30), '22:00', '07:00')).toBe(true);
    expect(isInQuietHours(new Date(2026, 11, 11, 6, 45), '22:00', '07:00')).toBe(true);
    expect(isInQuietHours(new Date(2026, 11, 11, 9, 0), '22:00', '07:00')).toBe(false);
    expect(isInQuietHours(new Date(2026, 11, 11, 14, 0), '13:00', '15:00')).toBe(true);
  });

  it('never fires during quiet hours or when dailyAlertCap is reached', () => {
    const night = new Date(2026, 11, 11, 23, 0);
    const task = makeTask('t1', 2, night); // danger!
    const resQuiet = evaluateTaskReminder({
      task,
      state: emptyState('t1'),
      settings: baseSettings,
      alertsSentToday: 0,
      now: night,
    });
    expect(resQuiet.shouldAlert).toBe(false);
    expect(resQuiet.reason).toBe('quiet_hours');

    const day = new Date(2026, 11, 11, 10, 0);
    const resCap = evaluateTaskReminder({
      task: makeTask('t2', 2, day),
      state: emptyState('t2'),
      settings: baseSettings,
      alertsSentToday: 6,
      now: day,
    });
    expect(resCap.shouldAlert).toBe(false);
    expect(resCap.reason).toBe('daily_cap_reached');
  });

  it('sends one morning digest for Calm tasks (>24h)', () => {
    const morning = new Date(2026, 11, 11, 9, 0);
    const calmTask = makeTask('calm', 48, morning);
    const first = evaluateTaskReminder({
      task: calmTask,
      state: emptyState('calm'),
      settings: baseSettings,
      alertsSentToday: 0,
      now: morning,
    });
    expect(first.shouldAlert).toBe(true);
    expect(first.mode).toBe('digest');

    const secondSameDay = evaluateTaskReminder({
      task: calmTask,
      state: { ...emptyState('calm'), lastDigestDate: '2026-12-11' },
      settings: baseSettings,
      alertsSentToday: 1,
      now: new Date(2026, 11, 11, 14, 0),
    });
    expect(secondSameDay.shouldAlert).toBe(false);
  });

  it('alerts hourly for Alert tasks until opened, then drops to reduced (3h) frequency', () => {
    const now = new Date(2026, 11, 11, 12, 0);
    const alertTask = makeTask('alert', 10, now);

    // Never opened, notified 65m ago -> hourly fires
    const hourlyRes = evaluateTaskReminder({
      task: alertTask,
      state: {
        taskId: 'alert',
        snoozesUsed: 0,
        lastNotifiedAt: new Date(now.getTime() - 65 * 60000).toISOString(),
      },
      settings: baseSettings,
      alertsSentToday: 1,
      now,
    });
    expect(hourlyRes.shouldAlert).toBe(true);
    expect(hourlyRes.mode).toBe('hourly');

    // Opened, notified 90m ago -> suppressed until 180m
    const reducedWait = evaluateTaskReminder({
      task: alertTask,
      state: {
        taskId: 'alert',
        snoozesUsed: 0,
        openedAt: new Date(now.getTime() - 95 * 60000).toISOString(),
        lastNotifiedAt: new Date(now.getTime() - 90 * 60000).toISOString(),
      },
      settings: baseSettings,
      alertsSentToday: 2,
      now,
    });
    expect(reducedWait.shouldAlert).toBe(false);

    // Opened, notified 185m ago -> reduced fires
    const reducedFire = evaluateTaskReminder({
      task: alertTask,
      state: {
        taskId: 'alert',
        snoozesUsed: 0,
        openedAt: new Date(now.getTime() - 190 * 60000).toISOString(),
        lastNotifiedAt: new Date(now.getTime() - 185 * 60000).toISOString(),
      },
      settings: baseSettings,
      alertsSentToday: 2,
      now,
    });
    expect(reducedFire.shouldAlert).toBe(true);
    expect(reducedFire.mode).toBe('reduced');
  });

  it('triggers alarm for Danger tasks (<=3h) until user chooses doing_it_now or need_help', () => {
    const now = new Date(2026, 11, 11, 12, 0);
    const dangerTask = makeTask('danger', 2, now);

    const alarm = evaluateTaskReminder({
      task: dangerTask,
      state: emptyState('danger'),
      settings: baseSettings,
      alertsSentToday: 0,
      now,
    });
    expect(alarm.shouldAlert).toBe(true);
    expect(alarm.mode).toBe('alarm');

    const doing = evaluateTaskReminder({
      task: dangerTask,
      state: { taskId: 'danger', snoozesUsed: 0, response: 'doing_it_now' },
      settings: baseSettings,
      alertsSentToday: 1,
      now,
    });
    expect(doing.shouldAlert).toBe(false);
    expect(doing.reason).toBe('acknowledged');
  });

  it('enforces maxSnoozes strictly', () => {
    const now = new Date(2026, 11, 11, 12, 0);
    const s1 = applySnooze(emptyState('t1'), baseSettings, now, 15);
    expect(s1.allowed).toBe(true);
    expect(s1.nextState.snoozesUsed).toBe(1);

    const s2 = applySnooze(s1.nextState, baseSettings, now, 15);
    expect(s2.allowed).toBe(true);
    expect(s2.nextState.snoozesUsed).toBe(2);

    const s3 = applySnooze(s2.nextState, baseSettings, now, 15);
    expect(s3.allowed).toBe(false);
    expect(s3.nextState.snoozesUsed).toBe(2);
  });

  it('caps total alerts across all tasks to dailyAlertCap and prioritizes danger over calm', () => {
    const now = new Date(2026, 11, 11, 10, 0);
    const tasks = [
      makeTask('calm-1', 48, now),
      makeTask('calm-2', 72, now),
      makeTask('danger-1', 1.5, now),
    ];
    const results = evaluateClassReminders({
      tasks,
      taskStates: {},
      settings: { ...baseSettings, dailyAlertCap: 2 },
      alertsSentToday: 0,
      now,
    });

    expect(results).toHaveLength(2);
    expect(results[0].task.id).toBe('danger-1');
    expect(results[0].decision.mode).toBe('alarm');
  });
});
