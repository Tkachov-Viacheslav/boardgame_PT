/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@boardgame/shared'],
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
};

export default nextConfig;
