import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const isProduction = process.env.NODE_ENV === 'production';

const nextConfig: NextConfig = {
  experimental: {
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
    serverActions: {
      bodySizeLimit: '25mb',
      allowedOrigins: ['womaniya.vercel.app', 'womaniyakolkata.in', 'www.womaniyakolkata.in', 'localhost:5001'],
    },
    optimizePackageImports: [
      'lucide-react',
      'framer-motion',
      'radix-ui',
      'sonner',
      'class-variance-authority',
      'cmdk',
      'lenis',
      'react-dropzone',
      'zod',
    ],
  },
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'X-XSS-Protection', value: '1; mode=block' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
      ],
    },
    {
      // Immutable, fingerprinted media: let browsers keep it in the HTTP cache.
      // The platform serves public/ files with `public, max-age=0,
      // must-revalidate`, which forces a revalidation on every page view.
      source: '/:path*.:ext(jpg|jpeg|png|webp|avif|gif|svg)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
    {
      // CORS for same-origin API routes (admin uploads, web vitals, media)
      source: '/api/:path*',
      headers: [
        { key: 'Access-Control-Allow-Origin', value: process.env.NEXT_PUBLIC_APP_URL || 'https://womaniyakolkata.in' },
        { key: 'Access-Control-Allow-Methods', value: 'GET, POST, OPTIONS' },
        { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' },
        { key: 'Access-Control-Max-Age', value: '86400' },
      ],
    },
  ],
  images: {
    // Keep the built-in loader/optimizer: `images.loader: 'custom'` makes Next
    // answer every /_next/image request with a 404 (next-server.js), which
    // breaks all remote media. components/ui/image.tsx falls back to the direct
    // source URL when the optimizer fails (e.g. Vercel image quota 402).
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 31536000,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
      // Any https host is only allowed while developing (placeholder art).
      // In production that would turn /_next/image into an open image proxy.
      ...(isProduction
        ? []
        : [{ protocol: 'https' as const, hostname: '**' }]),
    ],
  },
};

export default withNextIntl(nextConfig);
