export default function Loading() {
  return (
    <div className="container page" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-line" />
      <div className="tool-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="card skeleton-card" />
        ))}
      </div>
    </div>
  );
}
