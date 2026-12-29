import type { NextConfig } from 'next'

const dev = process.env.NODE_ENV === 'development'
const hosted = !!process.env.VERCEL
/** Vercel shows its comment toolbar on previews only. The live site loads nothing from anyone else. */
const bar = process.env.VERCEL_ENV === 'preview'

/** What a browser may load on the public page. The staff section has a stricter one, in proxy.ts. */
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}${bar ? ' https://vercel.live' : ''}`,
  `style-src 'self' 'unsafe-inline'${bar ? ' https://vercel.live' : ''}`,
  `img-src 'self' data: blob:${bar ? ' https://vercel.live https://vercel.com' : ''}`,
  `font-src 'self'${bar ? ' https://vercel.live https://assets.vercel.com' : ''}`,
  `connect-src 'self'${dev ? ' ws:' : ''}${bar ? ' https://vercel.live wss://ws-us3.pusher.com' : ''}`,
  `frame-src ${bar ? 'https://vercel.live' : "'none'"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' mailto:",
  "frame-ancestors 'none'",
  ...(hosted ? ['upgrade-insecure-requests'] : []),
].join('; ')

const SAFE = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  // Two years of HTTPS only, remembered by every browser that has been here once.
  ...(hosted ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }] : []),
]
/** Pictures stay in the browser for a week, and are then refreshed quietly in the background. */
const KEEP = [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }]

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  agentRules: false,
  headers: async () => [
    { source: '/:path*', headers: SAFE },
    {
      source: '/((?!staff).*)',
      headers: [
        { key: 'Content-Security-Policy', value: policy },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
    { source: '/objects/:path*', headers: KEEP },
    { source: '/stage/:path*', headers: KEEP },
  ],
}

export default config
