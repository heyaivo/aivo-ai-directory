/**
 * The three GitHub calls the admin sign-in needs. Kept free of Next.js imports so they
 * can be tested with a stand-in fetch.
 */

type Fetch = typeof fetch;

const TIMEOUT_MS = 10_000;

export async function exchangeCode(
  opts: { clientId: string; clientSecret: string; code: string; redirectUri: string; verifier: string },
  f: Fetch = fetch,
): Promise<string | null> {
  const res = await f('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'aivo-admin' },
    body: JSON.stringify({
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      code: opts.code,
      redirect_uri: opts.redirectUri,
      code_verifier: opts.verifier,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as { access_token?: unknown } | null;
  return typeof data?.access_token === 'string' && data.access_token ? data.access_token : null;
}

export async function fetchGitHubUser(token: string, f: Fetch = fetch): Promise<{ login: string; id: number } | null> {
  const res = await f('https://api.github.com/user', {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'aivo-admin',
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const user = (await res.json().catch(() => null)) as { login?: unknown; id?: unknown } | null;
  if (typeof user?.login !== 'string' || typeof user.id !== 'number') return null;
  return { login: user.login.toLowerCase(), id: user.id };
}

/** We only needed the token to read the username, so we hand it straight back. */
export async function revokeToken(clientId: string, clientSecret: string, token: string, f: Fetch = fetch): Promise<void> {
  await f(`https://api.github.com/applications/${encodeURIComponent(clientId)}/token`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'aivo-admin',
    },
    body: JSON.stringify({ access_token: token }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
  }).catch(() => undefined);
}
