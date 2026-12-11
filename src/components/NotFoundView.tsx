import { Compass, Home } from 'lucide-react';

export function NotFoundView({ onGoHome }: { onGoHome: () => void }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-[var(--cm-bg)] text-[var(--cm-ink)]">
      <div className="cm-card max-w-md w-full rounded-2xl p-7 text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--cm-amber-soft)] text-[var(--cm-amber)] flex items-center justify-center">
          <Compass className="w-7 h-7" aria-hidden="true" />
        </div>
        <p className="text-xs font-extrabold uppercase tracking-widest text-[var(--cm-teal)]">
          404 · Wrong Classroom
        </p>
        <h1 className="text-2xl font-extrabold">Page not found, Machi!</h1>
        <p className="text-sm text-[var(--cm-ink-muted)]">
          That corridor doesn&apos;t exist. Head back to your class Today board.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--cm-teal-bright)] text-white font-semibold text-sm hover:opacity-95 cursor-pointer"
        >
          <Home className="w-4 h-4" aria-hidden="true" />
          Back to Today
        </button>
      </div>
    </main>
  );
}
