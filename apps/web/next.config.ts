import type { NextConfig } from 'next';

const config: NextConfig = {
  // The shared package is TypeScript source, compiled together with this app.
  transpilePackages: ['@qo/shared'],
  // Admin pages must never be cached by a CDN or shown inside other sites.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      { source: '/admin/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
};

export default config;
