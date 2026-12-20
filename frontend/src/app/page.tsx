'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { homeFor, useAuth } from '@/lib/auth/auth-context';

/** Accueil : chacun est envoyé vers son espace (assistant pour un candidat, tableau de bord pour l'équipe). */
export default function Home() {
  const { user, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready) router.replace(user ? homeFor(user) : '/login');
  }, [ready, user, router]);
  return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
}
