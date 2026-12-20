'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { MessageItem } from '@/features/chat/message-item';
import { errorMessage } from '@/lib/api/http';
import { conversationsApi } from '@/lib/api/services';
import { ConversationStatus, Message } from '@/lib/api/types';
import { AGENT_LABEL, CHANNEL_LABEL, CONVERSATION_STATUS_LABEL, formatDateTime, formatMs, LANG_LABEL } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

/** Une conversation telle que l'équipe la relit : chaque réponse avec son parcours dans la chaîne. */
export default function ConversationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const conv = useResource(() => conversationsApi.get(id), [id]);

  async function setStatus(status: ConversationStatus) {
    try {
      const c = await conversationsApi.setStatus(id, status);
      conv.setData((cur) => ({ messages: cur?.messages ?? [], conversation: c }));
      toast('État mis à jour.');
    } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function remove() {
    if (!window.confirm('Supprimer cette conversation ?')) return;
    try { await conversationsApi.remove(id); toast('Conversation supprimée.'); router.replace('/admin/conversations'); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  if (conv.error) return <Notice action={<Button size="sm" onClick={conv.reload}>Réessayer</Button>}>{conv.error}</Notice>;
  if (!conv.data) return <Spinner />;
  const { conversation: c, messages } = conv.data;

  return (
    <>
      <Link href="/admin/conversations" className="text-sm">Toutes les conversations</Link>
      <PageHeader title={c.title}
        description={`Commencée le ${formatDateTime(c.createdAt)}, canal ${CHANNEL_LABEL[c.channel] ?? c.channel}, ${messages.length} message(s).`}
        actions={<>
          <Select aria-label="État" className="w-44" value={c.status} onChange={(e) => setStatus(e.target.value as ConversationStatus)}>
            {(['open', 'handoff', 'closed'] as const).map((s) => <option key={s} value={s}>{CONVERSATION_STATUS_LABEL[s]}</option>)}
          </Select>
          <Button variant="danger" onClick={remove}>Supprimer</Button>
        </>} />
      <div className="flex max-w-3xl flex-col gap-4">
        {messages.map((m) => (
          <div key={m.id}>
            <MessageItem message={m} showFacts={false} />
            {m.role === 'assistant' && !m.meta.campaignId && <Trace message={m} />}
          </div>
        ))}
      </div>
    </>
  );
}

/** Détail technique d'une réponse (pour l'équipe et la soutenance). */
function Trace({ message }: { message: Message }) {
  const m = message.meta;
  const v = m.verification;
  return (
    <details className="ml-1 mt-1 text-xs text-muted">
      <summary className="cursor-pointer select-none">Parcours de la réponse</summary>
      <dl className="mt-2 grid max-w-2xl grid-cols-[10rem_1fr] gap-x-3 gap-y-1 rounded-md border border-line bg-surface p-3">
        <dt>Agent</dt><dd>{m.agent ? AGENT_LABEL[m.agent] ?? m.agent : '—'}</dd>
        <dt>Routage</dt><dd>{m.route ?? '—'}</dd>
        <dt>Intention, étape</dt><dd>{m.intent ?? '—'}, {m.stage ?? '—'}</dd>
        <dt>Question comprise</dt><dd>{m.understood ?? 'telle quelle'}</dd>
        <dt>Langue</dt><dd>{m.language ? LANG_LABEL[m.language] ?? m.language : '—'}</dd>
        <dt>Modèle</dt><dd>{m.model ?? '—'}</dd>
        <dt>Temps</dt><dd>{formatMs(m.latencyMs)}{m.cached ? ' (réponse déjà rédigée)' : ''}</dd>
        <dt>Contrôle</dt>
        <dd>{v ? `${v.checked} élément(s) contrôlé(s)${v.unverified.length ? `, retirées : ${v.unverified.join(' / ')}` : ''}${v.fallback ? ', réponse prudente' : ''}` : '—'}</dd>
        <dt>Signaux</dt>
        <dd className="space-x-1">{m.abstained && <Badge tone="warn">sans réponse sûre</Badge>}{m.handoff && <Badge tone="warn">demande un conseiller</Badge>}{m.optOut && <Badge>STOP</Badge>}{!m.abstained && !m.handoff && !m.optOut && 'aucun'}</dd>
      </dl>
    </details>
  );
}
