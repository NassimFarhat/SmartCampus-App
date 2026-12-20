'use client';

import { FormEvent, useRef, useState } from 'react';
import { SchoolBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/http';
import { aiAdminApi } from '@/lib/api/services';
import { AiDocument, School } from '@/lib/api/types';
import { AGENT_LABEL, formatDateTime } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

const AGENTS = ['conseiller', 'frais', 'formations', 'plan_etudes', 'admission', 'vie_etudiante', 'general'];

/** Documents ajoutés par l'équipe (règlement, guide) : découpés et rangés dans la base vectorielle comme une page du site. */
export default function DocumentsPage() {
  const toast = useToast();
  const list = useResource(() => aiAdminApi.documents(), []);
  const [file, setFile] = useState<File | null>(null);
  const [school, setSchool] = useState<School>('IIT');
  const [title, setTitle] = useState('');
  const [agent, setAgent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function upload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const doc = await aiAdminApi.addDocument(file, school, title.trim(), agent);
      toast(`« ${doc.title} » ajouté : ${doc.passages ?? 0} passage(s) indexé(s).`);
      setFile(null); setTitle(''); setAgent('');
      if (input.current) input.current.value = '';
      await list.reload();
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  async function remove(d: AiDocument) {
    if (!window.confirm(`Retirer « ${d.title} » ? Ses passages sont supprimés de la base de l’assistant.`)) return;
    try { await aiAdminApi.removeDocument(d.id); toast('Document retiré.'); await list.reload(); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  return (
    <>
      <PageHeader title="Documents ajoutés" description="PDF, Word, texte ou HTML (20 Mo au plus). Le texte est découpé en passages, encodé et retrouvé comme une page du site." />
      <form onSubmit={upload} className="mb-8 grid gap-4 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2">
        {error && <Notice className="sm:col-span-2">{error}</Notice>}
        <Field label="Fichier" className="sm:col-span-2">{(p) => <Input {...p} ref={input} type="file" accept=".pdf,.docx,.txt,.md,.html,.htm" className="py-1.5" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}</Field>
        <Field label="Titre" hint="Sinon, le nom du fichier.">{(p) => <Input {...p} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="École">{(p) => <Select {...p} value={school} onChange={(e) => setSchool(e.target.value as School)}><option>IIT</option><option>ISB</option></Select>}</Field>
        <Field label="Lu par" hint="Un seul agent, ou tous.">{(p) => <Select {...p} value={agent} onChange={(e) => setAgent(e.target.value)}><option value="">Tous les agents</option>{AGENTS.map((a) => <option key={a} value={a}>{AGENT_LABEL[a]}</option>)}</Select>}</Field>
        <div className="flex items-end"><Button type="submit" variant="primary" busy={busy} disabled={!file}>Ajouter le document</Button></div>
      </form>
      {list.error && <Notice action={<Button size="sm" onClick={list.reload}>Réessayer</Button>}>{list.error}</Notice>}
      {list.loading && !list.data && <Spinner />}
      {list.data?.length === 0 && <EmptyState title="Aucun document ajouté.">L’assistant lit seulement les pages du site et les questions fréquentes.</EmptyState>}
      {!!list.data?.length && (
        <Table caption="Documents">
          <thead><tr><Th>Document</Th><Th>École</Th><Th>Lu par</Th><Th>Ajouté le</Th><Th className="text-right">Actions</Th></tr></thead>
          <tbody>
            {list.data.map((d) => (
              <tr key={d.id}>
                <Td><span className="font-medium">{d.title}</span><span className="block text-xs text-muted">{d.filename}</span></Td>
                <Td><SchoolBadge school={d.school} /></Td>
                <Td>{d.agent ? AGENT_LABEL[d.agent] ?? d.agent : 'Tous'}</Td>
                <Td className="whitespace-nowrap text-muted">{formatDateTime(d.at)}</Td>
                <Td className="text-right"><Button size="sm" variant="ghost" className="text-danger" onClick={() => remove(d)}>Retirer</Button></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
