import { CheckCircle2, Clock, Flame, ShieldAlert, ThumbsUp, XCircle } from 'lucide-react';
import { canConfirmTask } from '../lib/taskConfirmation';
import { formatTimeRemaining } from '../lib/urgency';
import type { PriorityBand, TaskItem, UserRole } from '../types/models';

interface TaskCardProps {
  task: TaskItem;
  band: PriorityBand;
  urgencyScore?: number;
  completed: boolean;
  currentUid: string;
  currentRole: UserRole | undefined;
  onOpen: (task: TaskItem) => void;
  onConfirm: (task: TaskItem) => void;
  onReject: (task: TaskItem) => void;
}

const BAND_STYLES: Record<PriorityBand, { label: string; bg: string; fg: string }> = {
  calm: { label: 'Calm', bg: 'var(--cm-teal-soft)', fg: 'var(--cm-teal)' },
  alert: { label: 'Alert', bg: 'var(--cm-amber-soft)', fg: 'var(--cm-amber)' },
  danger: { label: 'Danger', bg: 'var(--cm-danger-soft)', fg: 'var(--cm-danger)' },
};

export function TaskCard({
  task,
  band,
  urgencyScore,
  completed,
  currentUid,
  currentRole,
  onOpen,
  onConfirm,
  onReject,
}: TaskCardProps) {
  const style = BAND_STYLES[band];
  const allowConfirm = canConfirmTask(task, currentUid, currentRole);
  const canReject =
    task.status === 'pending' &&
    (currentRole === 'captain' || currentRole === 'teacher' || task.createdBy === currentUid);

  const confirmerNames = task.confirmations.map(
    (uid) => task.confirmationNames?.[uid] || uid,
  );

  return (
    <article className="cm-card rounded-2xl p-4 space-y-3 transition">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold"
              style={{ backgroundColor: style.bg, color: style.fg }}
            >
              {band === 'danger' && <Flame className="w-3.5 h-3.5" aria-hidden="true" />}
              {band === 'alert' && <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />}
              {style.label}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[var(--cm-surface-2)] text-[11px] font-semibold uppercase tracking-wide">
              {task.type}
            </span>
            <span className="text-xs font-medium text-[var(--cm-ink-muted)] truncate">
              {task.subject}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpen(task)}
            className="text-left text-base sm:text-lg font-bold hover:text-[var(--cm-teal)] cursor-pointer block"
          >
            {task.title}
          </button>
        </div>

        <div className="text-right shrink-0">
          {completed ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--cm-teal-soft)] text-[var(--cm-teal)] text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Done
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: style.fg }}>
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {formatTimeRemaining(task.dueAt)}
            </span>
          )}
          {typeof urgencyScore === 'number' && !completed && (
            <p className="text-[11px] text-[var(--cm-ink-muted)] mt-0.5">
              Score {Math.round(urgencyScore)} · {task.effortHours}h
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--cm-border)] text-xs">
        <div className="text-[var(--cm-ink-muted)] space-y-0.5">
          <p>
            Posted by <strong>{task.createdByName || task.createdBy}</strong> via {task.source}
          </p>
          <p>
            Status:{' '}
            <strong
              className={
                task.status === 'confirmed'
                  ? 'text-[var(--cm-teal)]'
                  : task.status === 'rejected'
                    ? 'text-[var(--cm-danger)]'
                    : 'text-[var(--cm-amber)]'
              }
            >
              {task.status === 'confirmed'
                ? 'Confirmed'
                : task.status === 'rejected'
                  ? 'Rejected'
                  : `Pending (${task.confirmations.length}/2 peers or CR)`}
            </strong>
            {confirmerNames.length > 0 && (
              <span> · Confirmed by: {confirmerNames.join(', ')}</span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {allowConfirm && (
            <button
              type="button"
              onClick={() => onConfirm(task)}
              className="px-3 py-1.5 rounded-xl bg-[var(--cm-teal-bright)] text-white font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
            >
              <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
              {currentRole === 'captain' || currentRole === 'teacher'
                ? 'Approve Task'
                : 'Confirm (+1)'}
            </button>
          )}
          {canReject && (
            <button
              type="button"
              onClick={() => onReject(task)}
              className="px-2.5 py-1.5 rounded-xl bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Reject
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpen(task)}
            className="px-3 py-1.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-2)] font-semibold cursor-pointer"
          >
            Open
          </button>
        </div>
      </div>
    </article>
  );
}
