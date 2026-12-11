import type { TaskItem, UserRole } from '../types/models';

/** Returns true if `actorUid` with `actorRole` is allowed to confirm `task`. */
export function canConfirmTask(
  task: TaskItem,
  actorUid: string,
  actorRole: UserRole | undefined,
): boolean {
  if (!actorRole || task.status !== 'pending') return false;
  if (actorRole === 'captain' || actorRole === 'teacher') {
    return true;
  }
  if (task.createdBy === actorUid) return false;
  return !task.confirmations.includes(actorUid);
}

/**
 * Applies a peer confirmation or captain/teacher approval to a pending task.
 * A task becomes 'confirmed' only when a captain/teacher approves it or 2 different
 * non-poster classmates confirm it.
 */
export function applyTaskConfirmation(
  task: TaskItem,
  actorUid: string,
  actorName: string,
  actorRole: UserRole | undefined,
): TaskItem {
  if (!canConfirmTask(task, actorUid, actorRole)) {
    throw new Error('Not allowed to confirm this task');
  }

  const nextConfirmations = task.confirmations.includes(actorUid)
    ? task.confirmations
    : [...task.confirmations, actorUid];

  const nextNames = {
    ...(task.confirmationNames ?? {}),
    [actorUid]: actorName,
  };

  const isAuthority = actorRole === 'captain' || actorRole === 'teacher';
  const distinctNonPoster = nextConfirmations.filter((uid) => uid !== task.createdBy);
  const nextStatus = isAuthority || distinctNonPoster.length >= 2 ? 'confirmed' : 'pending';

  return {
    ...task,
    status: nextStatus,
    confirmations: nextConfirmations,
    confirmationNames: nextNames,
  };
}

/** Rejects a pending task when invoked by a captain, teacher, or the original poster. */
export function rejectTask(
  task: TaskItem,
  actorUid: string,
  actorRole: UserRole | undefined,
): TaskItem {
  const canReject =
    actorRole === 'captain' || actorRole === 'teacher' || task.createdBy === actorUid;
  if (!canReject) {
    throw new Error('Only a captain, teacher, or the poster can reject a task');
  }
  return {
    ...task,
    status: 'rejected',
  };
}
