import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async rewrites() {
    const upstream = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
    if (process.env.NEXT_PUBLIC_USE_API_PROXY !== 'true' || !upstream) return [];
    const url = new URL(upstream);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/api/v1' || url.search || url.hash) {
      throw new Error('API proxy requires a hosted HTTPS API base ending in /api/v1');
    }
    return [{ source: '/api/v1/:path*', destination: upstream + '/:path*' }];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'image.tmdb.org',
        pathname: '/t/p/**',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
        pathname: '/wikipedia/**',
      },
      {
        protocol: 'https',
        hostname: 'static.tvmaze.com',
        pathname: '/uploads/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '4000',
        pathname: '/cdn/**',
      },
    ],
  },
};

export default nextConfig;
