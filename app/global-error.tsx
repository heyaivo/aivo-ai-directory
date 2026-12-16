'use client';

/**
 * Last-resort page, used only if the root layout itself fails. It replaces the whole document,
 * so it brings its own <html>, <body> and styles (the site's stylesheet is not loaded here).
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && 'digest' in error && typeof error.digest === 'string' ? error.digest : null;
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
          background: '#0b0b0d',
          color: '#f3f1ec',
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        }}
      >
        <title>Something went wrong · aivo</title>
        <main style={{ maxWidth: 420, textAlign: 'center' }}>
          <h1 style={{ margin: '0 0 10px', fontSize: 26, fontWeight: 600 }}>Something went wrong</h1>
          <p style={{ margin: '0 0 22px', color: '#b4b1aa', lineHeight: 1.55 }}>The page couldn’t load. It’s probably temporary.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              minHeight: 44,
              padding: '0 20px',
              border: 0,
              borderRadius: 12,
              background: '#f3f1ec',
              color: '#0b0b0d',
              font: 'inherit',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
          {digest ? <p style={{ marginTop: 18, color: '#8a867f', fontSize: 13, fontFamily: 'ui-monospace, monospace' }}>Error reference: {digest}</p> : null}
        </main>
      </body>
    </html>
  );
}
