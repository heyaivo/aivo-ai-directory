import type { NextConfig } from 'next';
import { LEGACY_REDIRECTS } from './lib/legacy';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Share images read their fonts from assets/fonts when they are regenerated. Tracing finds them on
  // its own today; this keeps them shipped if that ever changes. (Image routes get a hash suffix,
  // e.g. /tools/[slug]/opengraph-image-1xyhzj/[__metadata_id__], hence the trailing wildcards.)
  outputFileTracingIncludes: {
    '/**/opengraph-image*': ['./assets/fonts/*.ttf'],
    '/**/opengraph-image*/**': ['./assets/fonts/*.ttf'],
  },
  async redirects() {
    return Object.entries(LEGACY_REDIRECTS).map(([from, to]) => ({
      source: `/${from}`,
      destination: to,
      permanent: true,
    }));
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};

export default nextConfig;
