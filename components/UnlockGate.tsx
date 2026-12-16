'use client';

import Link from '@/components/SiteLink';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SITE } from '@/lib/site';
import { track } from '@/lib/track';
import { hasTappedFollow, isUnlocked, manualVerifier, recordAway, recordFollowTap, saveUnlock } from '@/lib/unlock';
import { XIcon } from './icons';

/** Pages that never show the follow screen. */
const EXEMPT = ['/about', '/admin', '/privacy'];

type Phase = 'checking' | 'locked' | 'unlocked';

export function UnlockGate({ handle, xUrl, delayMs, toolCount }: { handle: string; xUrl: string; delayMs: number; toolCount: number }) {
  const pathname = usePathname() ?? '/';
  const exempt = EXEMPT.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const [phase, setPhase] = useState<Phase>('checking');
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState({ text: 'Tap Follow, then come back here.', err: false });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const followRef = useRef<HTMLAnchorElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const at = `@${handle}`;

  const openGate = useCallback(() => {
    setMsg(
      hasTappedFollow()
        ? { text: 'Followed? Tap “I’ve followed” to unlock.', err: false }
        : { text: 'Tap Follow, then come back here.', err: false },
    );
    setOpen(true);
  }, []);

  // Read the saved state once in the browser.
  useEffect(() => {
    setPhase(isUnlocked() ? 'unlocked' : 'locked');
  }, []);

  // Fetch the profile picture early, so it is already there when the follow screen opens.
  useEffect(() => {
    if (phase === 'locked') new Image().src = SITE.avatarLarge;
  }, [phase]);

  // Show the follow screen a moment after a directory page opens.
  useEffect(() => {
    if (phase !== 'locked' || exempt) return;
    const id = window.setTimeout(openGate, delayMs);
    return () => window.clearTimeout(id);
  }, [phase, exempt, delayMs, openGate, pathname]);

  // Never cover the About / admin pages.
  useEffect(() => {
    if (exempt) setOpen(false);
  }, [exempt]);

  // Keep the native <dialog> in sync with React state.
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      try {
        d.showModal();
      } catch {
        d.setAttribute('open', '');
      }
      titleRef.current?.focus();
      track('gate_shown');
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  // Follow taps anywhere on the page, leaving for X, and outbound links while locked.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      if (el.closest('[data-follow]')) {
        recordFollowTap();
        track('follow_click');
        setMsg({ text: 'Followed? Come back and tap “I’ve followed”.', err: false });
        return;
      }
      const out = el.closest('a[data-out]');
      if (out && phase === 'locked' && !exempt) {
        e.preventDefault();
        openGate();
      }
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') recordAway();
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', recordAway);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', recordAway);
    };
  }, [phase, exempt, openGate]);

  const nudge = () => {
    const el = followRef.current;
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    el.focus();
  };

  const confirm = async () => {
    if (busy) return;
    const result = await manualVerifier.confirm();
    if (!result.ok) {
      setMsg({
        text:
          result.reason === 'not-tapped'
            ? `You haven’t followed yet. Tap “Follow ${at}” first.`
            : `Follow ${at} on X first, then come back and tap “I’ve followed”.`,
        err: true,
      });
      nudge();
      return;
    }
    setBusy(true);
    setMsg({ text: 'Thanks! Unlocking…', err: false });
    window.setTimeout(() => {
      saveUnlock(manualVerifier.id);
      track('unlock', { method: manualVerifier.id });
      setPhase('unlocked');
      setOpen(false);
      setBusy(false);
      setToast('Unlocked — enjoy the library.');
      window.setTimeout(() => setToast(''), 2400);
    }, 600);
  };

  if (phase === 'checking') return null;

  return (
    <>
      <dialog
        ref={dialogRef}
        className="gate"
        aria-labelledby="gate-title"
        aria-describedby="gate-desc"
        onCancel={(e) => e.preventDefault()}
      >
        <div className="gate-avatar" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- a 7 KB pre-sized file, loaded only when the screen opens */}
          <img src={SITE.avatarLarge} width={76} height={76} alt="" loading="lazy" />
          <span className="gate-avatar-x">
            <XIcon size={12} />
          </span>
        </div>
        <p className="gate-handle">{at}</p>
        <p className="eyebrow gate-eyebrow">
          <span className="dot-ok" aria-hidden="true" /> Free · {toolCount} verified tools
        </p>
        <h2 id="gate-title" className="gate-title" ref={titleRef} tabIndex={-1}>
          Follow to unlock the library
        </h2>
        <p id="gate-desc" className="gate-text">
          aivo is free. Follow <strong>{at}</strong> on X to open every tool — direct links, honest pricing and setup steps. New finds are
          posted on X first.
        </p>
        <a ref={followRef} className="btn btn-primary btn-block" href={xUrl} target="_blank" rel="noopener" data-follow>
          <XIcon size={16} />
          Follow {at} on X
        </a>
        <button type="button" className="btn btn-quiet btn-block" onClick={confirm} disabled={busy}>
          I’ve followed
        </button>
        <p className={`gate-msg${msg.err ? ' is-err' : ''}`} role="status" aria-live="polite">
          {msg.text}
        </p>
        <p className="gate-fine">
          We can’t see your X account, so this works on trust and unlocks this browser only. Nothing is posted for you.{' '}
          <Link href="/about#follow">How this works</Link>
        </p>
      </dialog>
      <div className={`toast${toast ? ' is-on' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </>
  );
}
