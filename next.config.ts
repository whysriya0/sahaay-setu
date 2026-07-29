import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow bigger API responses for SSE streaming
  serverExternalPackages: ['better-sqlite3'],

  // Keep static HTML files accessible from /static/
  // (P1 backup files live in the root; Next.js serves /public)
};

export default nextConfig;
