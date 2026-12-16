import type { LinkCheck } from './linkcheck';

/** What every admin Server Action returns, so the page can show a clear message. */
export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export interface LinkReport {
  at: string;
  checked: number;
  ok: number;
  moved: number;
  broken: number;
  blocked: number;
  error: number;
  /** Everything that was not "ok", newest check first (at most 150). */
  problems: LinkCheck[];
}
