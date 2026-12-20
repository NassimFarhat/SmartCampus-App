'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AppHeader } from '@/components/layout/app-header';
import { Wordmark } from '@/components/layout/wordmark';
import { SchoolBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, Notice } from '@/components/ui/notice';
import { Spinner } from '@/components/ui/spinner';
import { faqApi } from '@/lib/api/services';
import { School } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { useResource } from '@/lib/hooks/use-resource';
import { RichText } from '@/features/chat/rich-text';

/** Questions fréquentes publiées par l'équipe (page publique). */
export default function FaqPage() {
  const { user } = useAuth();
  const [school, setSchool] = useState<School | undefined>();
  const faq = useResource(() => faqApi.published(school), [school]);
  return (
    <div className="flex min-h-dvh flex-col">
      {user ? <AppHeader /> : <header className="flex h-16 items-center justify-between border-b border-line bg-surface px-6"><Wordmark /><Link href="/login">Se connecter</Link></header>}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-2xl">Questions fréquentes</h1>
        <p className="mt-2 text-muted">Réponses écrites par l’équipe d’admission. L’assistant les connaît aussi.</p>
        <div className="mt-4 flex gap-2" role="group" aria-label="Filtrer par école">
          {([undefined, 'IIT', 'ISB'] as const).map((s) => (
            <Button key={s ?? 'all'} size="sm" variant={school === s ? 'primary' : 'secondary'} aria-pressed={school === s} onClick={() => setSchool(s)}>{s ?? 'Toutes'}</Button>
          ))}
        </div>
        <div className="mt-6">
          {faq.loading && <Spinner />}
          {faq.error && <Notice action={<Button size="sm" onClick={faq.reload}>Réessayer</Button>}>{faq.error}</Notice>}
          {faq.data?.length === 0 && <EmptyState title="Aucune question publiée pour le moment.">Posez directement votre question à l’assistant.</EmptyState>}
          {!!faq.data?.length && <div className="divide-y divide-line rounded-lg border border-line bg-surface">
            {faq.data.map((f) => (
              <details key={f.id} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-medium">
                  <span dir="auto">{f.question}</span><SchoolBadge school={f.school} empty="Les deux écoles" />
                </summary>
                <RichText text={f.answer} className="mt-3 text-ink/90" />
              </details>
            ))}
          </div>}
        </div>
      </main>
    </div>
  );
}
