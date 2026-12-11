import { useState, type FormEvent } from 'react';
import { BookOpenCheck, LogIn, Sparkles, UserPlus } from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';
import { store } from '../services/dataService';

export function AuthScreen({ pendingJoinCode }: { pendingJoinCode: string | null }) {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [demoName, setDemoName] = useState('Karthik Rajan');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === 'signup') {
        if (!name.trim()) throw new Error('Enter your full name.');
        await store.signUpEmail(name.trim(), email.trim(), password);
      } else {
        await store.signInEmail(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setLoading(true);
    try {
      await store.signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleDemo() {
    setError(null);
    store.enterDemoMode(demoName.trim() || 'Karthik Rajan');
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-[var(--cm-bg)]">
      <div className="w-full max-w-lg space-y-6">
        <header className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--cm-teal-soft)] text-[var(--cm-teal)] text-xs font-bold uppercase tracking-wider">
            <BookOpenCheck className="w-4 h-4" aria-hidden="true" />
            Shared Campus Memory
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--cm-ink)]">
            College Machi
          </h1>
          <p className="text-base text-[var(--cm-ink-muted)]">
            Your class remembers together — English &amp; Tanglish deadlines, peer confirmed.
          </p>
          {pendingJoinCode && (
            <p className="inline-block px-3 py-1 rounded-lg bg-[var(--cm-amber-soft)] text-[var(--cm-amber)] text-xs font-semibold">
              Invite detected: <span className="font-mono font-bold">{pendingJoinCode}</span> — sign in to join!
            </p>
          )}
        </header>

        <section className="cm-card rounded-2xl p-6 space-y-5" aria-label="Account sign in">
          {!isFirebaseConfigured && (
            <div className="rounded-xl p-3 bg-[var(--cm-amber-soft)] text-[var(--cm-amber)] text-xs font-medium">
              Firebase client keys are not set in <code>.env</code> yet. Use{' '}
              <strong>DEMO Mode</strong> below to explore every feature, or add your{' '}
              <code>VITE_FIREBASE_*</code> keys for live sync.
            </div>
          )}

          <div className="flex rounded-xl p-1 bg-[var(--cm-surface-2)]" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signin'}
              onClick={() => setTab('signin')}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                tab === 'signin'
                  ? 'bg-[var(--cm-surface)] text-[var(--cm-ink)] shadow-sm'
                  : 'text-[var(--cm-ink-muted)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signup'}
              onClick={() => setTab('signup')}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                tab === 'signup'
                  ? 'bg-[var(--cm-surface)] text-[var(--cm-ink)] shadow-sm'
                  : 'text-[var(--cm-ink-muted)]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl p-3 bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] text-sm font-medium"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {tab === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold mb-1">
                  Your Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Karthik Rajan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
                  required
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold mb-1">
                College or Personal Email
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu.in"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
                required
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading || !isFirebaseConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-[var(--cm-teal-bright)] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {tab === 'signup' ? (
                <>
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  {loading ? 'Creating...' : 'Sign Up with Email'}
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  {loading ? 'Signing in...' : 'Sign In with Email'}
                </>
              )}
            </button>
          </form>

          <button
            type="button"
            disabled={loading || !isFirebaseConfigured}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-surface-2)] text-[var(--cm-ink)] font-semibold text-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            Continue with Google
          </button>

          <div className="pt-4 border-t border-[var(--cm-border)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--cm-amber)]">
                DEMO Mode · Sample Data
              </span>
              <span className="text-[11px] text-[var(--cm-ink-muted)]">No Firebase keys needed</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Demo student name"
                value={demoName}
                onChange={(e) => setDemoName(e.target.value)}
                placeholder="Your name in DEMO"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-sm"
              />
              <button
                type="button"
                onClick={handleDemo}
                className="px-4 py-2 rounded-xl bg-[var(--cm-navy)] text-white font-semibold text-sm inline-flex items-center gap-1.5 hover:opacity-95 shrink-0 cursor-pointer"
                style={{ backgroundColor: '#14213D' }}
              >
                <Sparkles className="w-4 h-4 text-[#FFB347]" aria-hidden="true" />
                Launch DEMO
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
