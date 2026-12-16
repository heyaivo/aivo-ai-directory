'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { track } from '@/lib/track';

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older in-app browsers: fall back to a hidden textarea.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

export function CopyButton({
  text,
  label = 'Copy',
  doneLabel = 'Copied',
  className = 'btn btn-sm btn-quiet',
  event,
}: {
  text: string;
  label?: string;
  doneLabel?: string;
  className?: string;
  event?: string;
}) {
  const [state, setState] = useState<'idle' | 'done' | 'fail'>('idle');
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const ok = await copyText(text);
        setState(ok ? 'done' : 'fail');
        if (ok && event) track('copy', { what: event });
        window.setTimeout(() => setState('idle'), 1400);
      }}
      aria-live="polite"
    >
      {state === 'done' ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      {state === 'done' ? doneLabel : state === 'fail' ? 'Press and hold to copy' : label}
    </button>
  );
}
