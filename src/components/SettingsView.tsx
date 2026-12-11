import { useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Download,
  Moon,
  RotateCcw,
  Settings as SettingsIcon,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import { BUILT_IN_SOUNDS, playReminderSound } from '../lib/soundEngine';
import { readFileAsEncoded } from '../lib/imageUtils';
import { store } from '../services/dataService';
import type { SoundId, UserProfile } from '../types/models';

interface SettingsViewProps {
  user: UserProfile;
  mode: 'firebase' | 'demo';
}

export function SettingsView({ user, mode }: SettingsViewProps) {
  const s = user.settings;
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function savePatch(patch: Partial<UserProfile['settings']>, msg?: string) {
    setErrorMsg(null);
    try {
      await store.updateSettings(patch);
      if (msg) setStatusMsg(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save setting');
    }
  }

  async function handleCustomSoundUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (!file.type.startsWith('audio/')) {
      setErrorMsg('Please select an audio file (MP3, WAV, M4A, OGG).');
      return;
    }
    try {
      const encoded = await readFileAsEncoded(file, 512 * 1024); // 512 KB cap for custom sound
      await savePatch(
        {
          soundId: 'custom',
          customSoundDataUrl: encoded.dataUrl,
          customSoundName: file.name,
        },
        `Custom alarm sound "${file.name}" saved.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load audio file.');
    }
  }

  function handleExport() {
    const json = store.exportMyData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `college-machi-data-${user.uid}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported your College Machi data as JSON.');
  }

  async function handleDeleteConfirmed() {
    setDeleting(true);
    setErrorMsg(null);
    try {
      await store.deleteMyData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete your data.');
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-[var(--cm-teal)]" aria-hidden="true" />
          Settings &amp; Privacy
        </h2>
        {mode === 'demo' && (
          <button
            type="button"
            onClick={() => {
              store.resetDemoData();
              setStatusMsg('DEMO sample data reset to defaults.');
            }}
            className="px-3 py-1.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset DEMO Data
          </button>
        )}
      </div>

      {statusMsg && (
        <div role="status" className="rounded-xl p-3 bg-[var(--cm-teal-soft)] text-[var(--cm-teal)] text-xs sm:text-sm font-medium">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-xl p-3 bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] text-xs sm:text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* Appearance */}
      <section className="cm-card rounded-2xl p-5 space-y-3" aria-label="Appearance settings">
        <h3 className="font-bold text-base">Theme</h3>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => savePatch({ theme: 'light' }, 'Switched to Light theme.')}
            className={`flex-1 py-2.5 px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${
              s.theme === 'light'
                ? 'border-[var(--cm-teal-bright)] bg-[var(--cm-teal-soft)] text-[var(--cm-teal)]'
                : 'border-[var(--cm-border)] bg-[var(--cm-surface-2)]'
            }`}
          >
            <Sun className="w-4 h-4" aria-hidden="true" />
            Light Theme
          </button>
          <button
            type="button"
            onClick={() => savePatch({ theme: 'dark' }, 'Switched to Dark theme.')}
            className={`flex-1 py-2.5 px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${
              s.theme === 'dark'
                ? 'border-[var(--cm-teal-bright)] bg-[var(--cm-teal-soft)] text-[var(--cm-teal)]'
                : 'border-[var(--cm-border)] bg-[var(--cm-surface-2)]'
            }`}
          >
            <Moon className="w-4 h-4" aria-hidden="true" />
            Dark Theme
          </button>
        </div>
      </section>

      {/* Reminder Engine Limits & Sounds */}
      <section className="cm-card rounded-2xl p-5 space-y-4" aria-label="Reminder preferences">
        <h3 className="font-bold text-base">Reminder Rules &amp; Alarm Sound</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="quiet-start" className="block text-xs font-semibold mb-1">
              Quiet Hours Start
            </label>
            <input
              id="quiet-start"
              type="time"
              value={s.quietStart}
              onChange={(e) => savePatch({ quietStart: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
            />
          </div>
          <div>
            <label htmlFor="quiet-end" className="block text-xs font-semibold mb-1">
              Quiet Hours End
            </label>
            <input
              id="quiet-end"
              type="time"
              value={s.quietEnd}
              onChange={(e) => savePatch({ quietEnd: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
            />
          </div>
          <div>
            <label htmlFor="daily-cap" className="block text-xs font-semibold mb-1">
              Daily Alert Cap (max alerts/day)
            </label>
            <input
              id="daily-cap"
              type="number"
              min={1}
              max={24}
              value={s.dailyAlertCap}
              onChange={(e) =>
                savePatch({ dailyAlertCap: Math.min(24, Math.max(1, Number(e.target.value) || 1)) })
              }
              className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
            />
          </div>
          <div>
            <label htmlFor="max-snoozes" className="block text-xs font-semibold mb-1">
              Max Snoozes per Task
            </label>
            <input
              id="max-snoozes"
              type="number"
              min={0}
              max={5}
              value={s.maxSnoozes}
              onChange={(e) =>
                savePatch({ maxSnoozes: Math.min(5, Math.max(0, Number(e.target.value) || 0)) })
              }
              className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[var(--cm-border)]">
          <label htmlFor="alarm-sound" className="block text-xs font-semibold">
            Alarm Sound (3 Built-in + Custom File)
          </label>
          <div className="flex flex-wrap gap-2">
            <select
              id="alarm-sound"
              value={s.soundId}
              onChange={(e) => savePatch({ soundId: e.target.value as SoundId })}
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
            >
              {BUILT_IN_SOUNDS.map((snd) => (
                <option key={snd.id} value={snd.id}>
                  {snd.label} — {snd.desc}
                </option>
              ))}
              {s.customSoundDataUrl && (
                <option value="custom">Custom: {s.customSoundName || 'Uploaded Audio'}</option>
              )}
            </select>
            <button
              type="button"
              onClick={() => playReminderSound(s.soundId, s.customSoundDataUrl)}
              className="px-3.5 py-2 rounded-xl bg-[var(--cm-teal-bright)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              Test Sound
            </button>
          </div>
          <div>
            <label htmlFor="custom-sound-upload" className="block text-xs text-[var(--cm-ink-muted)] mb-1">
              Or upload your own short alarm sound (&le; 512 KB):
            </label>
            <input
              id="custom-sound-upload"
              type="file"
              accept="audio/*"
              onChange={handleCustomSoundUpload}
              className="text-xs block w-full"
            />
          </div>
        </div>
      </section>

      {/* Consent Controls */}
      <section className="cm-card rounded-2xl p-5 space-y-3" aria-label="Consent preferences">
        <h3 className="font-bold text-base">Consent &amp; Class Social</h3>
        <label className="flex items-start gap-3 p-3 rounded-xl bg-[var(--cm-surface-2)] cursor-pointer">
          <input
            type="checkbox"
            checked={s.buddyNudgeConsent}
            onChange={(e) =>
              savePatch(
                { buddyNudgeConsent: e.target.checked },
                e.target.checked ? 'Buddy Nudges enabled.' : 'Buddy Nudges disabled.',
              )
            }
            className="mt-1 w-4 h-4"
          />
          <span className="text-xs sm:text-sm">
            <strong>Allow Buddy Nudges</strong>
            <span className="block text-xs text-[var(--cm-ink-muted)]">
              Only classmates in your private class can send you a friendly deadline nudge when this is enabled.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 p-3 rounded-xl bg-[var(--cm-surface-2)] cursor-pointer">
          <input
            type="checkbox"
            checked={s.leaderboardOptIn}
            onChange={(e) =>
              savePatch(
                { leaderboardOptIn: e.target.checked },
                e.target.checked ? 'Joined opt-in class leaderboard.' : 'Opted out of leaderboard.',
              )
            }
            className="mt-1 w-4 h-4"
          />
          <span className="text-xs sm:text-sm">
            <strong>Appear on Opt-In Class Leaderboard</strong>
            <span className="block text-xs text-[var(--cm-ink-muted)]">
              Ranks consistency and peer helping only. No overdue shaming or hidden tracking.
            </span>
          </span>
        </label>
      </section>

      {/* Data Export & Deletion */}
      <section className="cm-card rounded-2xl p-5 space-y-4" aria-label="Data privacy controls">
        <h3 className="font-bold text-base">Your Data</h3>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="px-4 py-2.5 rounded-xl bg-[var(--cm-navy)] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            style={{ backgroundColor: '#14213D' }}
          >
            <Download className="w-4 h-4 text-[#FFB347]" aria-hidden="true" />
            Export My Data (JSON)
          </button>

          {!confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="px-4 py-2.5 rounded-xl bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Delete My Data
            </button>
          )}
        </div>

        {confirmDelete && (
          <div
            role="alertdialog"
            aria-label="Confirm delete my data"
            className="rounded-xl p-4 border-2 border-[var(--cm-danger)] bg-[var(--cm-danger-soft)] space-y-3"
          >
            <p className="text-sm font-bold text-[var(--cm-danger)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              Permanently delete your profile, completions, and class membership?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirmed}
                className="px-4 py-2 rounded-xl bg-[var(--cm-danger)] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete Everything'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl bg-[var(--cm-surface)] border border-[var(--cm-border)] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
