import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    // PDFs de ASO enviados pelo médico
    serverActions: { bodySizeLimit: '10mb' }
  },
  poweredByHeader: false
};

export default nextConfig;
