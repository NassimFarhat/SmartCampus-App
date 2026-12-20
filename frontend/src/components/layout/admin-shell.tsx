'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { Button } from '../ui/button';
import { cx } from '../ui/cx';
import { Wordmark } from './wordmark';

const GROUPS: { title: string; links: { href: string; label: string }[] }[] = [
  { title: 'Suivi', links: [
    { href: '/admin', label: 'Tableau de bord' },
    { href: '/admin/conversations', label: 'Conversations' },
    { href: '/admin/lacunes', label: 'Questions sans réponse' },
  ] },
  { title: 'Candidats', links: [
    { href: '/admin/candidats', label: 'Fiches candidats' },
    { href: '/admin/campagnes', label: 'Campagnes de relance' },
  ] },
  { title: 'Ce que l’assistant sait', links: [
    { href: '/admin/formations', label: 'Formations et frais' },
    { href: '/admin/faq', label: 'Questions fréquentes' },
    { href: '/admin/documents', label: 'Documents ajoutés' },
    { href: '/admin/sources', label: 'Pages du site' },
  ] },
  { title: 'Réglages', links: [
    { href: '/admin/reglages', label: 'Réglages de l’assistant' },
    { href: '/admin/whatsapp', label: 'WhatsApp' },
    { href: '/admin/utilisateurs', label: 'Comptes' },
  ] },
];

/** Cadre de l'administration : menu par usage (suivre, relancer, nourrir l'assistant, régler). */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href));

  return (
    <div className="flex min-h-dvh">
      <aside className={cx('fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-line bg-surface transition-transform md:static md:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-16 items-center border-b border-line px-5"><Wordmark href="/admin" /></div>
        <nav aria-label="Administration" className="flex-1 overflow-y-auto px-3 py-4">
          {GROUPS.map((g) => (
            <div key={g.title} className="mb-5">
              <p className="px-2 pb-1 text-xs font-medium text-muted">{g.title}</p>
              <ul>
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={() => setOpen(false)} aria-current={isActive(l.href) ? 'page' : undefined}
                      className={cx('block rounded-md px-2 py-1.5 text-sm text-ink no-underline hover:bg-paper',
                        isActive(l.href) && 'bg-olive-soft font-medium text-olive-dark')}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-line px-5 py-3 text-sm">
          <p className="truncate font-medium">{user?.fullName}</p>
          <p className="truncate text-xs text-muted">{user?.email}</p>
          <div className="mt-2 flex gap-2">
            <Link href="/chat" className="text-sm">Essayer l’assistant</Link>
          </div>
          <Button size="sm" variant="ghost" className="-ml-3 mt-1" onClick={() => { logout(); router.replace('/login'); }}>Se déconnecter</Button>
        </div>
      </aside>
      {open && <button aria-label="Fermer le menu" className="fixed inset-0 z-20 bg-ink/30 md:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center border-b border-line bg-surface px-4 md:hidden">
          <Button size="sm" onClick={() => setOpen(true)} aria-expanded={open}>Menu</Button>
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
