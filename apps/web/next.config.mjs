/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@boardgame/shared'],
  productionBrowserSourceMaps: true,
  images: {
    formats: ['image/webp'],
    minimumCacheTTL: 2678400,
    imageSizes: [32, 48, 64, 96, 128, 192, 256, 384],
    deviceSizes: [640, 1080, 1920],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self' https://us.posthog.com https://eu.posthog.com https://app.posthog.com",
          },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
