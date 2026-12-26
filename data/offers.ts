import type { Tool } from '@/lib/types';
import { SRC, link, seed8 } from './helpers';

/* ───────────────────────── Free trials & offers (not AI tools) ─────────────────────────
 * Offers change often and differ by country: state only what the official page says,
 * with the country and the end date it gives. */

export const OFFERS: Tool[] = [
  // ── Added 26 December 2026 ──
  seed8({
    slug: 'spotify-premium',
    name: 'Spotify Premium',
    creator: 'Spotify',
    category: 'free-trials',
    tags: ['music', 'streaming', 'offer', 'india', 'ad-free', 'ai dj'],
    kind: 'web-app',
    summary: 'Ad-free Spotify. India offer until 31 Dec 2026: 3 months of Premium Standard for ₹99 (not free), then ₹139 a month.',
    description:
      'Spotify Premium is Spotify’s paid plan: music without ads, downloads for offline listening, any song in any order, unlimited skips and sound up to about 320 kbps. In India, Spotify’s own page offers 3 months of Premium Standard for ₹99, then ₹139 a month, only to people who have never tried Premium; the offer ends on 31 December 2026. It is not free: the official price for those 3 months is ₹99. Premium Platinum (₹299 a month, up to 3 accounts at one address) adds lossless audio, a personal AI DJ and AI playlist creation. Students at eligible colleges can get 2 months for ₹69, then ₹69 a month. You can also pay once for a year (₹1,390), which does not renew by itself. Offers and prices differ by country, and Spotify can change them.',
    primary: link('website', 'See the offer on spotify.com', 'https://www.spotify.com/in-en/premium/'),
    pricing: 'paid',
    pricingNote:
      'India: Premium Standard ₹99 for the first 3 months (never tried Premium; until 31 Dec 2026), then ₹139/month. Platinum ₹299/month. Student ₹69/month. ₹1,390 for a year, paid once.',
    signup: 'required',
    signupNote: 'A Spotify account and a payment method are needed.',
    openness: 'proprietary',
    api: 'unknown',
    usage: [
      'Open the official page, tap “Try 3 months for ₹99” and log in or sign up.',
      'Pay ₹99. If you don’t want to pay ₹139 a month afterwards, cancel before the 3 months end.',
    ],
    limitations: [
      'Not free: the 3 months cost ₹99.',
      'Only for people who have never tried Premium; the offer ends on 31 December 2026.',
      'After 3 months it renews at ₹139 a month until you cancel.',
      'These offers and prices are for India; other countries have their own.',
    ],
    verifiedVia: [SRC.docs],
    sources: ['https://www.spotify.com/in-en/premium/'],
  }),
  seed8({
    slug: 'netflix',
    name: 'Netflix',
    creator: 'Netflix',
    category: 'free-trials',
    tags: ['movies', 'tv shows', 'streaming', 'offer', 'free trial', 'india'],
    kind: 'web-app',
    summary: 'Movie and TV streaming. Some eligible new members see a limited free trial at sign-up; India plans start at ₹149 a month.',
    description:
      'Netflix streams movies, TV shows and games. Its help center says a limited free trial is offered to eligible new members in certain countries: if you qualify, the option appears by itself during sign-up, and if you don’t see it, there is no trial for your location or device. It does not say how long the trial lasts. You must add a payment method to start one, and the regular price of your plan is charged when the trial ends. For the United States the same article says Netflix does not offer free trials. Prices in India, per the help center: Mobile ₹149, Basic ₹199, Standard ₹499 and Premium ₹649 a month. Plans are billed monthly (there are no yearly plans), and you can cancel online at any time with no cancellation fee.',
    primary: link('website', 'Sign up on netflix.com', 'https://www.netflix.com/signup'),
    links: [
      link('docs', 'Free trial (Netflix Help Center)', 'https://help.netflix.com/en/node/16282'),
      link('pricing', 'Plans and prices', 'https://help.netflix.com/en/node/24926'),
    ],
    pricing: 'paid',
    pricingNote:
      'India: Mobile ₹149, Basic ₹199, Standard ₹499, Premium ₹649 a month. A limited free trial only for some eligible new members; if you qualify, it shows during sign-up.',
    signup: 'required',
    signupNote: 'An account and a payment method are needed, even for a free trial.',
    openness: 'proprietary',
    api: 'unknown',
    usage: [
      'Open netflix.com/signup and start signing up.',
      'If a free trial option shows up, you are eligible; if not, there is no trial for you right now.',
      'To avoid being charged, cancel before the trial ends.',
    ],
    limitations: [
      'No guaranteed free month: the trial shows only for some eligible new members, in some countries and on some devices.',
      'Netflix does not say how long the trial lasts.',
      'A payment method is needed; the regular plan price is charged when the trial ends unless you cancel.',
      'No free trial in the United States (per its help center).',
      'You lose the free trial if you link your account to a partner package.',
      'Some payment methods get a small temporary hold to check them.',
    ],
    verifiedVia: [SRC.docs],
    sources: [
      'https://www.netflix.com/signup',
      'https://help.netflix.com/en/node/16282/in',
      'https://help.netflix.com/en/node/16282/us',
      'https://help.netflix.com/en/node/24926/in',
    ],
  }),
];
