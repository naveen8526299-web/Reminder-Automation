import { useState, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, FileUp, Loader2, ShieldCheck } from 'lucide-react';
import { applyCompletionToStats } from '../lib/gamification';
import { store } from '../services/dataService';
import type { CompletionItem, TaskItem, UserProfile, UserRole } from '../types/models';

interface ProofUploadSectionProps {
  task: TaskItem;
  user: UserProfile;
  role: UserRole | undefined;
  completions: CompletionItem[];
}

export function ProofUploadSection({
  task,
  user,
  role,
  completions,
}: ProofUploadSectionProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const taskCompletions = completions.filter((c) => c.taskId === task.id);
  const myCompletion = taskCompletions.find((c) => c.uid === user.uid);
  const isReviewer = role === 'captain' || role === 'teacher';

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNote(null);
    setUploading(true);
    try {
      const { completion, usedFirestoreFallback } = await store.submitCompletionProof({
        task,
        file,
      });

      const onTime = Date.now() <= Date.parse(task.dueAt);
      const nextStats = applyCompletionToStats(user.stats, {
        onTime,
        confidence: completion.aiCheck.confidence,
      });
      await store.updateStats(nextStats);

      setNote(
        usedFirestoreFallback
          ? 'Proof saved via compressed client fallback (<300 KB). XP updated!'
          : 'Proof uploaded and checked. XP updated!',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Proof upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleReview(completionId: string, status: 'approved' | 'needs_review') {
    await store.reviewCompletion(completionId, status);
  }

  return (
    <section className="rounded-xl p-4 border border-[var(--cm-border)] space-y-3" aria-label="Proof upload and check">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <FileUp className="w-4 h-4 text-[var(--cm-teal)]" aria-hidden="true" />
          Upload Proof (Photo or PDF)
        </h3>
        <span className="text-[11px] font-semibold text-[var(--cm-ink-muted)]">
          Basic relevance check — NOT a guarantee of completion
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-xl p-2.5 bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] text-xs font-medium">
          {error}
        </div>
      )}

      {note && (
        <div role="status" className="rounded-xl p-2.5 bg-[var(--cm-teal-soft)] text-[var(--cm-teal)] text-xs font-medium">
          {note}
        </div>
      )}

      <div className="rounded-xl p-3 bg-[var(--cm-surface-2)] space-y-2">
        <label htmlFor="proof-file-input" className="block text-xs font-semibold">
          {myCompletion ? 'Replace Your Proof' : 'Attach Photo or PDF Proof'}
        </label>
        <input
          id="proof-file-input"
          type="file"
          accept="image/*,application/pdf"
          disabled={uploading}
          onChange={handleFileSelect}
          className="block w-full text-xs"
        />
        {uploading && (
          <p className="text-xs text-[var(--cm-teal)] inline-flex items-center gap-1.5 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            Running basic AI relevance check &amp; saving proof...
          </p>
        )}
      </div>

      {myCompletion && (
        <div className="rounded-xl p-3 bg-[var(--cm-bg)] border border-[var(--cm-border)] space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold flex items-center gap-1.5">
              {myCompletion.status === 'needs_review' ? (
                <AlertCircle className="w-4 h-4 text-[var(--cm-amber)]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[var(--cm-teal)]" aria-hidden="true" />
              )}
              Status: <span className="capitalize">{myCompletion.status.replace('_', ' ')}</span>
            </span>
            <span className="text-[var(--cm-ink-muted)]">
              Confidence: {Math.round(myCompletion.aiCheck.confidence * 100)}%
            </span>
          </div>
          <p className="text-[var(--cm-ink-muted)]">
            <strong>Basic relevance check (not a completion guarantee):</strong>{' '}
            {myCompletion.aiCheck.reason}
          </p>
        </div>
      )}

      {isReviewer && taskCompletions.length > 0 && (
        <div className="pt-2 border-t border-[var(--cm-border)] space-y-2">
          <p className="text-xs font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--cm-amber)]" aria-hidden="true" />
            Captain / Teacher Review Queue ({taskCompletions.length})
          </p>
          {taskCompletions.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--cm-surface-2)] text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold truncate">
                  {c.userName || c.uid} · {c.proofFileName}
                </p>
                <p className="text-[11px] text-[var(--cm-ink-muted)]">
                  {c.status} ({Math.round(c.aiCheck.confidence * 100)}%) — {c.aiCheck.reason}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleReview(c.id, 'approved')}
                  className="px-2.5 py-1 rounded-lg bg-[var(--cm-teal-bright)] text-white font-semibold cursor-pointer"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleReview(c.id, 'needs_review')}
                  className="px-2.5 py-1 rounded-lg bg-[var(--cm-amber-soft)] text-[var(--cm-amber)] font-semibold cursor-pointer"
                >
                  Flag Review
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
