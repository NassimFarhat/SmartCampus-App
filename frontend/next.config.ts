import type { NextConfig } from 'next';

/**
 * Le navigateur appelle /api/... sur la même origine que les pages ; Next.js relaie vers le backend NestJS.
 * Une seule origine : pas de CORS à régler, et les navigateurs qui bloquent les appels vers un autre port
 * (navigateur intégré, extensions) fonctionnent aussi.
 */
const BACKEND_URL = (process.env.BACKEND_URL ?? 'http://127.0.0.1:3001').replace(/\/+$/, '');

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: false, // les réponses en flux (SSE) de l'assistant doivent passer sans être mises en tampon
  experimental: { proxyTimeout: 130_000 }, // une réponse de l'assistant peut prendre jusqu'à 90 s (file d'attente)
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default config;
