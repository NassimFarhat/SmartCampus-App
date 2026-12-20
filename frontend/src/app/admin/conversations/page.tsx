'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Pager } from '@/components/ui/pager';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { conversationsApi } from '@/lib/api/services';
import { ConversationStatus } from '@/lib/api/types';
import { CHANNEL_LABEL, CONVERSATION_STATUS_LABEL, formatDateTime } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

function ConversationsList() {
  const params = useSearchParams();
  const userId = params.get('userId') ?? undefined;
  const [status, setStatus] = useState<ConversationStatus | ''>((params.get('status') as ConversationStatus) ?? '');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const list = useResource(() => conversationsApi.list({ page, size: 20, status: status || undefined, search: search || undefined, userId }),
    [page, status, search, userId]);

  return (
    <>
      <PageHeader title="Conversations" description="Toutes les conversations avec l’assistant, et pour chaque réponse : sources, agent, temps et contrôle." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input aria-label="Rechercher" className="max-w-xs" placeholder="Mot, e-mail, nom ou téléphone" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <Select aria-label="État" className="w-44" value={status} onChange={(e) => { setStatus(e.target.value as ConversationStatus | ''); setPage(1); }}>
          <option value="">Tous les états</option>
          {(['open', 'handoff', 'closed'] as const).map((s) => <option key={s} value={s}>{CONVERSATION_STATUS_LABEL[s]}</option>)}
        </Select>
        {userId && <Link href="/admin/conversations" className="text-sm">Voir tous les candidats</Link>}
      </div>
      {list.error && <Notice action={<Button size="sm" onClick={list.reload}>Réessayer</Button>}>{list.error}</Notice>}
      {list.loading && !list.data && <Spinner />}
      {list.data?.total === 0 && <EmptyState title="Aucune conversation.">Elles apparaissent dès qu’un candidat pose une question.</EmptyState>}
      {!!list.data?.items.length && (
        <>
          <Table caption="Conversations">
            <thead><tr><Th>Conversation</Th><Th>Candidat</Th><Th>Messages</Th><Th>État</Th><Th>Dernier message</Th></tr></thead>
            <tbody>
              {list.data.items.map((c) => (
                <tr key={c.id}>
                  <Td className="max-w-md">
                    <Link href={`/admin/conversations/${c.id}`} className="font-medium">{c.title}</Link>
                    {c.lastMessage && <span className="block truncate text-xs text-muted" dir="auto">{c.lastMessage}</span>}
                  </Td>
                  <Td className="text-muted">
                    {c.ownerEmail ?? [c.candidateName, c.candidatePhone].filter(Boolean).join(', ')}
                    {c.channel !== 'web' && <span className="ml-2"><Badge tone={c.channel === 'whatsapp' ? 'ok' : 'olive'}>{CHANNEL_LABEL[c.channel] ?? c.channel}</Badge></span>}
                  </Td>
                  <Td className="tabular-nums">{c.messageCount}</Td>
                  <Td><Badge tone={c.status === 'handoff' ? 'warn' : c.status === 'open' ? 'ok' : 'neutral'}>{CONVERSATION_STATUS_LABEL[c.status]}</Badge></Td>
                  <Td className="whitespace-nowrap text-muted">{formatDateTime(c.lastMessageAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} size={20} total={list.data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}

export default function ConversationsPage() {
  return <Suspense><ConversationsList /></Suspense>;
}
