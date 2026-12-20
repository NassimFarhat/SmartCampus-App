'use client';

import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { errorMessage } from '@/lib/api/http';
import { CampaignInput } from '@/lib/api/services';
import { CAMPAIGN_CHANNELS, CAMPAIGN_LANGS, CAMPAIGN_PHASES, School, Stage, STAGES } from '@/lib/api/types';
import { CHANNEL_LABEL, LANG_LABEL, PHASE_LABEL, STAGE_LABEL } from '@/lib/format';
import { channelHint, useChannelLive } from './channels';

/**
 * Une ligne d'une liste collée ou d'un fichier CSV : « Nom, numéro », « numéro ; nom » ou un numéro seul. Le numéro
 * est le morceau qui contient au moins 8 chiffres ; le reste est le nom. Lignes d'en-tête et lignes vides ignorées.
 */
export function parseRecipients(text: string): { rows: { name: string; phone: string }[]; invalid: string[] } {
  const rows: { name: string; phone: string }[] = [];
  const invalid: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^(nom|name|pr[ée]nom)\b/i.test(line)) continue;
    const parts = line.split(/[,;\t]/).map((x) => x.trim()).filter(Boolean);
    const phone = parts.find((x) => x.replace(/\D/g, '').length >= 8);
    if (!phone) { invalid.push(line); continue; }
    rows.push({ phone, name: parts.filter((x) => x !== phone).join(' ') || 'Candidat' });
  }
  return { rows, invalid };
}

/**
 * Nouvelle campagne. Destinataires : choisis dans les fiches, par filtre, ou une liste collée / un fichier CSV
 * (nom, numéro). Message : rédigé par l'assistant pour chacun, ou le même pour tous ({prenom} remplacé). STOP exclu.
 */
export function CampaignForm({ candidateIds, onSubmit, onCancel }: {
  candidateIds?: string[]; onSubmit: (data: CampaignInput) => Promise<void>; onCancel: () => void;
}) {
  const [d, setD] = useState<CampaignInput>({ name: '', channel: 'web', lang: 'fr', phase: 'preinscription' });
  const [school, setSchool] = useState<School | ''>('');
  const [stage, setStage] = useState<Stage | ''>('');
  const [mode, setMode] = useState<'fiches' | 'liste'>('fiches');
  const [list, setList] = useState('');
  const [writer, setWriter] = useState<'assistant' | 'commun'>('assistant');
  const [message, setMessage] = useState('Bonjour {prenom}, ');
  const parsed = useMemo(() => parseRecipients(list), [list]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const live = useChannelLive();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const text = writer === 'commun' ? message.trim() : undefined;
      if (mode === 'liste' && !candidateIds) {
        if (!parsed.rows.length) throw new Error('Aucun numéro reconnu dans la liste.');
        await onSubmit({ ...d, recipients: parsed.rows, message: text });
      } else {
        await onSubmit(candidateIds ? { ...d, candidateIds, message: text } : { ...d, school: school || undefined, stage: stage || undefined, message: text });
      }
    } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {error && <Notice className="sm:col-span-2">{error}</Notice>}
      <Field label="Nom de la campagne" className="sm:col-span-2">{(p) => <Input {...p} required minLength={3} maxLength={120} placeholder="Relance bac 2027, IIT" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />}</Field>
      <Field label="Canal" hint={channelHint(d.channel, live[d.channel])}>
        {(p) => <Select {...p} value={d.channel} onChange={(e) => setD({ ...d, channel: e.target.value as CampaignInput['channel'] })}>{CAMPAIGN_CHANNELS.map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}{c !== 'web' && live[c] === false ? ' (simulé)' : ''}</option>)}</Select>}
      </Field>
      <Field label="Langue du message">{(p) => <Select {...p} value={d.lang} onChange={(e) => setD({ ...d, lang: e.target.value as CampaignInput['lang'] })}>{CAMPAIGN_LANGS.map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}</Select>}</Field>
      <Field label="Période">{(p) => <Select {...p} value={d.phase} onChange={(e) => setD({ ...d, phase: e.target.value as CampaignInput['phase'] })}>{CAMPAIGN_PHASES.map((ph) => <option key={ph} value={ph}>{PHASE_LABEL[ph]}</option>)}</Select>}</Field>
      {candidateIds ? (
        <p className="self-end text-sm text-muted">{candidateIds.length} candidat(s) choisi(s) dans les fiches.</p>
      ) : (
        <>
          <Field label="Destinataires" className="sm:col-span-2">{(p) => (
            <Select {...p} value={mode} onChange={(e) => setMode(e.target.value as 'fiches' | 'liste')}>
              <option value="fiches">Fiches candidats (par école ou par étape)</option>
              <option value="liste">Une liste de numéros (collée ou fichier CSV)</option>
            </Select>
          )}</Field>
          {mode === 'fiches' ? (
            <>
              <Field label="Destinataires : école">{(p) => <Select {...p} value={school} onChange={(e) => setSchool(e.target.value as School | '')}><option value="">Toutes les fiches</option><option>IIT</option><option>ISB</option></Select>}</Field>
              <Field label="Destinataires : étape">{(p) => <Select {...p} value={stage} onChange={(e) => setStage(e.target.value as Stage | '')}><option value="">Toutes les étapes</option>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</Select>}</Field>
            </>
          ) : (
            <div className="grid gap-2 sm:col-span-2">
              <Field label="Liste : une personne par ligne, « Nom, numéro »"
                hint={`${parsed.rows.length} numéro(s) reconnu(s)${parsed.invalid.length ? `, ${parsed.invalid.length} ligne(s) sans numéro ignorée(s)` : ''}. Un numéro déjà connu retrouve sa fiche ; les autres en reçoivent une.`}>
                {(p) => <Textarea {...p} rows={6} value={list} onChange={(e) => setList(e.target.value)} placeholder={'Amira Ben Salah, +216 23 599 244\nYoussef Trabelsi, 55 123 456'} />}
              </Field>
              <label className="text-sm text-muted">
                Ou importer un fichier CSV ou texte (colonnes nom et numéro) :{' '}
                <input type="file" accept=".csv,.txt,text/csv,text/plain" className="text-sm"
                  onChange={async (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) setList(await f.text()); }} />
              </label>
            </div>
          )}
        </>
      )}
      <Field label="Message" className="sm:col-span-2">{(p) => (
        <Select {...p} value={writer} onChange={(e) => setWriter(e.target.value as 'assistant' | 'commun')}>
          <option value="assistant">Rédigé par l’assistant pour chaque personne (à relire avant l’envoi)</option>
          <option value="commun">Le même message pour tous</option>
        </Select>
      )}</Field>
      {writer === 'commun' && (
        <Field label="Texte du message" className="sm:col-span-2" hint="{prenom} est remplacé par le prénom de chaque destinataire. La campagne est prête à envoyer dès sa création.">
          {(p) => <Textarea {...p} rows={4} required minLength={5} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />}
        </Field>
      )}
      <p className="text-sm text-muted sm:col-span-2">Les candidats qui ont répondu STOP ne sont jamais ajoutés. Sur WhatsApp, une personne qui n’a pas écrit depuis 24 h reçoit d’abord le modèle approuvé par Meta, puis le message dès sa réponse (règle de WhatsApp).</p>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button onClick={onCancel}>Annuler</Button>
        <Button type="submit" variant="primary" busy={busy}>Créer la campagne</Button>
      </div>
    </form>
  );
}
