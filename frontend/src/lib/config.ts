/**
 * Adresse du backend vue du navigateur. Vide par défaut : les appels partent vers /api/... sur la même origine et
 * Next.js les relaie au backend (next.config.ts). Le navigateur ne parle jamais directement au service IA.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
