import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Last-resort boundary. Route-level errors should still be handled by each
 * page, but a render crash must never leave a blank screen in a demo.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[civicsnap] Unhandled render error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-dvh place-items-center bg-paper px-4 text-ink">
          <div className="max-w-md rounded-2xl border-2 border-ink bg-white p-6 text-center shadow-stamp">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">
              Something snapped
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold">
              The app hit an unexpected error
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Your demo data is still in this browser. Reload to recover; if it repeats, reset the
              demo from the reviewer console.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full rounded-xl border-2 border-ink bg-teal px-4 py-2.5 text-sm font-semibold text-white shadow-stamp-sm transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
            >
              Reload CivicSnap
            </button>
            <a
              href="/admin"
              className="mt-3 inline-block text-xs font-semibold text-teal-deep underline underline-offset-4"
            >
              Open reviewer console
            </a>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
