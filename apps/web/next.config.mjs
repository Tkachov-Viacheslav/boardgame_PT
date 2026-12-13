/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@boardgame/shared'],
  images: {
    formats: ['image/webp'],
    minimumCacheTTL: 2678400,
    imageSizes: [32, 48, 64, 96, 128, 192, 256, 384],
    deviceSizes: [640, 1080, 1920],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
};

export default nextConfig;
