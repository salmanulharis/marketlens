import { existsSync } from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

const repositoryRoot = path.join(__dirname, '../..');
const envFile = path.join(repositoryRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

function apiUrl(): string {
  const url = process.env.API_URL;
  if (!url && !process.env.VERCEL) return 'http://localhost:3001';
  if (!url || !URL.canParse(url)) throw new Error('API_URL must be the address of the API');
  return url.replace(/\/+$/, '');
}

const nextConfig: NextConfig = {
  agentRules: false,
  turbopack: { root: repositoryRoot },
  // Keeps browser requests same-origin, so the API needs no CORS setup.
  rewrites: async () => [{ source: '/api/:path*', destination: `${apiUrl()}/:path*` }],
};

export default nextConfig;
