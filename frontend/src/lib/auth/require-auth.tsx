'use client';

import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { Role } from '../api/types';
import { homeFor, useAuth } from './auth-context';
import { Spinner } from '@/components/ui/spinner';

/** Garde côté interface : sans session → connexion ; mauvais rôle → page d'accueil du rôle. Le backend revérifie tout. */
export function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
  const { user, ready, signedOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = !!user && (!role || user.role === role);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(signedOut ? '/login' : `/login?next=${encodeURIComponent(pathname)}`);
    else if (role && user.role !== role) router.replace(homeFor(user));
  }, [ready, user, role, router, pathname, signedOut]);

  if (!ready || !allowed) {
    return <div className="grid min-h-dvh place-items-center"><Spinner label="Chargement de la session" /></div>;
  }
  return <>{children}</>;
}
