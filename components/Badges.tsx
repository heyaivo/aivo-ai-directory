import { OPENNESS_HELP, OPENNESS_LABEL, PRICING_HELP, PRICING_LABEL, SIGNUP_LABEL } from '@/lib/format';
import type { Openness, Pricing, Signup } from '@/lib/types';

type Tone = 'ok' | 'soft' | 'muted' | 'info' | 'warn' | 'accent';

export function Badge({ tone = 'muted', children, title }: { tone?: Tone; children: React.ReactNode; title?: string }) {
  return (
    <span className={`badge badge-${tone}`} title={title}>
      {children}
    </span>
  );
}

const PRICING_TONE: Record<Pricing, Tone> = {
  free: 'ok',
  freemium: 'soft',
  credits: 'soft',
  paid: 'muted',
  usage: 'info',
  unknown: 'warn',
};

export function PricingBadge({ pricing }: { pricing: Pricing }) {
  return (
    <Badge tone={PRICING_TONE[pricing]} title={PRICING_HELP[pricing]}>
      {PRICING_LABEL[pricing]}
    </Badge>
  );
}

export function SignupBadge({ signup }: { signup: Signup }) {
  if (signup !== 'none') return null;
  return <Badge tone="ok">{SIGNUP_LABEL[signup]}</Badge>;
}

export function OpennessBadge({ openness }: { openness: Openness }) {
  if (openness !== 'open-source' && openness !== 'open-weights' && openness !== 'source-available') return null;
  return (
    <Badge tone="soft" title={OPENNESS_HELP[openness]}>
      {OPENNESS_LABEL[openness]}
    </Badge>
  );
}
