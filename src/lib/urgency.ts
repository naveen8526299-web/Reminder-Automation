import type { PriorityBand, TaskItem, TaskType } from '../types/models';

const TYPE_WEIGHTS: Record<TaskType, number> = {
  exam: 1.8,
  project: 1.5,
  assignment: 1.35,
  hackathon: 1.3,
  homework: 1.1,
  bring: 1.05,
  event: 0.9,
};

export interface RankedTask {
  task: TaskItem;
  hoursLeft: number;
  band: PriorityBand;
  urgencyScore: number;
  completed: boolean;
}

/** Returns hours remaining until `dueAt` relative to `now` (negative when overdue). */
export function getHoursLeft(dueAt: string, now: Date = new Date()): number {
  const dueMs = Date.parse(dueAt);
  if (Number.isNaN(dueMs)) {
    return 9999;
  }
  return (dueMs - now.getTime()) / (1000 * 60 * 60);
}

/**
 * Classifies a task into Calm (>24h), Alert (<=24h and >3h), or Danger (<=3h and not done).
 * Completed tasks always resolve to 'calm'.
 */
export function getPriorityBand(
  dueAt: string,
  completed: boolean,
  now: Date = new Date(),
): PriorityBand {
  if (completed) return 'calm';
  const dueMs = Date.parse(dueAt);
  if (Number.isNaN(dueMs)) return 'calm';
  const hoursLeft = (dueMs - now.getTime()) / (1000 * 60 * 60);
  if (hoursLeft <= 3) return 'danger';
  if (hoursLeft <= 24) return 'alert';
  return 'calm';
}

/**
 * Pure urgency score combining hours left, estimated effort hours, and task type weight.
 * Higher score means more urgent.
 */
export function calculateUrgencyScore(task: TaskItem, now: Date = new Date()): number {
  const dueMs = Date.parse(task.dueAt);
  if (Number.isNaN(dueMs)) {
    return 0;
  }
  const hoursLeft = (dueMs - now.getTime()) / (1000 * 60 * 60);
  const typeWeight = TYPE_WEIGHTS[task.type] ?? 1.0;
  const effortFactor = 1 + Math.min(Math.max(task.effortHours, 0.25), 24) * 0.12;

  if (hoursLeft <= 0) {
    // Overdue tasks rise steadily above imminent tasks
    const overdueBoost = Math.min(Math.abs(hoursLeft), 72) * 3;
    return Math.round((150 + overdueBoost) * typeWeight * effortFactor * 100) / 100;
  }

  const timePressure = 120 / (hoursLeft + 1);
  return Math.round(timePressure * typeWeight * effortFactor * 100) / 100;
}

/** Ranks tasks with incomplete urgent items first, then completed items at the bottom. */
export function rankTasksByUrgency(
  tasks: TaskItem[],
  completedTaskIds: Set<string>,
  now: Date = new Date(),
): RankedTask[] {
  const mapped: RankedTask[] = tasks.map((task) => {
    const completed = completedTaskIds.has(task.id);
    return {
      task,
      hoursLeft: getHoursLeft(task.dueAt, now),
      band: getPriorityBand(task.dueAt, completed, now),
      urgencyScore: completed ? 0 : calculateUrgencyScore(task, now),
      completed,
    };
  });

  return mapped.sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (b.urgencyScore !== a.urgencyScore) return b.urgencyScore - a.urgencyScore;
    return Date.parse(a.task.dueAt) - Date.parse(b.task.dueAt);
  });
}

/** Formats remaining time into a concise student-friendly label. */
export function formatTimeRemaining(dueAt: string, now: Date = new Date()): string {
  const hours = getHoursLeft(dueAt, now);
  if (Number.isNaN(Date.parse(dueAt))) return 'No valid date';
  if (hours < -24) return `${Math.abs(Math.round(hours / 24))}d overdue`;
  if (hours < 0) return `${Math.max(1, Math.abs(Math.round(hours)))}h overdue`;
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m left`;
  if (hours < 24) return `${Math.round(hours)}h left`;
  const days = Math.floor(hours / 24);
  const remHours = Math.round(hours % 24);
  return remHours > 0 ? `${days}d ${remHours}h left` : `${days}d left`;
}
