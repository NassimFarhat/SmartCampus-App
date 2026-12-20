'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { CampaignStatusBadge, CountsLine, MessageStatusBadge } from '@/features/admin/campaign-status';
import { channelHint, useChannelLive } from '@/features/admin/channels';
import { RichText } from '@/features/chat/rich-text';
import { errorMessage } from '@/lib/api/http';
import { campaignsApi } from '@/lib/api/services';
import { CampaignMessage } from '@/lib/api/types';
import { CHANNEL_LABEL, formatDateTime, LANG_LABEL, PHASE_LABEL } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const campaign = useResource(() => campaignsApi.get(id), [id]);
  const [busy, setBusy] = useState<'generate' | 'send' | null>(null);
  const [editing, setEditing] = useState<CampaignMessage | null>(null);
  const [content, setContent] = useState('');
  const c = campaign.data;
  const live = useChannelLive();

  // pendant la rédaction (en tâche de fond côté serveur), l'avancement est relu toutes les 2 secondes
  useEffect(() => {
    if (c?.status !== 'generating') return;
    const timer = setInterval(() => void campaign.reload(), 2000);
    return () => clearInterval(timer);
  }, [c?.status, campaign.reload]);

  async function generate() {
    setBusy('generate');
    try {
      const { queued } = await campaignsApi.generate(id);
      toast(queued ? `Rédaction de ${queued} message(s) lancée.` : 'Tous les messages sont déjà rédigés.');
      await campaign.reload();
    } catch (e) { toast(errorMessage(e), 'danger'); } finally { setBusy(null); }
  }

  async function send() {
    const n = c?.counts.generated ?? 0;
    if (!window.confirm(`Envoyer ${n} message(s) par ${CHANNEL_LABEL[c!.channel]} ? Un candidat qui a répondu STOP entre-temps est écarté.`)) return;
    setBusy('send');
    try { await campaignsApi.send(id); toast('Campagne envoyée.'); await campaign.reload(); } catch (e) { toast(errorMessage(e), 'danger'); } finally { setBusy(null); }
  }

  async function remove() {
    if (!window.confirm('Supprimer cette campagne et ses messages ?')) return;
    try { await campaignsApi.remove(id); toast('Campagne supprimée.'); router.replace('/admin/campagnes'); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function saveMessage() {
    if (!editing) return;
    try {
      await campaignsApi.editMessage(id, editing.id, content);
      toast('Message enregistré.');
      setEditing(null);
      await campaign.reload();
    } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  if (campaign.error) return <Notice action={<Button size="sm" onClick={campaign.reload}>Réessayer</Button>}>{campaign.error}</Notice>;
  if (!c) return <Spinner />;
  const toWrite = (c.counts.pending ?? 0) + (c.counts.failed ?? 0);

  return (
    <>
      <Link href="/admin/campagnes" className="text-sm">Toutes les campagnes</Link>
      <PageHeader title={c.name}
        description={`${CHANNEL_LABEL[c.channel]}, ${LANG_LABEL[c.lang]}, ${PHASE_LABEL[c.phase]}. ${c.recipients} destinataire(s).`}
        actions={<>
          {c.status !== 'sent' && <Button onClick={generate} busy={busy === 'generate' || c.status === 'generating'} disabled={!toWrite}>{c.status === 'generating' ? 'Rédaction en cours' : `Rédiger ${toWrite} message(s)`}</Button>}
          {c.status !== 'sent' && <Button variant="primary" onClick={send} busy={busy === 'send'} disabled={!c.counts.generated || c.status === 'generating'}>Envoyer</Button>}
          <Button variant="danger" onClick={remove} disabled={c.status === 'generating'}>Supprimer</Button>
        </>} />
      <div className="mb-6 flex flex-wrap items-center gap-3 text-sm"><CampaignStatusBadge status={c.status} /><CountsLine counts={c.counts} /></div>
      {c.channel !== 'web' && <Notice tone={live[c.channel] ? 'info' : 'warn'} className="mb-4">{channelHint(c.channel, live[c.channel])}</Notice>}
      <ol className="flex flex-col gap-3">
        {c.messages.map((m) => (
          <li key={m.id} className="rounded-lg border border-line bg-surface p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{m.candidate?.firstName} {m.candidate?.lastName}
                <span className="ml-2 text-xs font-normal text-muted">{[m.candidate?.email, m.candidate?.phone].filter(Boolean).join(', ')}{m.candidate?.userId ? ', a un compte' : ''}</span>
              </span>
              <span className="flex items-center gap-2"><MessageStatusBadge status={m.status} />{m.sentAt && <span className="text-xs text-muted">{formatDateTime(m.sentAt)}</span>}</span>
            </div>
            {m.content ? <RichText text={m.content} className="text-sm" /> : <p className="text-sm text-muted">Pas encore rédigé.</p>}
            {m.error && <p className="mt-2 text-sm text-danger">{m.error}</p>}
            {(m.status === 'generated' || m.status === 'failed') && m.content !== null && (
              <Button size="sm" variant="ghost" className="-ml-3 mt-2" onClick={() => { setEditing(m); setContent(m.content ?? ''); }}>Corriger le texte</Button>
            )}
          </li>
        ))}
      </ol>
      <Modal open={editing !== null} wide title="Corriger le message" onClose={() => setEditing(null)}>
        <div className="flex flex-col gap-3">
          <Textarea rows={8} value={content} onChange={(e) => setContent(e.target.value)} maxLength={2000} aria-label="Texte du message" dir="auto" />
          <p className="text-xs text-muted">Gardez la mention STOP : elle permet au candidat de ne plus être relancé.</p>
          <div className="flex justify-end gap-2"><Button onClick={() => setEditing(null)}>Annuler</Button><Button variant="primary" onClick={saveMessage} disabled={content.trim().length < 5}>Enregistrer</Button></div>
        </div>
      </Modal>
    </>
  );
}
