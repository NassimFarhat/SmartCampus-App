'use client';

import { useState } from 'react';
import { Badge, SchoolBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { EmptyState, Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { FeeForm, FormationForm } from '@/features/admin/formation-form';
import { errorMessage } from '@/lib/api/http';
import { formationsApi } from '@/lib/api/services';
import { Fee, Formation, Level, LEVELS, School } from '@/lib/api/types';
import { formatAmount, LEVEL_LABEL } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

/** Formations et frais : la base de l'équipe, que l'assistant lit pour les montants et les conditions. */
export default function FormationsPage() {
  const toast = useToast();
  const [school, setSchool] = useState<School | ''>('');
  const [level, setLevel] = useState<Level | ''>('');
  const [search, setSearch] = useState('');
  const list = useResource(() => formationsApi.list({ school: school || undefined, level: level || undefined, search: search || undefined }), [school, level, search]);
  const [editing, setEditing] = useState<Formation | 'new' | null>(null);
  const [fees, setFees] = useState<Formation | null>(null);
  const [feeEdit, setFeeEdit] = useState<Fee | 'new' | null>(null);

  const refreshFees = async (id: string) => {
    const all = await formationsApi.list();
    list.setData((cur) => (cur ?? []).map((f) => all.find((x) => x.id === f.id) ?? f));
    setFees(all.find((f) => f.id === id) ?? null);
  };

  async function toggle(f: Formation) {
    try {
      await formationsApi.update(f.id, { active: !f.active });
      toast(f.active ? 'Formation fermée : l’assistant ne la propose plus.' : 'Formation rouverte.');
      await list.reload();
    } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function remove(f: Formation) {
    if (!window.confirm(`Supprimer « ${f.name} » et ses montants ? Pour la retirer seulement des réponses, fermez-la plutôt.`)) return;
    try { await formationsApi.remove(f.id); toast('Formation supprimée.'); await list.reload(); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function removeFee(fee: Fee) {
    if (!fees || !window.confirm(`Supprimer le montant « ${fee.label} » ?`)) return;
    try { await formationsApi.removeFee(fees.id, fee.id); toast('Montant supprimé.'); await refreshFees(fees.id); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  return (
    <>
      <PageHeader title="Formations et frais"
        description="L’assistant lit cette base pour les montants, les niveaux et les conditions d’admission ; un changement est pris en compte en moins d’une minute."
        actions={<Button variant="primary" onClick={() => setEditing('new')}>Ajouter une formation</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Select aria-label="École" className="w-44" value={school} onChange={(e) => setSchool(e.target.value as School | '')}><option value="">Les deux écoles</option><option>IIT</option><option>ISB</option></Select>
        <Select aria-label="Niveau" className="w-44" value={level} onChange={(e) => setLevel(e.target.value as Level | '')}><option value="">Tous les niveaux</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</Select>
        <Input aria-label="Rechercher" className="max-w-xs" placeholder="Rechercher un nom" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {list.error && <Notice action={<Button size="sm" onClick={list.reload}>Réessayer</Button>}>{list.error}</Notice>}
      {list.loading && !list.data && <Spinner />}
      {list.data?.length === 0 && <EmptyState title="Aucune formation ne correspond.">Changez les filtres ou ajoutez une formation.</EmptyState>}
      {!!list.data?.length && (
        <Table caption="Formations">
          <thead><tr><Th>Formation</Th><Th>École</Th><Th>Niveau</Th><Th>Frais</Th><Th>État</Th><Th className="text-right">Actions</Th></tr></thead>
          <tbody>
            {list.data.map((f) => (
              <tr key={f.id} className={f.active ? '' : 'text-muted'}>
                <Td className="max-w-xs"><span className="font-medium">{f.name}</span>{f.url && <a href={f.url} target="_blank" rel="noreferrer" className="block truncate text-xs">{f.url}</a>}</Td>
                <Td><SchoolBadge school={f.school} /></Td>
                <Td>{LEVEL_LABEL[f.level]}</Td>
                <Td>{f.fees.length ? f.fees.map((fee) => <div key={fee.id} className="whitespace-nowrap">{fee.label} : <span className="tabular-nums">{formatAmount(fee.amount, fee.currency)}</span>{fee.period ? ` ${fee.period}` : ''}</div>) : <span className="text-muted">aucun montant</span>}</Td>
                <Td>{f.active ? <Badge tone="ok">Ouverte</Badge> : <Badge>Fermée</Badge>}</Td>
                <Td className="text-right whitespace-nowrap">
                  <Button size="sm" variant="ghost" onClick={() => { setFees(f); setFeeEdit(null); }}>Frais</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(f)}>Modifier</Button>
                  <Button size="sm" variant="ghost" onClick={() => toggle(f)}>{f.active ? 'Fermer' : 'Rouvrir'}</Button>
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => remove(f)}>Supprimer</Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal open={editing !== null} wide title={editing === 'new' ? 'Nouvelle formation' : 'Modifier la formation'} onClose={() => setEditing(null)}>
        {editing !== null && (
          <FormationForm initial={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onSubmit={async (data) => {
            if (editing === 'new') await formationsApi.create(data); else await formationsApi.update(editing.id, data);
            toast(editing === 'new' ? 'Formation ajoutée.' : 'Formation enregistrée.');
            setEditing(null);
            await list.reload();
          }} />
        )}
      </Modal>

      <Modal open={fees !== null} wide title={fees ? `Frais : ${fees.name}` : ''} onClose={() => setFees(null)}>
        {fees && (
          <div className="flex flex-col gap-4">
            {fees.fees.length === 0 && <p className="text-sm text-muted">Aucun montant : l’assistant dira qu’il n’a pas le montant et donnera le contact.</p>}
            <ul className="divide-y divide-line">
              {fees.fees.map((fee) => (
                <li key={fee.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                  <span>{fee.label} : <strong className="tabular-nums">{formatAmount(fee.amount, fee.currency)}</strong>{fee.period ? ` ${fee.period}` : ''}{fee.academicYear ? ` (${fee.academicYear})` : ''}</span>
                  <span className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => setFeeEdit(fee)}>Modifier</Button><Button size="sm" variant="ghost" className="text-danger" onClick={() => removeFee(fee)}>Supprimer</Button></span>
                </li>
              ))}
            </ul>
            {feeEdit ? (
              <FeeForm key={feeEdit === 'new' ? 'new' : feeEdit.id} initial={feeEdit === 'new' ? undefined : feeEdit} onCancel={() => setFeeEdit(null)} onSubmit={async (data) => {
                if (feeEdit === 'new') await formationsApi.addFee(fees.id, data); else await formationsApi.updateFee(fees.id, feeEdit.id, data);
                toast('Montant enregistré.');
                setFeeEdit(null);
                await refreshFees(fees.id);
              }} />
            ) : <div><Button onClick={() => setFeeEdit('new')}>Ajouter un montant</Button></div>}
          </div>
        )}
      </Modal>
    </>
  );
}
