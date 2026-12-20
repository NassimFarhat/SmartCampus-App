'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/http';
import { aiAdminApi } from '@/lib/api/services';
import { formatDateTime } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

/** Réglages de l'assistant (ton, contact, phrases interdites, liens de préinscription), versionnés avec retour arrière. */
export default function SettingsPage() {
  const toast = useToast();
  const config = useResource(() => aiAdminApi.config(), []);
  const [tone, setTone] = useState('');
  const [contact, setContact] = useState('');
  const [forbidden, setForbidden] = useState('');
  const [iit, setIit] = useState('');
  const [isb, setIsb] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = config.data?.current;

  useEffect(() => {
    if (!current) return;
    setTone(current.tone ?? '');
    setContact(current.contact ?? '');
    setForbidden((current.forbidden_phrases ?? []).join('\n'));
    setIit(current.preinscription_urls?.IIT ?? '');
    setIsb(current.preinscription_urls?.ISB ?? '');
  }, [current]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await aiAdminApi.updateConfig({
        tone, contact, forbidden_phrases: forbidden.split('\n').map((s) => s.trim()).filter(Boolean),
        preinscription_urls: Object.fromEntries([['IIT', iit.trim()], ['ISB', isb.trim()]].filter(([, v]) => v)),
      });
      toast('Réglages enregistrés : nouvelle version active.');
      await config.reload();
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  async function rollback(version: number) {
    if (!window.confirm(`Revenir aux réglages de la version ${version} ? Une nouvelle version est créée.`)) return;
    try { await aiAdminApi.rollback(version); toast(`Réglages de la version ${version} rétablis.`); await config.reload(); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function clearCache() {
    try { const r = await aiAdminApi.clearCache(); toast(`${r.cleared} réponse(s) gardée(s) effacée(s).`); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  if (config.error) return <Notice action={<Button size="sm" onClick={config.reload}>Réessayer</Button>}>{config.error}</Notice>;
  if (!current) return <Spinner />;

  return (
    <>
      <PageHeader title="Réglages de l’assistant" description={`Version ${current.version} active. Chaque enregistrement crée une version ; on peut revenir à une ancienne.`}
        actions={<Button onClick={clearCache} title="Les réponses déjà rédigées aux premières questions sont oubliées">Vider les réponses gardées</Button>} />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <form onSubmit={save} className="flex flex-col gap-4">
          {error && <Notice>{error}</Notice>}
          <Field label="Ton des réponses" hint="Par exemple : chaleureux, tutoiement, phrases courtes.">{(p) => <Textarea {...p} rows={3} maxLength={600} value={tone} onChange={(e) => setTone(e.target.value)} />}</Field>
          <Field label="Contact donné quand l’assistant ne sait pas">{(p) => <Input {...p} maxLength={300} value={contact} onChange={(e) => setContact(e.target.value)} />}</Field>
          <Field label="Phrases interdites" hint="Une par ligne. Une réponse qui en contient une est réécrite.">{(p) => <Textarea {...p} rows={4} value={forbidden} onChange={(e) => setForbidden(e.target.value)} />}</Field>
          <Field label="Lien de préinscription de l’IIT" hint="Seuls les liens iit.tn et isb.tn sont acceptés.">{(p) => <Input {...p} type="url" value={iit} onChange={(e) => setIit(e.target.value)} />}</Field>
          <Field label="Lien de préinscription de l’ISB">{(p) => <Input {...p} type="url" value={isb} onChange={(e) => setIsb(e.target.value)} />}</Field>
          <div><Button type="submit" variant="primary" busy={busy}>Enregistrer une nouvelle version</Button></div>
        </form>
        <section>
          <h2 className="mb-3 text-base">Versions</h2>
          <Table caption="Versions des réglages">
            <thead><tr><Th>Version</Th><Th>Date</Th><Th /></tr></thead>
            <tbody>
              {[...(config.data?.history ?? [])].reverse().map((h) => (
                <tr key={h.version}>
                  <Td className="tabular-nums">{h.version}</Td>
                  <Td className="text-muted">{formatDateTime(h.at)}<span className="block text-xs">{h.by}</span></Td>
                  <Td className="text-right">{h.version === current.version ? <span className="text-xs text-muted">active</span> : <Button size="sm" variant="ghost" onClick={() => rollback(h.version)}>Rétablir</Button>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </section>
      </div>
    </>
  );
}
