'use client';

import { FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { errorMessage } from '@/lib/api/http';
import { FeeInput, FormationInput } from '@/lib/api/services';
import { Fee, Formation, LEVELS } from '@/lib/api/types';
import { LEVEL_LABEL } from '@/lib/format';

export function FormationForm({ initial, onSubmit, onCancel }: {
  initial?: Formation; onSubmit: (data: FormationInput) => Promise<void>; onCancel: () => void;
}) {
  const [data, setData] = useState<FormationInput>({
    school: initial?.school ?? 'IIT', name: initial?.name ?? '', level: initial?.level ?? 'licence',
    description: initial?.description ?? null, admission: initial?.admission ?? null, url: initial?.url ?? null, active: initial?.active ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof FormationInput>(k: K, v: FormationInput[K]) => setData({ ...data, [k]: v });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await onSubmit(data); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {error && <Notice className="sm:col-span-2">{error}</Notice>}
      <Field label="École">{(p) => <Select {...p} value={data.school} onChange={(e) => set('school', e.target.value as FormationInput['school'])}><option>IIT</option><option>ISB</option></Select>}</Field>
      <Field label="Niveau">{(p) => <Select {...p} value={data.level} onChange={(e) => set('level', e.target.value as FormationInput['level'])}>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</Select>}</Field>
      <Field label="Nom" className="sm:col-span-2">{(p) => <Input {...p} required minLength={3} maxLength={200} value={data.name} onChange={(e) => set('name', e.target.value)} />}</Field>
      <Field label="Page officielle" className="sm:col-span-2" hint="Adresse complète, https://…">{(p) => <Input {...p} type="url" value={data.url ?? ''} onChange={(e) => set('url', e.target.value || null)} />}</Field>
      <Field label="Conditions d’admission" className="sm:col-span-2" hint="Si elles sont remplies, l’assistant les préfère au texte du site.">
        {(p) => <Textarea {...p} rows={3} maxLength={3000} value={data.admission ?? ''} onChange={(e) => set('admission', e.target.value || null)} />}
      </Field>
      <Field label="Description" className="sm:col-span-2">{(p) => <Textarea {...p} rows={3} maxLength={5000} value={data.description ?? ''} onChange={(e) => set('description', e.target.value || null)} />}</Field>
      <div className="sm:col-span-2"><Checkbox label="Formation ouverte (proposée par l’assistant)" checked={data.active} onChange={(v) => set('active', v)} /></div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button onClick={onCancel}>Annuler</Button>
        <Button type="submit" variant="primary" busy={busy}>{initial ? 'Enregistrer' : 'Ajouter la formation'}</Button>
      </div>
    </form>
  );
}

export function FeeForm({ initial, onSubmit, onCancel }: {
  initial?: Fee; onSubmit: (data: FeeInput) => Promise<void>; onCancel: () => void;
}) {
  const [data, setData] = useState<FeeInput>({
    label: initial?.label ?? 'Frais national', amount: initial?.amount ?? 0, currency: initial?.currency ?? 'DT',
    period: initial?.period ?? null, academicYear: initial?.academicYear ?? null, sourceUrl: initial?.sourceUrl ?? null,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof FeeInput>(k: K, v: FeeInput[K]) => setData({ ...data, [k]: v });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await onSubmit(data); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-md border border-line bg-paper p-4 sm:grid-cols-3">
      {error && <Notice className="sm:col-span-3">{error}</Notice>}
      <Field label="Libellé" className="sm:col-span-3">{(p) => <Input {...p} required maxLength={120} value={data.label} onChange={(e) => set('label', e.target.value)} />}</Field>
      <Field label="Montant">{(p) => <Input {...p} type="number" min={0} step="0.001" required value={data.amount} onChange={(e) => set('amount', Number(e.target.value))} />}</Field>
      <Field label="Devise">{(p) => <Select {...p} value={data.currency} onChange={(e) => set('currency', e.target.value as FeeInput['currency'])}><option>DT</option><option>EUR</option></Select>}</Field>
      <Field label="Période">{(p) => <Input {...p} placeholder="par an, 9 mois…" maxLength={40} value={data.period ?? ''} onChange={(e) => set('period', e.target.value || null)} />}</Field>
      <Field label="Année universitaire">{(p) => <Input {...p} placeholder="2026-2027" maxLength={20} value={data.academicYear ?? ''} onChange={(e) => set('academicYear', e.target.value || null)} />}</Field>
      <Field label="Source" className="sm:col-span-2">{(p) => <Input {...p} type="url" placeholder="https://…" value={data.sourceUrl ?? ''} onChange={(e) => set('sourceUrl', e.target.value || null)} />}</Field>
      <div className="flex justify-end gap-2 sm:col-span-3">
        <Button size="sm" onClick={onCancel}>Annuler</Button>
        <Button size="sm" type="submit" variant="primary" busy={busy}>{initial ? 'Enregistrer le montant' : 'Ajouter le montant'}</Button>
      </div>
    </form>
  );
}
