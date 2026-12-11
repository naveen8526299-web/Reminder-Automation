import { useState, type FormEvent } from 'react';
import { Check, Copy, Link2, Lock, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import { store } from '../services/dataService';
import type { ClassGroup, UserProfile, UserRole } from '../types/models';

interface ClassManagerProps {
  user: UserProfile;
  classes: ClassGroup[];
  activeClassId: string | null;
  onSelectClass: (id: string) => void;
  initialJoinCode?: string | null;
}

export function ClassManager({
  user,
  classes,
  activeClassId,
  onSelectClass,
  initialJoinCode,
}: ClassManagerProps) {
  const [className, setClassName] = useState('');
  const [creatorRole, setCreatorRole] = useState<'captain' | 'teacher'>('captain');
  const [joinCode, setJoinCode] = useState(initialJoinCode || '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeClass = classes.find((c) => c.id === activeClassId) ?? classes[0] ?? null;
  const myRole = activeClass ? activeClass.members[user.uid] : undefined;
  const canManageRoles =
    activeClass && (activeClass.ownerId === user.uid || myRole === 'teacher' || myRole === 'captain');

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!className.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const created = await store.createClass(className.trim(), creatorRole);
      onSelectClass(created.id);
      setClassName('');
      setFeedback({
        kind: 'success',
        text: `Created "${created.name}". Invite code: ${created.inviteCode}`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not create class.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const joined = await store.joinClassByCode(joinCode);
      onSelectClass(joined.id);
      setJoinCode('');
      setFeedback({ kind: 'success', text: `Joined "${joined.name}"!` });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not join class.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function copyInviteLink(cls: ClassGroup) {
    const url = `${window.location.origin}/?join=${cls.inviteCode}`;
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedId(cls.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function handleRoleChange(cls: ClassGroup, uid: string, role: UserRole) {
    await store.updateMemberRole(cls.id, uid, role);
  }

  async function handleRemove(cls: ClassGroup, uid: string) {
    await store.removeMember(cls.id, uid);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-[var(--cm-teal)]" aria-hidden="true" />
            Classes &amp; Roles
          </h2>
          <p className="text-xs text-[var(--cm-ink-muted)] flex items-center gap-1 mt-0.5">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            Private class spaces — only members can read tasks, confirmations, and proofs.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-xl p-3 text-sm font-medium ${
            feedback.kind === 'error'
              ? 'bg-[var(--cm-danger-soft)] text-[var(--cm-danger)]'
              : 'bg-[var(--cm-teal-soft)] text-[var(--cm-teal)]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <form onSubmit={handleCreate} className="cm-card rounded-2xl p-5 space-y-3">
          <h3 className="font-bold text-base">Create a Class</h3>
          <div>
            <label htmlFor="new-class-name" className="block text-xs font-semibold mb-1">
              Class / Section Name
            </label>
            <input
              id="new-class-name"
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="e.g. III ECE-A · PSG Tech"
              className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
              required
            />
          </div>
          <div>
            <label htmlFor="creator-role" className="block text-xs font-semibold mb-1">
              Your Role in this Class
            </label>
            <select
              id="creator-role"
              value={creatorRole}
              onChange={(e) => setCreatorRole(e.target.value as 'captain' | 'teacher')}
              className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
            >
              <option value="captain">Class Captain / CR</option>
              <option value="teacher">Faculty / Teacher</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-[var(--cm-teal-bright)] text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Create Class &amp; Invite Code
          </button>
        </form>

        <form onSubmit={handleJoin} className="cm-card rounded-2xl p-5 space-y-3">
          <h3 className="font-bold text-base">Join with Invite Code</h3>
          <div>
            <label htmlFor="join-code-input" className="block text-xs font-semibold mb-1">
              6-Character Invite Code
            </label>
            <input
              id="join-code-input"
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g. MACHI6"
              maxLength={12}
              className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm font-mono uppercase tracking-widest"
              required
            />
          </div>
          <p className="text-xs text-[var(--cm-ink-muted)]">
            Ask your Class Rep (CR) or teacher for the invite link or 6-letter code.
          </p>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-xl bg-[var(--cm-navy)] text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 hover:opacity-95 disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: '#14213D' }}
          >
            <Link2 className="w-4 h-4 text-[#FFB347]" aria-hidden="true" />
            Join Class
          </button>
        </form>
      </div>

      {activeClass ? (
        <section className="cm-card rounded-2xl p-5 space-y-4" aria-label="Active class roster">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--cm-border)]">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cm-teal)]">
                Active Class
              </span>
              <h3 className="text-lg font-bold">{activeClass.name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1.5 rounded-xl bg-[var(--cm-surface-2)] font-mono text-xs font-bold">
                Code: {activeClass.inviteCode}
              </span>
              <button
                type="button"
                onClick={() => copyInviteLink(activeClass)}
                className="px-3 py-1.5 rounded-xl border border-[var(--cm-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--cm-surface-2)] cursor-pointer"
              >
                {copiedId === activeClass.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--cm-teal)]" aria-hidden="true" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Invite Link
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {Object.entries(activeClass.members).map(([uid, role]) => {
              const profile = activeClass.memberProfiles[uid];
              const displayName = profile?.name || (uid === user.uid ? user.name : uid);
              const isSelf = uid === user.uid;
              const isOwner = uid === activeClass.ownerId;

              return (
                <div
                  key={uid}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--cm-surface-2)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[var(--cm-teal-bright)] text-white flex items-center justify-center text-xs font-bold shrink-0">
                      {displayName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {displayName} {isSelf && <span className="text-xs text-[var(--cm-teal)]">(You)</span>}
                      </p>
                      <p className="text-[11px] text-[var(--cm-ink-muted)] flex items-center gap-1">
                        {role !== 'student' && <ShieldCheck className="w-3 h-3 text-[var(--cm-amber)]" />}
                        <span className="capitalize">{role}</span>
                        {isOwner && ' · Owner'}
                      </p>
                    </div>
                  </div>

                  {canManageRoles && !isOwner && (
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Role for ${displayName}`}
                        value={role}
                        onChange={(e) => handleRoleChange(activeClass, uid, e.target.value as UserRole)}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface)] text-xs font-medium"
                      >
                        <option value="student">Student</option>
                        <option value="captain">Captain</option>
                        <option value="teacher">Teacher</option>
                      </select>
                      <button
                        type="button"
                        aria-label={`Remove ${displayName}`}
                        onClick={() => handleRemove(activeClass, uid)}
                        className="p-1.5 rounded-lg text-[var(--cm-danger)] hover:bg-[var(--cm-danger-soft)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="cm-card rounded-2xl p-6 text-center text-sm text-[var(--cm-ink-muted)]">
          You are not in a class yet. Create one or enter your CR&apos;s invite code above!
        </div>
      )}
    </div>
  );
}
