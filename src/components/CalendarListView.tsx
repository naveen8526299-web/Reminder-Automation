import { CalendarDays } from 'lucide-react';
import { getPriorityBand } from '../lib/urgency';
import type { TaskItem } from '../types/models';

interface CalendarListViewProps {
  tasks: TaskItem[];
  completedTaskIds: Set<string>;
  onOpenTask: (task: TaskItem) => void;
}

export function CalendarListView({
  tasks,
  completedTaskIds,
  onOpenTask,
}: CalendarListViewProps) {
  const active = [...tasks]
    .filter((t) => t.status !== 'rejected')
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));

  const groups = new Map<string, TaskItem[]>();
  for (const task of active) {
    const d = new Date(task.dueAt);
    const key = Number.isNaN(d.getTime())
      ? 'Unscheduled'
      : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    const list = groups.get(key) ?? [];
    list.push(task);
    groups.set(key, list);
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold flex items-center gap-2">
        <CalendarDays className="w-5 h-5 text-[var(--cm-teal)]" aria-hidden="true" />
        Upcoming Calendar List
      </h2>

      {active.length === 0 ? (
        <div className="cm-card rounded-2xl p-8 text-center text-sm text-[var(--cm-ink-muted)]">
          Nothing scheduled on your class calendar yet.
        </div>
      ) : (
        <div className="space-y-4">
          {Array.from(groups.entries()).map(([dayLabel, items]) => (
            <section key={dayLabel} className="cm-card rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cm-teal)]">
                {dayLabel}
              </h3>
              <ul className="divide-y divide-[var(--cm-border)]">
                {items.map((task) => {
                  const done = completedTaskIds.has(task.id);
                  const band = getPriorityBand(task.dueAt, done);
                  return (
                    <li key={task.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenTask(task)}
                        className="text-left min-w-0 flex-1 hover:text-[var(--cm-teal)] cursor-pointer"
                      >
                        <p className={`text-sm font-semibold truncate ${done ? 'line-through opacity-60' : ''}`}>
                          {task.title}
                        </p>
                        <p className="text-xs text-[var(--cm-ink-muted)]">
                          {task.subject} · {new Date(task.dueAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {task.status === 'pending' && ' · Pending confirmation'}
                        </p>
                      </button>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-bold capitalize shrink-0"
                        style={{
                          backgroundColor:
                            band === 'danger'
                              ? 'var(--cm-danger-soft)'
                              : band === 'alert'
                                ? 'var(--cm-amber-soft)'
                                : 'var(--cm-teal-soft)',
                          color:
                            band === 'danger'
                              ? 'var(--cm-danger)'
                              : band === 'alert'
                                ? 'var(--cm-amber)'
                                : 'var(--cm-teal)',
                        }}
                      >
                        {done ? 'Done' : band}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
