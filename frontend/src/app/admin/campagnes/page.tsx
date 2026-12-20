'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { EmptyState, Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Pager } from '@/components/ui/pager';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { CampaignForm } from '@/features/admin/campaign-form';
import { CampaignStatusBadge, CountsLine } from '@/features/admin/campaign-status';
import { campaignsApi } from '@/lib/api/services';
import { CHANNEL_LABEL, formatDateTime, LANG_LABEL, PHASE_LABEL } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

export default function CampaignsPage() {
  const toast = useToast();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const list = useResource(() => campaignsApi.list(page), [page]);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader title="Campagnes de relance"
        description="Un message aux nouveaux bacheliers (fiches, ou une liste de numéros collée ou importée), rédigé par l’assistant ou commun à tous, relu, puis envoyé (WhatsApp, web, SMS, e-mail)."
        actions={<Button variant="primary" onClick={() => setCreating(true)}>Nouvelle campagne</Button>} />
      {list.error && <Notice action={<Button size="sm" onClick={list.reload}>Réessayer</Button>}>{list.error}</Notice>}
      {list.loading && !list.data && <Spinner />}
      {list.data?.total === 0 && <EmptyState title="Aucune campagne." action={<Button onClick={() => setCreating(true)}>Créer la première</Button>}>Choisissez des candidats par école ou par étape, ou sélectionnez-les dans les fiches.</EmptyState>}
      {!!list.data?.items.length && (
        <>
          <Table caption="Campagnes">
            <thead><tr><Th>Campagne</Th><Th>Canal</Th><Th>Langue</Th><Th>Destinataires</Th><Th>Messages</Th><Th>État</Th></tr></thead>
            <tbody>
              {list.data.items.map((c) => (
                <tr key={c.id}>
                  <Td><Link href={`/admin/campagnes/${c.id}`} className="font-medium">{c.name}</Link><span className="block text-xs text-muted">{PHASE_LABEL[c.phase]}, créée le {formatDateTime(c.createdAt)}</span></Td>
                  <Td>{CHANNEL_LABEL[c.channel]}</Td>
                  <Td>{LANG_LABEL[c.lang]}</Td>
                  <Td className="tabular-nums">{c.recipients}</Td>
                  <Td><CountsLine counts={c.counts} /></Td>
                  <Td><CampaignStatusBadge status={c.status} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} size={20} total={list.data.total} onPage={setPage} />
        </>
      )}
      <Modal open={creating} wide title="Nouvelle campagne de relance" onClose={() => setCreating(false)}>
        {creating && (
          <CampaignForm onCancel={() => setCreating(false)} onSubmit={async (data) => {
            const c = await campaignsApi.create(data) as Awaited<ReturnType<typeof campaignsApi.create>> & { imported?: { created: number; existing: number; invalid: string[] } };
            const i = c.imported;
            toast(i ? `Campagne créée : ${i.created} fiche(s) créée(s), ${i.existing} déjà connue(s)${i.invalid.length ? `, ${i.invalid.length} numéro(s) illisible(s)` : ''}.` : 'Campagne créée.');
            router.push(`/admin/campagnes/${c.id}`);
          }} />
        )}
      </Modal>
    </>
  );
}
