import { CircleCheck, Info, TriangleAlert } from 'lucide-react';

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'bad' | 'ok'; children: React.ReactNode }) {
  const Icon = tone === 'ok' ? CircleCheck : tone === 'info' ? Info : TriangleAlert;
  return (
    <div className={`notice${tone === 'info' ? '' : ` notice-${tone}`}`} role={tone === 'bad' ? 'alert' : undefined}>
      <Icon size={18} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

/** Shown on admin pages when DATABASE_URL is not set. */
export function NoDatabase() {
  return (
    <Notice tone="warn">
      <p>
        <strong>No database is connected yet</strong>, so the site is showing the built-in list of verified tools and nothing can be edited
        here.
      </p>
      <ol className="setup-steps">
        <li>
          In Vercel, add Neon Postgres (vercel.com/marketplace/neon → Install) and connect it to this project. Leave “Custom Prefix”
          empty.
        </li>
        <li>Redeploy. The tables and all verified tools are copied into the database automatically on first use.</li>
        <li>Step-by-step: the setup guide, step 1.</li>
      </ol>
    </Notice>
  );
}

export function DatabaseError({ message }: { message: string }) {
  return (
    <Notice tone="bad">
      <p>
        <strong>The database could not be reached.</strong> The public site keeps showing its last saved pages. Check that the database
        is running in Vercel → Storage, then reload this page.
      </p>
      <p className="small mono">{message.slice(0, 300)}</p>
    </Notice>
  );
}
