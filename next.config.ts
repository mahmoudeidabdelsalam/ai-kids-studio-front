import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow images from the local WordPress .test domain
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ai-kids-studio-wp.test',
      },
      {
        protocol: 'https',
        hostname: '*.example.com',
      },
    ],
  },
  // Disable strict HTTPS for local self-signed certs (dev only)
  // NODE_TLS_REJECT_UNAUTHORIZED=0 is set in the dev script
};

export default nextConfig;
