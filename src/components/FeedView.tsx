import { useState } from 'react';
import { ListFilter } from 'lucide-react';
import { getPriorityBand } from '../lib/urgency';
import type { TaskItem, TaskStatus, UserRole } from '../types/models';
import { TaskCard } from './TaskCard';

interface FeedViewProps {
  tasks: TaskItem[];
  completedTaskIds: Set<string>;
  currentUid: string;
  currentRole: UserRole | undefined;
  onOpenTask: (task: TaskItem) => void;
  onConfirmTask: (task: TaskItem) => void;
  onRejectTask: (task: TaskItem) => void;
}

export function FeedView({
  tasks,
  completedTaskIds,
  currentUid,
  currentRole,
  onOpenTask,
  onConfirmTask,
  onRejectTask,
}: FeedViewProps) {
  const [filter, setFilter] = useState<'all' | TaskStatus>('all');

  const sorted = [...tasks]
    .filter((t) => (filter === 'all' ? true : t.status === filter))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <ListFilter className="w-5 h-5 text-[var(--cm-teal)]" aria-hidden="true" />
          Class Feed
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'confirmed', 'pending', 'rejected'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                filter === status
                  ? 'bg-[var(--cm-teal-bright)] text-white'
                  : 'bg-[var(--cm-surface-2)] text-[var(--cm-ink-muted)]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="cm-card rounded-2xl p-8 text-center text-sm text-[var(--cm-ink-muted)]">
          No tasks match &ldquo;{filter}&rdquo;.
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((task) => {
            const done = completedTaskIds.has(task.id);
            return (
              <TaskCard
                key={task.id}
                task={task}
                band={getPriorityBand(task.dueAt, done)}
                completed={done}
                currentUid={currentUid}
                currentRole={currentRole}
                onOpen={onOpenTask}
                onConfirm={onConfirmTask}
                onReject={onRejectTask}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
