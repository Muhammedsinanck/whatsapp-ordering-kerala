'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { reportClientCrash } from '@/components/SafeBoundary';

/** Route-level error screen: a crash in one page shows a friendly recovery card instead of a blank screen. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[RouteError]', error);
    reportClientCrash('page', error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] flex-1 items-center justify-center p-6" role="alert">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-2xl" aria-hidden="true">
          !
        </div>
        <h1 className="text-lg font-bold text-slate-900">Something went wrong on this screen</h1>
        <p className="mt-2 text-sm text-slate-600">Your store and products are safe. Tap below to load this screen again.</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            data-ai-target="error-retry"
            data-ai-action="Reload the screen that failed"
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            data-ai-target="error-dashboard"
            data-ai-action="Go to My Stores dashboard"
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Go to My Stores
          </Link>
        </div>
      </div>
    </main>
  );
}
