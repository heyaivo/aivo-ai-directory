/**
 * Follow-to-unlock, browser side.
 *
 * Honest by design: the site cannot see who follows @heyAivo on X, so the manual
 * method only checks that the visitor tapped "Follow" and left for X before they
 * confirm. It never claims the follow was verified.
 *
 * The UnlockVerifier interface lets a real check (e.g. "Sign in with X" + the X API)
 * be added later without touching the gate UI: implement `confirm()` and set
 * `verifiesFollow: true`.
 */

export type UnlockMethod = 'manual' | 'x-oauth';

export type ConfirmResult = { ok: true } | { ok: false; reason: 'not-tapped' | 'not-away' | 'not-following' | 'error' };

export interface UnlockVerifier {
  id: UnlockMethod;
  /** True only if the method actually proves the follow (manual confirmation does not). */
  verifiesFollow: boolean;
  confirm(): Promise<ConfirmResult>;
}

const UNLOCK_KEY = 'aivo.unlock.v1';
const FOLLOW_KEY = 'aivo.follow.v1';
/** If the browser never reports that the visitor left (some in-app browsers), accept after this long. */
const FALLBACK_MS = 5000;

interface FollowState {
  tappedAt: number;
  awayAt: number;
}

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or storage full: the gate simply asks again next visit */
  }
}

export function isUnlocked(): boolean {
  return Boolean(read<{ at: number }>(UNLOCK_KEY)?.at);
}

export function saveUnlock(method: UnlockMethod) {
  write(UNLOCK_KEY, { at: Date.now(), method });
}

function followState(): FollowState {
  return read<FollowState>(FOLLOW_KEY) ?? { tappedAt: 0, awayAt: 0 };
}

export function hasTappedFollow(): boolean {
  return followState().tappedAt > 0;
}

/** Call when the visitor taps any "Follow on X" link. */
export function recordFollowTap() {
  write(FOLLOW_KEY, { tappedAt: Date.now(), awayAt: 0 });
}

/** Call when the page is hidden or unloaded (the visitor went to X). */
export function recordAway() {
  const s = followState();
  if (s.tappedAt && s.awayAt < s.tappedAt) write(FOLLOW_KEY, { ...s, awayAt: Date.now() });
}

export const manualVerifier: UnlockVerifier = {
  id: 'manual',
  verifiesFollow: false,
  async confirm() {
    const s = followState();
    if (!s.tappedAt) return { ok: false, reason: 'not-tapped' };
    const wentAway = s.awayAt >= s.tappedAt;
    if (!wentAway && Date.now() - s.tappedAt < FALLBACK_MS) return { ok: false, reason: 'not-away' };
    return { ok: true };
  },
};
