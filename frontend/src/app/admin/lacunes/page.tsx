'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState, Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { errorMessage } from '@/lib/api/http';
import { insightsApi } from '@/lib/api/services';
import { GapCluster } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

/** Ce que l'assistant n'a pas su dire : à combler par une question fréquente, un document ou une page du site. */
export default function GapsPage() {
  const list = useResource(() => insightsApi.unanswered(200), []);
  const [clusters, setClusters] = useState<GapCluster[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function group() {
    setBusy(true);
    setError(null);
    try { setClusters((await insightsApi.gaps()).clusters); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Questions sans réponse"
        description="Questions pour lesquelles l’assistant n’a rien trouvé de sûr dans les sources et a préféré le dire. Regroupées par sujet, elles montrent quoi ajouter."
        actions={<Button variant="primary" onClick={group} busy={busy} disabled={!list.data?.length}>Regrouper par sujet</Button>} />
      {error && <Notice className="mb-4">{error}</Notice>}
      {clusters && (
        <section className="mb-8">
          <h2 className="mb-3 text-base">Sujets qui reviennent</h2>
          {clusters.length === 0 ? <p className="text-sm text-muted">Aucun groupe.</p> : (
            <ul className="grid gap-3 md:grid-cols-2">
              {clusters.map((c) => (
                <li key={c.label} className="rounded-lg border border-line bg-surface p-4">
                  <p className="font-medium">{c.label} <span className="font-normal text-muted">({c.size} question{c.size > 1 ? 's' : ''})</span></p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/85">{c.examples.map((e) => <li key={e} dir="auto">{e}</li>)}</ul>
                  <Link href="/admin/faq" className="mt-3 inline-block text-sm">Écrire une question fréquente</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {list.error && <Notice action={<Button size="sm" onClick={list.reload}>Réessayer</Button>}>{list.error}</Notice>}
      {list.loading && !list.data && <Spinner />}
      {list.data?.length === 0 && <EmptyState title="Aucune question sans réponse.">L’assistant a trouvé une source pour chaque question posée.</EmptyState>}
      {!!list.data?.length && (
        <Table caption="Questions sans réponse">
          <thead><tr><Th>Question</Th><Th>Posée le</Th><Th /></tr></thead>
          <tbody>
            {list.data.map((q) => (
              <tr key={`${q.conversationId}-${q.askedAt}`}>
                <Td dir="auto">{q.question}</Td>
                <Td className="whitespace-nowrap text-muted">{formatDateTime(q.askedAt)}</Td>
                <Td className="text-right"><Link href={`/admin/conversations/${q.conversationId}`} className="text-sm">Voir la conversation</Link></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
