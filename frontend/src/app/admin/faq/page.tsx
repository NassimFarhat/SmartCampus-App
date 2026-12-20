'use client';

import { FormEvent, useState } from 'react';
import { Badge, SchoolBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { EmptyState, Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { RichText } from '@/features/chat/rich-text';
import { errorMessage } from '@/lib/api/http';
import { faqApi, FaqInput } from '@/lib/api/services';
import { FaqEntry } from '@/lib/api/types';
import { useResource } from '@/lib/hooks/use-resource';

/** Questions fréquentes : écrites ici, recopiées dans le service IA qui les retrouve comme une page officielle. */
export default function AdminFaqPage() {
  const toast = useToast();
  const list = useResource(() => faqApi.all(), []);
  const [editing, setEditing] = useState<FaqEntry | 'new' | null>(null);
  const [syncing, setSyncing] = useState(false);
  const unsynced = list.data?.filter((f) => !f.synced).length ?? 0;

  async function sync() {
    setSyncing(true);
    try {
      const r = await faqApi.sync();
      toast(r.failed ? `${r.synced} recopiée(s), ${r.failed} en échec (service IA arrêté ?).` : `${r.synced} question(s) recopiée(s).`, r.failed ? 'danger' : 'ok');
      await list.reload();
    } catch (e) { toast(errorMessage(e), 'danger'); } finally { setSyncing(false); }
  }

  async function remove(f: FaqEntry) {
    if (!window.confirm('Supprimer cette question ? L’assistant ne la citera plus.')) return;
    try { await faqApi.remove(f.id); toast('Question supprimée.'); await list.reload(); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  return (
    <>
      <PageHeader title="Questions fréquentes"
        description="Pour une information absente du site (foyer, transport, horaires…) : l’assistant la retrouve et la cite comme une page officielle."
        actions={<>
          {unsynced > 0 && <Button onClick={sync} busy={syncing}>Synchroniser ({unsynced})</Button>}
          <Button variant="primary" onClick={() => setEditing('new')}>Ajouter une question</Button>
        </>} />
      {unsynced > 0 && <Notice tone="warn" className="mb-4">{unsynced} question(s) pas encore recopiée(s) dans le service IA : l’assistant ne les connaît pas encore.</Notice>}
      {list.error && <Notice action={<Button size="sm" onClick={list.reload}>Réessayer</Button>}>{list.error}</Notice>}
      {list.loading && !list.data && <Spinner />}
      {list.data?.length === 0 && <EmptyState title="Aucune question fréquente." action={<Button onClick={() => setEditing('new')}>Ajouter la première</Button>}>Regardez les questions sans réponse pour savoir quoi écrire.</EmptyState>}
      <ul className="flex flex-col gap-3">
        {list.data?.map((f) => (
          <li key={f.id} className="rounded-lg border border-line bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="font-medium" dir="auto">{f.question}</p>
              <span className="flex items-center gap-1.5">
                <SchoolBadge school={f.school} empty="Les deux écoles" />
                {f.published ? <Badge tone="ok">Publiée</Badge> : <Badge>Masquée</Badge>}
                {!f.synced && <Badge tone="warn">Non recopiée</Badge>}
              </span>
            </div>
            <RichText text={f.answer} className="mt-2 text-sm text-ink/90" />
            <div className="-ml-3 mt-2 flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => setEditing(f)}>Modifier</Button>
              <Button size="sm" variant="ghost" className="text-danger" onClick={() => remove(f)}>Supprimer</Button>
            </div>
          </li>
        ))}
      </ul>
      <Modal open={editing !== null} wide title={editing === 'new' ? 'Nouvelle question' : 'Modifier la question'} onClose={() => setEditing(null)}>
        {editing !== null && (
          <FaqForm initial={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onSubmit={async (data) => {
            const saved = editing === 'new' ? await faqApi.create(data) : await faqApi.update(editing.id, data);
            toast(saved.synced ? 'Question enregistrée et transmise à l’assistant.' : 'Question enregistrée, mais pas encore transmise (service IA arrêté).', saved.synced ? 'ok' : 'danger');
            setEditing(null);
            await list.reload();
          }} />
        )}
      </Modal>
    </>
  );
}

function FaqForm({ initial, onSubmit, onCancel }: { initial?: FaqEntry; onSubmit: (d: FaqInput) => Promise<void>; onCancel: () => void }) {
  const [d, setD] = useState<FaqInput>({ question: initial?.question ?? '', answer: initial?.answer ?? '', school: initial?.school ?? null, published: initial?.published ?? true });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await onSubmit(d); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error && <Notice>{error}</Notice>}
      <Field label="Question">{(p) => <Input {...p} required minLength={5} maxLength={500} value={d.question} onChange={(e) => setD({ ...d, question: e.target.value })} dir="auto" />}</Field>
      <Field label="Réponse" hint="Écrivez uniquement ce qui est sûr ; l’assistant citera cette réponse telle quelle.">
        {(p) => <Textarea {...p} required minLength={5} maxLength={3000} rows={6} value={d.answer} onChange={(e) => setD({ ...d, answer: e.target.value })} dir="auto" />}
      </Field>
      <Field label="École">{(p) => <Select {...p} value={d.school ?? ''} onChange={(e) => setD({ ...d, school: (e.target.value || null) as FaqInput['school'] })}><option value="">Les deux écoles</option><option>IIT</option><option>ISB</option></Select>}</Field>
      <Checkbox label="Publiée (visible des candidats et connue de l’assistant)" checked={d.published} onChange={(v) => setD({ ...d, published: v })} />
      <div className="flex justify-end gap-2"><Button onClick={onCancel}>Annuler</Button><Button type="submit" variant="primary" busy={busy}>Enregistrer</Button></div>
    </form>
  );
}
