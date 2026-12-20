'use client';

import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { EmptyState, Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Table, Td, Th } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/http';
import { aiAdminApi } from '@/lib/api/services';
import { AiSourceRow } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

type View = 'all' | 'hidden' | 'problem' | 'empty';

/** Pages collectées sur iit.tn et isb.tn : passages indexés, publication, et mise à jour de l'index. */
export default function SourcesPage() {
  const toast = useToast();
  const sources = useResource(() => aiAdminApi.sources(), []);
  const ingest = useResource(() => aiAdminApi.ingestStatus(), []);
  const [view, setView] = useState<View>('all');
  const [search, setSearch] = useState('');
  const running = !!ingest.data?.running;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => void ingest.reload(), 3000);
    return () => clearInterval(timer);
  }, [running, ingest.reload]);

  const rows = useMemo(() => (sources.data?.sources ?? []).filter((s) => {
    if (view === 'hidden' && s.published) return false;
    if (view === 'problem' && !s.problem) return false;
    if (view === 'empty' && s.chunks > 0) return false;
    const q = search.toLowerCase();
    return !q || s.url.toLowerCase().includes(q) || s.title.toLowerCase().includes(q);
  }), [sources.data, view, search]);

  async function publish(s: AiSourceRow) {
    try {
      await aiAdminApi.publish(s.url, !s.published);
      sources.setData((cur) => cur && { ...cur, sources: cur.sources.map((x) => (x.url === s.url ? { ...x, published: !s.published } : x)) });
      toast(s.published ? 'Page masquée : l’assistant ne la cite plus.' : 'Page republiée.');
    } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  async function start(crawl: boolean) {
    const text = crawl
      ? 'Recollecter les deux sites puis mettre à jour l’index ? Cela prend plusieurs minutes et sollicite le PC (carte graphique).'
      : 'Mettre à jour l’index avec les pages déjà collectées ? Seuls les passages modifiés sont réencodés.';
    if (!window.confirm(text)) return;
    try { await aiAdminApi.ingest(crawl); toast('Mise à jour lancée.'); await ingest.reload(); } catch (e) { toast(errorMessage(e), 'danger'); }
  }

  const total = sources.data?.sources.length ?? 0;
  const passages = sources.data?.sources.reduce((n, s) => n + s.chunks, 0) ?? 0;

  return (
    <>
      <PageHeader title="Pages du site"
        description={sources.data ? `${total} pages collectées le ${formatDateTime(sources.data.collected_at)}, ${passages} passages indexés.` : 'Pages collectées sur iit.tn et isb.tn.'}
        actions={<>
          <Button onClick={() => start(false)} disabled={running}>Mettre à jour l’index</Button>
          <Button onClick={() => start(true)} disabled={running}>Recollecter les sites</Button>
        </>} />

      {ingest.data && (ingest.data.running || ingest.data.finished_at) && (
        <section className="mb-6 rounded-lg border border-line bg-surface p-4 text-sm" aria-live="polite">
          <div className="mb-2 flex items-center gap-2">
            {running ? <Spinner label="Mise à jour en cours" /> : ingest.data.error ? <Badge tone="danger">Échec</Badge> : <Badge tone="ok">Terminée</Badge>}
            {!running && ingest.data.finished_at && <span className="text-muted">le {formatDateTime(ingest.data.finished_at * 1000)}</span>}
            {ingest.data.result && <span className="text-muted">{ingest.data.result.passages} passages dans la base</span>}
          </div>
          {ingest.data.error && <Notice className="mb-2">{ingest.data.error}</Notice>}
          {ingest.data.warnings?.map((w) => <Notice key={w} tone="warn" className="mb-2">{w}</Notice>)}
          {!!ingest.data.log?.length && <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-paper p-3 text-xs">{ingest.data.log.join('\n')}</pre>}
        </section>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <Input aria-label="Rechercher" className="max-w-xs" placeholder="Adresse ou titre" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select aria-label="Afficher" className="w-56" value={view} onChange={(e) => setView(e.target.value as View)}>
          <option value="all">Toutes les pages</option><option value="hidden">Pages masquées</option>
          <option value="problem">Problème de lecture</option><option value="empty">Sans passage indexé</option>
        </Select>
      </div>
      {sources.error && <Notice action={<Button size="sm" onClick={sources.reload}>Réessayer</Button>}>{sources.error}</Notice>}
      {sources.loading && !sources.data && <Spinner />}
      {sources.data && rows.length === 0 && <EmptyState title="Aucune page ne correspond." />}
      {rows.length > 0 && (
        <Table caption="Pages collectées">
          <thead><tr><Th>Page</Th><Th>Site</Th><Th>Passages</Th><Th>Collectée le</Th><Th>État</Th><Th className="text-right">Action</Th></tr></thead>
          <tbody>
            {rows.slice(0, 300).map((s) => (
              <tr key={s.url} className={s.published ? '' : 'text-muted'}>
                <Td className="max-w-md"><a href={s.url} target="_blank" rel="noreferrer" className="block truncate">{s.title || s.url}</a><span className="block truncate text-xs text-muted">{s.url}</span></Td>
                <Td>{s.site ?? '—'}{s.kind === 'pdf' && <span className="ml-1"><Badge>PDF</Badge></span>}</Td>
                <Td className="tabular-nums">{s.chunks}</Td>
                <Td className="whitespace-nowrap">{formatDateTime(s.fetched_at)}</Td>
                <Td className="space-x-1">{s.published ? <Badge tone="ok">Publiée</Badge> : <Badge>Masquée</Badge>}{s.problem && <Badge tone="warn">{s.problem}</Badge>}</Td>
                <Td className="text-right"><Button size="sm" variant="ghost" onClick={() => publish(s)}>{s.published ? 'Masquer' : 'Publier'}</Button></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {rows.length > 300 && <p className="mt-2 text-sm text-muted">300 premières pages affichées sur {rows.length} : affinez la recherche.</p>}
    </>
  );
}
