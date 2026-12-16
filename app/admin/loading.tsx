/**
 * Shown while an admin page loads; the database can take a moment to wake up after a quiet spell.
 * A plain div: each admin page renders its own <main id="main">, and the two can briefly coexist
 * while the page streams in.
 */
export default function AdminLoading() {
  return (
    <div className="admin-main container" aria-busy="true">
      <p className="sr-only" role="status">
        Loading…
      </p>
      <div className="skeleton skeleton-title admin-skeleton-title" />
      <div className="skeleton skeleton-line" />
      <div className="stat-grid">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton-card admin-skeleton-tile" />
        ))}
      </div>
    </div>
  );
}
