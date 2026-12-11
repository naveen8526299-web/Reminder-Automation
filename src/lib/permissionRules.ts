import type { ClassGroup, TaskItem, TaskStatus } from '../types/models';

/** Mirrors Firestore rule: only class members read class data. */
export function canReadClassData(actorUid: string | null, classGroup: ClassGroup): boolean {
  if (!actorUid) return false;
  return Boolean(classGroup.members[actorUid]);
}

/** Mirrors Firestore rule: users write only their own user doc. */
export function canWriteUserDoc(actorUid: string | null, targetUid: string): boolean {
  return Boolean(actorUid && actorUid === targetUid);
}

/** Mirrors Firestore rule: class members create completions only for themselves. */
export function canCreateCompletion(
  actorUid: string | null,
  completionUid: string,
  classGroup: ClassGroup,
): boolean {
  if (!actorUid || actorUid !== completionUid) return false;
  return Boolean(classGroup.members[actorUid]);
}

/** Mirrors Firestore rule for task confirmation status transitions. */
export function canTransitionTaskConfirmation(params: {
  actorUid: string | null;
  classGroup: ClassGroup;
  prevTask: TaskItem;
  nextStatus: TaskStatus;
  nextConfirmations: string[];
}): boolean {
  const { actorUid, classGroup, prevTask, nextStatus, nextConfirmations } = params;
  if (!actorUid) return false;
  const role = classGroup.members[actorUid];
  if (!role) return false;

  if (role === 'captain' || role === 'teacher') {
    return nextStatus === 'confirmed' || nextStatus === 'rejected';
  }

  if (nextStatus === 'rejected') {
    return prevTask.createdBy === actorUid;
  }

  if (prevTask.status !== 'pending') return false;
  if (actorUid === prevTask.createdBy) return false;
  if (prevTask.confirmations.includes(actorUid)) return false;
  if (!nextConfirmations.includes(actorUid)) return false;
  if (nextConfirmations.includes(prevTask.createdBy)) return false;
  if (nextConfirmations.length !== prevTask.confirmations.length + 1) return false;
  if (!prevTask.confirmations.every((id) => nextConfirmations.includes(id))) return false;

  if (nextStatus === 'pending') {
    return nextConfirmations.length < 2;
  }
  if (nextStatus === 'confirmed') {
    return nextConfirmations.length >= 2;
  }
  return false;
}
