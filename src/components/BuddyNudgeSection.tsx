import { useState, type FormEvent } from 'react';
import { BellRing, ShieldOff } from 'lucide-react';
import { store } from '../services/dataService';
import type { ClassGroup, TaskItem } from '../types/models';

interface BuddyNudgeSectionProps {
  classGroup: ClassGroup;
  task: TaskItem;
  currentUid: string;
}

export function BuddyNudgeSection({
  classGroup,
  task,
  currentUid,
}: BuddyNudgeSectionProps) {
  const [targetUid, setTargetUid] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const classmates = Object.values(classGroup.memberProfiles).filter(
    (m) => m.uid !== currentUid,
  );
  const consented = classmates.filter((m) => m.buddyNudgeConsent);
  const selectedTarget = consented.find((m) => m.uid === targetUid) ?? consented[0];

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!selectedTarget) return;
    setSending(true);
    setStatus(null);
    try {
      await store.sendBuddyNudge({
        classId: classGroup.id,
        taskId: task.id,
        taskTitle: task.title,
        toUid: selectedTarget.uid,
        message: message.trim() || `Machi, gentle reminder for "${task.title}"!`,
      });
      setMessage('');
      setStatus(`Sent buddy nudge to ${selectedTarget.name}.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Failed to nudge classmate.');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="rounded-xl p-4 border border-[var(--cm-border)] space-y-3" aria-label="Buddy nudge">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <BellRing className="w-4 h-4 text-[var(--cm-amber)]" aria-hidden="true" />
          Buddy Nudge (Consent-Only)
        </h3>
        <span className="text-[11px] text-[var(--cm-ink-muted)]">
          {consented.length}/{classmates.length} opted in
        </span>
      </div>

      {consented.length === 0 ? (
        <p className="text-xs text-[var(--cm-ink-muted)] flex items-center gap-1.5">
          <ShieldOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          No classmates have enabled Buddy Nudge consent yet.
        </p>
      ) : (
        <form onSubmit={handleSend} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label htmlFor="nudge-target" className="block text-[11px] font-semibold mb-1">
                Consented Classmate
              </label>
              <select
                id="nudge-target"
                value={selectedTarget?.uid ?? ''}
                onChange={(e) => setTargetUid(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-xs font-semibold"
              >
                {consented.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="nudge-message" className="block text-[11px] font-semibold mb-1">
                Friendly Message
              </label>
              <input
                id="nudge-message"
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Machi, 1 hour left!"
                className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={sending}
            className="px-3.5 py-2 rounded-xl bg-[var(--cm-amber-bright)] text-[#14213D] font-bold text-xs cursor-pointer disabled:opacity-50"
          >
            {sending ? 'Sending...' : 'Send Friendly Nudge'}
          </button>

          {status && <p className="text-xs text-[var(--cm-teal)] font-medium">{status}</p>}
        </form>
      )}
    </section>
  );
}
