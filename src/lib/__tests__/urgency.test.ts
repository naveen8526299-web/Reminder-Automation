import { describe, expect, it } from 'vitest';
import {
  calculateUrgencyScore,
  getHoursLeft,
  getPriorityBand,
  rankTasksByUrgency,
} from '../urgency';
import type { TaskItem } from '../../types/models';

const NOW = new Date('2026-12-11T09:00:00+05:30');

function makeTask(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id: 'task-1',
    classId: 'class-1',
    title: 'OS Lab Record',
    type: 'assignment',
    subject: 'Operating Systems',
    dueAt: '2026-12-12T15:00:00+05:30',
    effortHours: 2,
    createdBy: 'u1',
    source: 'text',
    rawText: 'Submit OS lab record tomorrow 3pm',
    status: 'confirmed',
    confirmations: ['u2', 'u3'],
    createdAt: '2026-12-11T08:00:00+05:30',
    ...overrides,
  };
}

describe('urgency scoring and priority bands', () => {
  it('computes hours left accurately', () => {
    const due = '2026-12-11T11:30:00+05:30';
    expect(getHoursLeft(due, NOW)).toBeCloseTo(2.5, 5);
  });

  it('assigns Calm (>24h), Alert (<=24h and >3h), and Danger (<=3h and not done)', () => {
    expect(getPriorityBand('2026-12-12T10:00:00+05:30', false, NOW)).toBe('calm'); // 25h left
    expect(getPriorityBand('2026-12-12T09:00:00+05:30', false, NOW)).toBe('alert'); // exactly 24h left
    expect(getPriorityBand('2026-12-11T15:00:00+05:30', false, NOW)).toBe('alert'); // 6h left
    expect(getPriorityBand('2026-12-11T12:00:00+05:30', false, NOW)).toBe('danger'); // exactly 3h left
    expect(getPriorityBand('2026-12-11T08:00:00+05:30', false, NOW)).toBe('danger'); // overdue (-1h)
  });

  it('drops completed task back to calm band', () => {
    expect(getPriorityBand('2026-12-11T10:00:00+05:30', true, NOW)).toBe('calm');
  });

  it('gives higher urgency score to nearer deadlines, higher effort, and heavier type weights (exam > homework)', () => {
    const examSoon = makeTask({
      id: 'exam',
      type: 'exam',
      effortHours: 6,
      dueAt: '2026-12-11T13:00:00+05:30', // 4h
    });
    const hwSoon = makeTask({
      id: 'hw',
      type: 'homework',
      effortHours: 1,
      dueAt: '2026-12-11T13:00:00+05:30', // 4h
    });
    const hwLater = makeTask({
      id: 'later',
      type: 'homework',
      effortHours: 1,
      dueAt: '2026-12-14T09:00:00+05:30', // 72h
    });

    expect(calculateUrgencyScore(examSoon, NOW)).toBeGreaterThan(calculateUrgencyScore(hwSoon, NOW));
    expect(calculateUrgencyScore(hwSoon, NOW)).toBeGreaterThan(calculateUrgencyScore(hwLater, NOW));
  });

  it('ranks incomplete tasks before completed tasks and sorts descending by urgency score', () => {
    const completedUrgent = makeTask({
      id: 'done-urgent',
      type: 'exam',
      dueAt: '2026-12-11T10:00:00+05:30',
    });
    const dangerTask = makeTask({
      id: 'danger-1',
      type: 'assignment',
      dueAt: '2026-12-11T11:00:00+05:30',
      effortHours: 3,
    });
    const calmTask = makeTask({
      id: 'calm-1',
      type: 'event',
      dueAt: '2026-12-15T10:00:00+05:30',
      effortHours: 1,
    });

    const ranked = rankTasksByUrgency(
      [calmTask, completedUrgent, dangerTask],
      new Set(['done-urgent']),
      NOW,
    );

    expect(ranked.map((r) => r.task.id)).toEqual(['danger-1', 'calm-1', 'done-urgent']);
    expect(ranked[0].band).toBe('danger');
    expect(ranked[1].band).toBe('calm');
    expect(ranked[2].completed).toBe(true);
  });

  it('handles invalid date strings gracefully without NaN', () => {
    const broken = makeTask({ dueAt: 'not-a-date' });
    expect(Number.isFinite(calculateUrgencyScore(broken, NOW))).toBe(true);
    expect(getPriorityBand('not-a-date', false, NOW)).toBe('calm');
  });
});
