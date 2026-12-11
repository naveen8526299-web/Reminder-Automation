import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, FileText, Loader2, Mic, MicOff, ShieldAlert, Sparkles, X } from 'lucide-react';
import { checkPostRateLimit } from '../lib/rateLimitClient';
import { store } from '../services/dataService';
import type { ExtractedTaskDraft, TaskSource, TaskType } from '../types/models';

interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
  isFinal: boolean;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}
interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface PostTaskModalProps {
  classId: string;
  recentPostTimestamps: number[];
  onPostedTimestamp: (ts: number) => void;
  onClose: () => void;
}

const TASK_TYPES: TaskType[] = [
  'homework',
  'assignment',
  'exam',
  'project',
  'event',
  'hackathon',
  'bring',
];

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PostTaskModal({
  classId,
  recentPostTimestamps,
  onPostedTimestamp,
  onClose,
}: PostTaskModalProps) {
  const [source, setSource] = useState<TaskSource>('text');
  const [rawText, setRawText] = useState('');
  const [speechLang, setSpeechLang] = useState<'en-IN' | 'ta-IN'>('en-IN');
  const [voiceConsented, setVoiceConsented] = useState(false);
  const [showConsentGate, setShowConsentGate] = useState(false);
  const [listening, setListening] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ExtractedTaskDraft | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const SpeechRecCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
      : undefined;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function startVoiceCapture() {
    if (!voiceConsented) {
      setShowConsentGate(true);
      return;
    }
    if (!SpeechRecCtor) {
      setError('Web Speech API is unavailable in this browser. Type your message below instead.');
      return;
    }
    setError(null);
    const Ctor = SpeechRecCtor as new () => SpeechRecognitionInstance;
    const rec = new Ctor();
    rec.lang = speechLang;
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (ev) => {
      let combined = '';
      for (let i = 0; i < ev.results.length; i++) {
        combined += ev.results[i][0].transcript + ' ';
      }
      setRawText(combined.trim());
    };
    rec.onerror = (ev) => {
      setListening(false);
      setError(`Voice capture error (${ev.error}). You can type or edit manually.`);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }

  function stopVoiceCapture() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  async function handleExtract() {
    setError(null);
    if (source === 'photo' && !photoFile && !rawText.trim()) {
      setError('Upload a whiteboard or notice photo (or add text notes).');
      return;
    }
    if (source !== 'photo' && !rawText.trim()) {
      setError('Enter or dictate the class task message first.');
      return;
    }

    setExtracting(true);
    try {
      const extracted = await store.extractTaskWithAi({
        source,
        text: rawText.trim(),
        file: photoFile ?? undefined,
      });
      setDraft(extracted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI extraction failed.');
    } finally {
      setExtracting(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;

    const rate = checkPostRateLimit(recentPostTimestamps, new Date(), 5);
    if (!rate.allowed) {
      setError('Posting rate limit reached (max 5 tasks/hour) to prevent class spam.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await store.createTask({
        classId,
        draft,
        source,
        rawText: rawText.trim() || photoFile?.name || draft.title,
      });
      onPostedTimestamp(Date.now());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-task-title"
    >
      <div className="cm-card w-full max-w-xl rounded-2xl p-5 sm:p-6 space-y-4 my-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="post-task-title" className="text-lg font-bold">
              Post a Class Task
            </h2>
            <p className="text-xs text-[var(--cm-ink-muted)]">
              English or Tanglish — AI extracts details, then you review before saving.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close post task dialog"
            className="p-2 rounded-xl hover:bg-[var(--cm-surface-2)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[var(--cm-surface-2)]">
          {(
            [
              { id: 'text', label: 'Text', Icon: FileText },
              { id: 'voice', label: 'Voice', Icon: Mic },
              { id: 'photo', label: 'Photo', Icon: Camera },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSource(id);
                setError(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                source === id
                  ? 'bg-[var(--cm-surface)] text-[var(--cm-ink)] shadow-sm'
                  : 'text-[var(--cm-ink-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="rounded-xl p-3 bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] text-xs sm:text-sm font-medium">
            {error}
          </div>
        )}

        {showConsentGate && (
          <div className="rounded-xl p-4 border-2 border-[var(--cm-amber-bright)] bg-[var(--cm-amber-soft)] space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-sm text-[var(--cm-ink)]">
              <ShieldAlert className="w-4 h-4 text-[var(--cm-amber)]" aria-hidden="true" />
              Microphone Consent Required
            </div>
            <p className="text-xs text-[var(--cm-ink)]">
              College Machi uses your browser&apos;s Web Speech API ({speechLang}) only while recording
              to turn your voice into text. Audio is not stored or uploaded.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setVoiceConsented(true);
                  setShowConsentGate(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--cm-teal-bright)] text-white text-xs font-semibold cursor-pointer"
              >
                I Consent — Enable Mic
              </button>
              <button
                type="button"
                onClick={() => setShowConsentGate(false)}
                className="px-3 py-1.5 rounded-lg bg-[var(--cm-surface)] border border-[var(--cm-border)] text-xs font-semibold cursor-pointer"
              >
                Cancel (Use Typed Fallback)
              </button>
            </div>
          </div>
        )}

        {source === 'voice' && (
          <div className="rounded-xl p-3.5 bg-[var(--cm-surface-2)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="speech-lang" className="text-xs font-semibold">
                  Language:
                </label>
                <select
                  id="speech-lang"
                  value={speechLang}
                  onChange={(e) => setSpeechLang(e.target.value as 'en-IN' | 'ta-IN')}
                  className="px-2.5 py-1 rounded-lg border border-[var(--cm-border)] bg-[var(--cm-surface)] text-xs font-semibold"
                >
                  <option value="en-IN">English (India · en-IN)</option>
                  <option value="ta-IN">Tamil (India · ta-IN)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={listening ? stopVoiceCapture : startVoiceCapture}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  listening
                    ? 'bg-[var(--cm-danger)] text-white'
                    : 'bg-[var(--cm-teal-bright)] text-white'
                }`}
              >
                {listening ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                    Stop Mic
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    {voiceConsented ? 'Start Dictation' : 'Review Mic Consent & Start'}
                  </>
                )}
              </button>
            </div>
            {!SpeechRecCtor && (
              <p className="text-[11px] text-[var(--cm-ink-muted)]">
                Typed fallback active: browser speech recognition is unavailable, type in the box below.
              </p>
            )}
          </div>
        )}

        {source === 'photo' && (
          <div className="rounded-xl p-4 border border-dashed border-[var(--cm-border)] bg-[var(--cm-surface-2)] space-y-2">
            <label htmlFor="task-photo-upload" className="block text-xs font-semibold">
              Upload Whiteboard or Notice Board Photo
            </label>
            <input
              id="task-photo-upload"
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs"
            />
            {photoFile && (
              <p className="text-xs text-[var(--cm-teal)] font-medium">
                Selected: {photoFile.name} ({Math.round(photoFile.size / 1024)} KB)
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="raw-task-text" className="block text-xs font-semibold mb-1">
            {source === 'photo' ? 'Optional Caption / Context' : 'Message (English or Tanglish)'}
          </label>
          <textarea
            id="raw-task-text"
            rows={3}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="e.g. Machi DBMS record naalaiku kalaila 9:30 ku sign vaanganum!"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
          />
        </div>

        <button
          type="button"
          disabled={extracting}
          onClick={handleExtract}
          className="w-full py-2.5 px-4 rounded-xl bg-[var(--cm-navy)] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 cursor-pointer"
          style={{ backgroundColor: '#14213D' }}
        >
          {extracting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Extracting task &amp; deadline...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#FFB347]" aria-hidden="true" />
              Extract with AI
            </>
          )}
        </button>

        {draft && (
          <form onSubmit={handleSave} className="pt-4 border-t border-[var(--cm-border)] space-y-3">
            <h3 className="text-sm font-bold text-[var(--cm-teal)]">
              Review &amp; Edit Before Posting
            </h3>

            <div>
              <label htmlFor="draft-title" className="block text-xs font-semibold mb-1">
                Task Title
              </label>
              <input
                id="draft-title"
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="draft-type" className="block text-xs font-semibold mb-1">
                  Type
                </label>
                <select
                  id="draft-type"
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value as TaskType })}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm capitalize"
                >
                  {TASK_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="draft-subject" className="block text-xs font-semibold mb-1">
                  Subject
                </label>
                <input
                  id="draft-subject"
                  type="text"
                  value={draft.subject}
                  onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="draft-due" className="block text-xs font-semibold mb-1">
                  Due Date &amp; Time
                </label>
                <input
                  id="draft-due"
                  type="datetime-local"
                  value={toDatetimeLocalValue(draft.dueAt)}
                  onChange={(e) => {
                    const parsed = new Date(e.target.value);
                    if (!Number.isNaN(parsed.getTime())) {
                      setDraft({ ...draft, dueAt: parsed.toISOString() });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
                  required
                />
              </div>
              <div>
                <label htmlFor="draft-effort" className="block text-xs font-semibold mb-1">
                  Effort (hours)
                </label>
                <input
                  id="draft-effort"
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="100"
                  value={draft.effortHours}
                  onChange={(e) =>
                    setDraft({ ...draft, effortHours: Math.max(0.25, Number(e.target.value) || 1) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-xl bg-[var(--cm-teal-bright)] text-white font-semibold text-sm hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Posting to class...' : 'Save & Post for Confirmation'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
