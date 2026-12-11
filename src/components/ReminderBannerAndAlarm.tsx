import { Bell, BellRing, Clock, HandHelping, Play, Volume2, X } from 'lucide-react';
import { formatTimeRemaining } from '../lib/urgency';
import type { EvaluatedTaskReminder } from '../lib/reminderEngine';
import type { BuddyNudge, TaskItem } from '../types/models';

interface ReminderBannerProps {
  reminders: EvaluatedTaskReminder[];
  nudges: BuddyNudge[];
  notifStatusNote: string | null;
  onEnableNotifications: () => void;
  onOpenTask: (task: TaskItem) => void;
  onDismissBanner: (taskId: string) => void;
}

export function ReminderBanner({
  reminders,
  nudges,
  notifStatusNote,
  onEnableNotifications,
  onOpenTask,
  onDismissBanner,
}: ReminderBannerProps) {
  const nonAlarm = reminders.filter((r) => r.decision.mode !== 'alarm');
  const showPermissionAsk =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'default';

  if (nonAlarm.length === 0 && nudges.length === 0 && !showPermissionAsk) {
    return null;
  }

  return (
    <section aria-label="In-app reminders and nudges" className="space-y-2">
      {showPermissionAsk && (
        <div className="cm-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 bg-[var(--cm-teal-soft)]">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
            <Bell className="w-4 h-4 text-[var(--cm-teal)] shrink-0" aria-hidden="true" />
            <span>
              Enable browser notifications &amp; install the PWA for reliable campus alerts.
            </span>
          </div>
          <button
            type="button"
            onClick={onEnableNotifications}
            className="px-3 py-1.5 rounded-xl bg-[var(--cm-teal-bright)] text-white text-xs font-semibold cursor-pointer"
          >
            Enable Alerts
          </button>
        </div>
      )}

      {notifStatusNote && (
        <p className="text-xs text-[var(--cm-ink-muted)] px-1">{notifStatusNote}</p>
      )}

      {nudges.slice(0, 2).map((nudge) => (
        <div
          key={nudge.id}
          className="cm-card rounded-2xl p-3.5 border-l-4 flex flex-wrap items-center justify-between gap-2"
          style={{ borderLeftColor: 'var(--cm-amber-bright)' }}
        >
          <div className="text-xs sm:text-sm">
            <span className="font-bold text-[var(--cm-amber)]">Buddy Nudge from {nudge.fromName}: </span>
            <span>{nudge.message}</span>
          </div>
        </div>
      ))}

      {nonAlarm.slice(0, 2).map(({ task, decision }) => (
        <div
          key={task.id}
          role="status"
          className="cm-card rounded-2xl p-3.5 border-l-4 flex flex-wrap items-center justify-between gap-2"
          style={{
            borderLeftColor: decision.band === 'alert' ? 'var(--cm-amber-bright)' : 'var(--cm-teal-bright)',
          }}
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--cm-ink-muted)]">
              {decision.mode === 'digest'
                ? 'Morning Digest (Calm)'
                : decision.mode === 'hourly'
                  ? 'Hourly Alert (Unopened)'
                  : 'Reduced Reminder'}
            </p>
            <button
              type="button"
              onClick={() => onOpenTask(task)}
              className="text-sm font-bold hover:text-[var(--cm-teal)] text-left cursor-pointer"
            >
              {task.title} · {formatTimeRemaining(task.dueAt)}
            </button>
          </div>
          <button
            type="button"
            aria-label={`Dismiss reminder for ${task.title}`}
            onClick={() => onDismissBanner(task.id)}
            className="p-1.5 rounded-lg hover:bg-[var(--cm-surface-2)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </section>
  );
}

interface DangerAlarmModalProps {
  item: EvaluatedTaskReminder;
  onDoingItNow: (taskId: string) => void;
  onNeedHelp: (taskId: string) => void;
  onSnooze: (taskId: string) => void;
  onReplaySound: () => void;
  onClose: () => void;
}

export function DangerAlarmModal({
  item,
  onDoingItNow,
  onNeedHelp,
  onSnooze,
  onReplaySound,
  onClose,
}: DangerAlarmModalProps) {
  const { task, decision } = item;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="danger-alarm-title"
    >
      <div className="cm-card w-full max-w-md rounded-2xl p-6 border-2 border-[var(--cm-danger)] space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 text-[var(--cm-danger)]">
            <BellRing className="w-6 h-6 animate-cm-wobble" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider">
                Danger Band Alarm (&le; 3h left)
              </p>
              <h2 id="danger-alarm-title" className="text-lg font-extrabold text-[var(--cm-ink)]">
                {task.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Minimize alarm"
            className="p-1.5 rounded-lg hover:bg-[var(--cm-surface-2)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[var(--cm-ink-muted)]">
          <strong>{task.subject}</strong> · {formatTimeRemaining(task.dueAt)}. Choose an action to
          quiet this alarm:
        </p>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onDoingItNow(task.id)}
            className="w-full py-2.5 px-4 rounded-xl bg-[var(--cm-teal-bright)] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            Doing It Now (Stop Alarm)
          </button>

          <button
            type="button"
            onClick={() => onNeedHelp(task.id)}
            className="w-full py-2.5 px-4 rounded-xl bg-[var(--cm-amber-soft)] text-[var(--cm-amber)] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <HandHelping className="w-4 h-4" aria-hidden="true" />
            Need Help (Pause &amp; Flag)
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!decision.canSnooze}
              onClick={() => onSnooze(task.id)}
              className="flex-1 py-2 px-3 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-2)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {decision.canSnooze
                ? `Snooze 15m (${decision.snoozesRemaining} left)`
                : 'Max Snoozes Reached'}
            </button>
            <button
              type="button"
              onClick={onReplaySound}
              aria-label="Replay alarm sound"
              className="px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-2)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              Sound
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
