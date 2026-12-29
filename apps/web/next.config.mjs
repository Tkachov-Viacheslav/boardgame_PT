/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [
    '127.0.0.1',
    'localhost',
    '192.168.*',
    '192.168.*.*',
    '10.*',
    '10.*.*.*',
    '*.local',
  ],
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2678400,
    imageSizes: [32, 48, 64, 96, 128, 192, 256, 384],
    deviceSizes: [640, 1080, 1920],
    qualities: [50, 75, 78, 92],
    localPatterns: [{ pathname: '/**' }],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'motion/react'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          {
            key: 'Content-Security-Policy',
            value:
              "frame-ancestors 'self' https://us.posthog.com https://eu.posthog.com https://app.posthog.com; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
