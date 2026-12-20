'use client';

import { FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { errorMessage } from '@/lib/api/http';
import { Candidate, CandidateInput, STAGES } from '@/lib/api/types';
import { STAGE_LABEL } from '@/lib/format';

export function CandidateForm({ initial, onSubmit, onCancel }: {
  initial?: Candidate; onSubmit: (data: CandidateInput) => Promise<void>; onCancel: () => void;
}) {
  const [d, setD] = useState<CandidateInput>({
    firstName: initial?.firstName ?? '', lastName: initial?.lastName ?? null, email: initial?.email ?? null, phone: initial?.phone ?? null,
    bacSection: initial?.bacSection ?? null, average: initial?.average ?? null, school: initial?.school ?? null, status: initial?.status ?? null,
    stage: initial?.stage ?? 'decouverte', optOut: initial?.optOut ?? false, handoff: initial?.handoff ?? false,
  });
  const [interests, setInterests] = useState(initial?.interests.join(', ') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof CandidateInput>(k: K, v: CandidateInput[K]) => setD({ ...d, [k]: v });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ ...d, interests: interests.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5) });
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {error && <Notice className="sm:col-span-2">{error}</Notice>}
      <Field label="Prénom">{(p) => <Input {...p} required maxLength={60} value={d.firstName ?? ''} onChange={(e) => set('firstName', e.target.value)} />}</Field>
      <Field label="Nom">{(p) => <Input {...p} maxLength={60} value={d.lastName ?? ''} onChange={(e) => set('lastName', e.target.value || null)} />}</Field>
      <Field label="E-mail">{(p) => <Input {...p} type="email" value={d.email ?? ''} onChange={(e) => set('email', e.target.value || null)} />}</Field>
      <Field label="Téléphone">{(p) => <Input {...p} type="tel" value={d.phone ?? ''} onChange={(e) => set('phone', e.target.value || null)} />}</Field>
      <Field label="Section du bac">{(p) => <Input {...p} maxLength={60} value={d.bacSection ?? ''} onChange={(e) => set('bacSection', e.target.value || null)} />}</Field>
      <Field label="Moyenne (sur 20)">{(p) => <Input {...p} type="number" min={0} max={20} step={0.01} value={d.average ?? ''} onChange={(e) => set('average', e.target.value === '' ? null : Number(e.target.value))} />}</Field>
      <Field label="École">{(p) => <Select {...p} value={d.school ?? ''} onChange={(e) => set('school', (e.target.value || null) as CandidateInput['school'])}><option value="">Non précisée</option><option>IIT</option><option>ISB</option></Select>}</Field>
      <Field label="Statut">{(p) => <Select {...p} value={d.status ?? ''} onChange={(e) => set('status', (e.target.value || null) as CandidateInput['status'])}><option value="">Non précisé</option><option value="national">Tunisien</option><option value="international">International</option></Select>}</Field>
      <Field label="Centres d’intérêt" hint="Séparés par des virgules.">{(p) => <Input {...p} value={interests} onChange={(e) => setInterests(e.target.value)} />}</Field>
      <Field label="Étape">{(p) => <Select {...p} value={d.stage} onChange={(e) => set('stage', e.target.value as CandidateInput['stage'])}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</Select>}</Field>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Checkbox label="À rappeler par l’équipe" checked={!!d.handoff} onChange={(v) => set('handoff', v)} />
        <Checkbox label="Ne plus relancer (a répondu STOP)" checked={!!d.optOut} onChange={(v) => set('optOut', v)} />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button onClick={onCancel}>Annuler</Button>
        <Button type="submit" variant="primary" busy={busy}>{initial ? 'Enregistrer' : 'Ajouter le candidat'}</Button>
      </div>
    </form>
  );
}

const CSV_FIELDS = ['firstName', 'lastName', 'email', 'phone', 'bacSection', 'average', 'school'] as const;
export const CSV_HEADER = CSV_FIELDS.join(';');

/** Liste de nouveaux bacheliers (CSV, séparateur ; ou ,) → fiches ; une ligne sans prénom est ignorée. */
export function parseCandidatesCsv(text: string): { rows: CandidateInput[]; skipped: number } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { rows: [], skipped: 0 };
  const sep = lines[0].includes(';') ? ';' : ',';
  const header = lines[0].split(sep).map((h) => h.trim());
  const index = Object.fromEntries(CSV_FIELDS.map((f) => [f, header.indexOf(f)]));
  if (index.firstName < 0) throw new Error(`Colonne « firstName » absente. En-tête attendu : ${CSV_HEADER}`);
  const rows: CandidateInput[] = [];
  let skipped = 0;
  for (const line of lines.slice(1)) {
    const cells = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
    const get = (f: (typeof CSV_FIELDS)[number]) => (index[f] >= 0 ? cells[index[f]] || null : null);
    const firstName = get('firstName');
    if (!firstName) { skipped++; continue; }
    const school = get('school')?.toUpperCase();
    const average = get('average');
    rows.push({
      firstName, lastName: get('lastName'), email: get('email'), phone: get('phone'), bacSection: get('bacSection'),
      average: average ? Number(average.replace(',', '.')) : null, school: school === 'IIT' || school === 'ISB' ? school : null,
    });
  }
  return { rows, skipped };
}
