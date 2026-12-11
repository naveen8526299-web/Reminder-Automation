import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('College Machi ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen flex items-center justify-center p-6 bg-[var(--cm-bg)] text-[var(--cm-ink)]">
          <div className="cm-card max-w-md w-full rounded-2xl p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold">Aiyyo! Something tripped up</h1>
            <p className="text-sm text-[var(--cm-ink-muted)]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold bg-[var(--cm-teal-bright)] text-white hover:opacity-95 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Try Recovering
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
