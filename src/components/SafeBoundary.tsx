'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Sends a crash report to the admin AI log (best effort, never throws). */
export function reportClientCrash(scope: string, error: unknown, componentStack?: string | null): void {
  try {
    const err = error instanceof Error ? error : new Error(String(error));
    void fetch('/api/ai/client-error', {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'client_error',
        status: 'error',
        currentPath: typeof window !== 'undefined' ? window.location.pathname + window.location.search : undefined,
        errorMessage: `[${scope}] ${err.message}`.slice(0, 800),
        debugDetail: `${err.stack || ''}\n${componentStack || ''}`.slice(0, 1200)
      })
    }).catch(() => {});
  } catch {
    // diagnostics must never break the app
  }
}

interface SafeBoundaryProps {
  /** Short name used in crash reports, e.g. "assistant". */
  scope: string;
  children: ReactNode;
  /** Rendered after a crash. Defaults to nothing, so a broken widget never blanks the page. */
  fallback?: ReactNode;
}

interface SafeBoundaryState {
  failed: boolean;
}

/**
 * Isolates an always-mounted widget (assistant, AI cursor) so that a crash inside it can never take down the
 * page the seller is looking at. Retries automatically a few seconds later in case the error was transient.
 */
export default class SafeBoundary extends Component<SafeBoundaryProps, SafeBoundaryState> {
  state: SafeBoundaryState = { failed: false };
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retries = 0;

  static getDerivedStateFromError(): SafeBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[SafeBoundary:${this.props.scope}]`, error);
    reportClientCrash(this.props.scope, error, info.componentStack);
    if (this.retries < 2) {
      this.retries += 1;
      this.retryTimer = setTimeout(() => this.setState({ failed: false }), 3000);
    }
  }

  componentWillUnmount(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
  }

  render(): ReactNode {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}
