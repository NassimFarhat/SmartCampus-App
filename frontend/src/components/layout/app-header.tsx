'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { Button } from '../ui/button';
import { cx } from '../ui/cx';
import { Wordmark } from './wordmark';

const LINKS = [
  { href: '/chat', label: 'Assistant' },
  { href: '/profil', label: 'Mon profil' },
  { href: '/faq', label: 'Questions fréquentes' },
];

/** Bandeau de l'espace candidat. */
export function AppHeader() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2.5 md:h-16 md:flex-nowrap md:py-0 md:px-6">
      <Wordmark href="/chat" />
      <nav aria-label="Espace candidat" className="order-last -mx-1 flex w-full items-center gap-1 overflow-x-auto md:order-none md:mx-0 md:w-auto">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={pathname.startsWith(l.href) ? 'page' : undefined}
            className={cx('shrink-0 rounded-md px-3 py-1.5 text-sm text-ink no-underline hover:bg-paper',
              pathname.startsWith(l.href) && 'bg-olive-soft font-medium text-olive-dark')}>
            {l.label}
          </Link>
        ))}
        {user?.role === 'admin' && (
          <Link href="/admin" className="shrink-0 rounded-md px-3 py-1.5 text-sm text-sea no-underline hover:bg-paper">Administration</Link>
        )}
      </nav>
      <div className="flex items-center gap-3">
        <span className="hidden text-sm text-muted lg:inline">{user?.fullName}</span>
        <Button size="sm" variant="ghost" className="whitespace-nowrap" onClick={() => { logout(); router.replace('/login'); }}>Se déconnecter</Button>
      </div>
    </header>
  );
}
