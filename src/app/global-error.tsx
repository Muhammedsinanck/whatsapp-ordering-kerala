'use client';

import { useEffect } from 'react';

/** Last-resort screen if the root layout itself fails. Must render its own <html>/<body>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[GlobalError]', error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#f8fafc' }}>
        <main
          role="alert"
          style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <div
            style={{
              maxWidth: 420,
              width: '100%',
              background: '#fff',
              border: '1px solid #e2e8f0',
              borderRadius: 24,
              padding: 32,
              textAlign: 'center'
            }}
          >
            <h1 style={{ fontSize: 18, margin: 0, color: '#0f172a' }}>Something went wrong</h1>
            <p style={{ fontSize: 14, color: '#475569', marginTop: 8 }}>
              Your store and products are safe. Please try again.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap' }}>
              <button
                type="button"
                data-ai-target="btn-global-error-retry"
                data-ai-action="Reload the page after error"
                onClick={reset}
                style={{
                  background: '#059669',
                  color: '#fff',
                  border: 0,
                  borderRadius: 12,
                  padding: '10px 20px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Try again
              </button>
              <a
                href="/"
                data-ai-target="link-global-error-home"
                data-ai-action="Return to KadaLink Home page"
                style={{
                  border: '1px solid #cbd5e1',
                  color: '#334155',
                  borderRadius: 12,
                  padding: '10px 20px',
                  fontWeight: 700,
                  textDecoration: 'none'
                }}
              >
                Home
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
