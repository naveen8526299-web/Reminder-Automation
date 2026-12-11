import { CheckCircle2, Clock } from 'lucide-react';
import { rankTasksByUrgency } from '../lib/urgency';
import type { TaskItem, UserRole } from '../types/models';
import { TaskCard } from './TaskCard';

interface TodayViewProps {
  tasks: TaskItem[];
  completedTaskIds: Set<string>;
  currentUid: string;
  currentRole: UserRole | undefined;
  onOpenTask: (task: TaskItem) => void;
  onConfirmTask: (task: TaskItem) => void;
  onRejectTask: (task: TaskItem) => void;
}

export function TodayView({
  tasks,
  completedTaskIds,
  currentUid,
  currentRole,
  onOpenTask,
  onConfirmTask,
  onRejectTask,
}: TodayViewProps) {
  const activeConfirmed = tasks.filter((t) => t.status === 'confirmed');
  const pendingTasks = tasks.filter((t) => t.status === 'pending');
  const ranked = rankTasksByUrgency(activeConfirmed, completedTaskIds);

  const counts = {
    danger: ranked.filter((r) => !r.completed && r.band === 'danger').length,
    alert: ranked.filter((r) => !r.completed && r.band === 'alert').length,
    calm: ranked.filter((r) => !r.completed && r.band === 'calm').length,
  };

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-3 gap-3" aria-label="Priority band summary">
        <div className="cm-card rounded-2xl p-3.5 border-l-4" style={{ borderLeftColor: 'var(--cm-danger)' }}>
          <p className="text-[11px] font-bold uppercase text-[var(--cm-danger)]">Danger (&le;3h)</p>
          <p className="text-2xl font-extrabold">{counts.danger}</p>
        </div>
        <div className="cm-card rounded-2xl p-3.5 border-l-4" style={{ borderLeftColor: 'var(--cm-amber)' }}>
          <p className="text-[11px] font-bold uppercase text-[var(--cm-amber)]">Alert (&le;24h)</p>
          <p className="text-2xl font-extrabold">{counts.alert}</p>
        </div>
        <div className="cm-card rounded-2xl p-3.5 border-l-4" style={{ borderLeftColor: 'var(--cm-teal)' }}>
          <p className="text-[11px] font-bold uppercase text-[var(--cm-teal)]">Calm (&gt;24h)</p>
          <p className="text-2xl font-extrabold">{counts.calm}</p>
        </div>
      </section>

      {pendingTasks.length > 0 && (
        <section className="space-y-3" aria-label="Needs peer confirmation">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--cm-amber)]" aria-hidden="true" />
              Needs Class Confirmation ({pendingTasks.length})
            </h2>
            <span className="text-xs text-[var(--cm-ink-muted)]">
              2 peers or 1 CR/Teacher
            </span>
          </div>
          <div className="space-y-3">
            {pendingTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                band="alert"
                completed={completedTaskIds.has(task.id)}
                currentUid={currentUid}
                currentRole={currentRole}
                onOpen={onOpenTask}
                onConfirm={onConfirmTask}
                onReject={onRejectTask}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3" aria-label="Today ranked by urgency">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Today · Ranked by Urgency</h2>
          <span className="text-xs text-[var(--cm-ink-muted)]">Time + Effort + Type</span>
        </div>

        {ranked.length === 0 ? (
          <div className="cm-card rounded-2xl p-8 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-[var(--cm-teal)]" aria-hidden="true" />
            <p className="font-bold">All clear, Machi!</p>
            <p className="text-sm text-[var(--cm-ink-muted)]">
              No confirmed class tasks yet. Post one or confirm a pending post above.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {ranked.map((item) => (
              <TaskCard
                key={item.task.id}
                task={item.task}
                band={item.band}
                urgencyScore={item.urgencyScore}
                completed={item.completed}
                currentUid={currentUid}
                currentRole={currentRole}
                onOpen={onOpenTask}
                onConfirm={onConfirmTask}
                onReject={onRejectTask}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
