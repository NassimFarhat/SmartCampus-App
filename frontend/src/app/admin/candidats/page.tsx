'use client';

import { useRouter } from 'next/navigation';
import { ChangeEvent, useRef, useState } from 'react';
import { Badge, SchoolBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { EmptyState, Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Pager } from '@/components/ui/pager';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { CampaignForm } from '@/features/admin/campaign-form';
import { CandidateForm, CSV_HEADER, parseCandidatesCsv } from '@/features/admin/candidate-form';
import { errorMessage } from '@/lib/api/http';
import { campaignsApi, candidatesApi } from '@/lib/api/services';
import { Candidate, School, Stage, STAGES } from '@/lib/api/types';
import { formatDateTime, STAGE_LABEL } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

type Flag = '' | 'handoff' | 'optOut';

/** Fiches des candidats : remplies par l'équipe, par le candidat et par ce que l'assistant comprend dans le chat. */
export default function CandidatesPage() {
  const toast = useToast();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [school, setSchool] = useState<School | ''>('');
  const [stage, setStage] = useState<Stage | ''>('');
  const [flag, setFlag] = useState<Flag>('');
  const list = useResource(() => candidatesApi.list({
    page, size: 20, search: search || undefined, school: school || undefined, stage: stage || undefined,
    handoff: flag === 'handoff' ? true : undefined, optOut: flag === 'optOut' ? true : undefined,
  }), [page, search, school, stage, flag]);
  const [editing, setEditing] = useState<Candidate | 'new' | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [campaign, setCampaign] = useState(false);
  const [importing, setImporting] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const filter = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setPage(1); };
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function remove(c: Candidate) {
    if (!window.confirm(`Supprimer la fiche de ${c.firstName} ? Ses messages de campagne seront supprimés.`)) return;
    try { await candidatesApi.remove(c.id); toast('Fiche supprimée.'); await list.reload(); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setImporting(true);
    try {
      const { rows, skipped } = parseCandidatesCsv(await f.text());
      if (!rows.length) throw new Error('Aucune ligne utilisable dans le fichier.');
      const out = await candidatesApi.import(rows);
      toast(`${out.created} fiche(s) importée(s)${skipped ? `, ${skipped} ligne(s) sans prénom ignorée(s)` : ''}.`);
      await list.reload();
    } catch (err) {
      toast(errorMessage(err), 'danger');
    } finally {
      setImporting(false);
    }
  }

  const items = list.data?.items ?? [];
  const allChecked = items.length > 0 && items.every((c) => selected.has(c.id));

  return (
    <>
      <PageHeader title="Fiches candidats"
        description="Ce que l’on sait de chaque candidat : l’assistant ne redemande jamais ce qui est déjà rempli et complète la fiche pendant la conversation."
        actions={<>
          <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={onFile} />
          <Button onClick={() => file.current?.click()} busy={importing} title={`En-tête : ${CSV_HEADER}`}>Importer un CSV</Button>
          <Button variant="primary" onClick={() => setEditing('new')}>Ajouter un candidat</Button>
        </>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input aria-label="Rechercher" className="max-w-xs" placeholder="Nom, e-mail, téléphone" value={search} onChange={(e) => filter(setSearch)(e.target.value)} />
        <Select aria-label="École" className="w-44" value={school} onChange={(e) => filter(setSchool)(e.target.value as School | '')}><option value="">Les deux écoles</option><option>IIT</option><option>ISB</option></Select>
        <Select aria-label="Étape" className="w-40" value={stage} onChange={(e) => filter(setStage)(e.target.value as Stage | '')}><option value="">Toutes les étapes</option>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</Select>
        <Select aria-label="Suivi" className="w-48" value={flag} onChange={(e) => filter(setFlag)(e.target.value as Flag)}><option value="">Tous</option><option value="handoff">À rappeler</option><option value="optOut">Ne plus relancer</option></Select>
      </div>
      {selected.size > 0 && (
        <Notice tone="info" className="mb-4" action={<span className="flex gap-2"><Button size="sm" onClick={() => setSelected(new Set())}>Vider</Button><Button size="sm" variant="primary" onClick={() => setCampaign(true)}>Relancer ces candidats</Button></span>}>
          {selected.size} candidat(s) sélectionné(s).
        </Notice>
      )}
      {list.error && <Notice action={<Button size="sm" onClick={list.reload}>Réessayer</Button>}>{list.error}</Notice>}
      {list.loading && !list.data && <Spinner />}
      {list.data?.total === 0 && <EmptyState title="Aucune fiche.">Les fiches se créent à l’inscription d’un candidat, à la main ou par import d’un fichier CSV ({CSV_HEADER}).</EmptyState>}
      {!!items.length && (
        <>
          <Table caption="Candidats">
            <thead><tr>
              <Th className="w-8"><input type="checkbox" aria-label="Tout sélectionner" className="accent-olive" checked={allChecked}
                onChange={() => setSelected((s) => { const n = new Set(s); items.forEach((c) => (allChecked ? n.delete(c.id) : n.add(c.id))); return n; })} /></Th>
              <Th>Candidat</Th><Th>Bac</Th><Th>École</Th><Th>Étape</Th><Th>Suivi</Th><Th>Mise à jour</Th><Th className="text-right">Actions</Th>
            </tr></thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <Td><input type="checkbox" aria-label={`Sélectionner ${c.firstName}`} className="accent-olive" checked={selected.has(c.id)} onChange={() => toggle(c.id)} /></Td>
                  <Td>
                    <span className="font-medium">{c.firstName} {c.lastName}</span>
                    <span className="block text-xs text-muted">{[c.email, c.phone].filter(Boolean).join(', ') || 'pas de contact'}{c.userId ? '' : ', sans compte'}</span>
                  </Td>
                  <Td>{c.bacSection ?? '—'}{c.average !== null && <span className="block text-xs text-muted">{c.average}/20</span>}</Td>
                  <Td><SchoolBadge school={c.school} /></Td>
                  <Td>{STAGE_LABEL[c.stage]}</Td>
                  <Td className="space-x-1">{c.handoff && <Badge tone="warn">À rappeler</Badge>}{c.optOut && <Badge>STOP</Badge>}</Td>
                  <Td className="whitespace-nowrap text-muted">{formatDateTime(c.updatedAt)}</Td>
                  <Td className="whitespace-nowrap text-right">
                    {c.userId && <Button size="sm" variant="ghost" onClick={() => router.push(`/admin/conversations?userId=${c.userId}`)}>Conversations</Button>}
                    <Button size="sm" variant="ghost" onClick={() => setEditing(c)}>Modifier</Button>
                    <Button size="sm" variant="ghost" className="text-danger" onClick={() => remove(c)}>Supprimer</Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} size={20} total={list.data!.total} onPage={setPage} />
        </>
      )}

      <Modal open={editing !== null} wide title={editing === 'new' ? 'Nouveau candidat' : 'Modifier la fiche'} onClose={() => setEditing(null)}>
        {editing !== null && (
          <CandidateForm initial={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onSubmit={async (data) => {
            if (editing === 'new') await candidatesApi.create(data); else await candidatesApi.update(editing.id, data);
            toast(editing === 'new' ? 'Candidat ajouté.' : 'Fiche enregistrée.');
            setEditing(null);
            await list.reload();
          }} />
        )}
      </Modal>
      <Modal open={campaign} wide title="Nouvelle campagne de relance" onClose={() => setCampaign(false)}>
        {campaign && (
          <CampaignForm candidateIds={[...selected]} onCancel={() => setCampaign(false)} onSubmit={async (data) => {
            const c = await campaignsApi.create(data);
            toast('Campagne créée.');
            router.push(`/admin/campagnes/${c.id}`);
          }} />
        )}
      </Modal>
    </>
  );
}
