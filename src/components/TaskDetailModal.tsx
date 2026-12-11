import type { ReactNode } from 'react';
import { Calendar, Clock, ThumbsUp, UserCheck, X } from 'lucide-react';
import { canConfirmTask } from '../lib/taskConfirmation';
import { formatTimeRemaining, getPriorityBand } from '../lib/urgency';
import type { TaskItem, UserRole } from '../types/models';

interface TaskDetailModalProps {
  task: TaskItem;
  completed: boolean;
  currentUid: string;
  currentRole: UserRole | undefined;
  onConfirm: (task: TaskItem) => void;
  onClose: () => void;
  extraSections?: ReactNode;
}

export function TaskDetailModal({
  task,
  completed,
  currentUid,
  currentRole,
  onConfirm,
  onClose,
  extraSections,
}: TaskDetailModalProps) {
  const band = getPriorityBand(task.dueAt, completed);
  const allowConfirm = canConfirmTask(task, currentUid, currentRole);
  const confirmerNames = task.confirmations.map(
    (uid) => task.confirmationNames?.[uid] || uid,
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
    >
      <div className="cm-card w-full max-w-2xl rounded-2xl p-5 sm:p-6 space-y-4 my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--cm-surface-2)] text-xs font-bold uppercase">
                {task.type}
              </span>
              <span className="text-xs font-semibold text-[var(--cm-teal)]">{task.subject}</span>
              <span className="text-xs text-[var(--cm-ink-muted)] capitalize">· {band} band</span>
            </div>
            <h2 id="task-detail-title" className="text-xl font-bold">
              {task.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="p-2 rounded-xl hover:bg-[var(--cm-surface-2)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-[var(--cm-surface-2)] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--cm-teal)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-[var(--cm-ink-muted)]">Due</p>
              <p className="font-semibold">{new Date(task.dueAt).toLocaleString()}</p>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[var(--cm-surface-2)] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--cm-amber)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-[var(--cm-ink-muted)]">Time &amp; Effort</p>
              <p className="font-semibold">
                {formatTimeRemaining(task.dueAt)} · {task.effortHours}h effort
              </p>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[var(--cm-surface-2)] flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[var(--cm-teal)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-[var(--cm-ink-muted)]">Confirmation</p>
              <p className="font-semibold capitalize">{task.status}</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl p-3.5 bg-[var(--cm-surface-2)] space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--cm-ink-muted)]">
            Original Classmate Post ({task.source})
          </p>
          <p className="text-sm">{task.rawText}</p>
          <p className="text-xs text-[var(--cm-ink-muted)]">
            Posted by <strong>{task.createdByName || task.createdBy}</strong>
            {confirmerNames.length > 0
              ? ` · Confirmed by ${confirmerNames.join(', ')}`
              : ' · Awaiting confirmation from 2 classmates or CR/Teacher'}
          </p>
          {allowConfirm && (
            <button
              type="button"
              onClick={() => onConfirm(task)}
              className="mt-2 px-3 py-1.5 rounded-xl bg-[var(--cm-teal-bright)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
              Confirm This Task
            </button>
          )}
        </div>

        {extraSections}
      </div>
    </div>
  );
}
