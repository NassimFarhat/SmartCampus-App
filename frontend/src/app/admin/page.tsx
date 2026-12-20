'use client';

import Link from 'next/link';
import { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Bars } from '@/components/ui/bars';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { aiAdminApi, healthApi, statsApi } from '@/lib/api/services';
import { AGENT_LABEL, formatMs, formatNumber, LANG_LABEL, STAGE_LABEL } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-line bg-surface p-5 ${className ?? ''}`}>
      <h2 className="mb-4 text-base">{title}</h2>
      {children}
    </section>
  );
}

function Figure({ value, label, href, tone }: { value: string; label: string; href?: string; tone?: 'warn' }) {
  const body = (
    <>
      <dd className={`text-2xl font-semibold tabular-nums ${tone === 'warn' ? 'text-warn' : ''}`}>{value}</dd>
      <dt className="text-sm text-muted">{label}</dt>
    </>
  );
  return <div className="flex flex-col-reverse px-4 py-3">{href ? <Link href={href} className="flex flex-col-reverse text-ink no-underline hover:text-sea">{body}</Link> : body}</div>;
}

export default function DashboardPage() {
  const stats = useResource(() => statsApi.overview(), []);
  const health = useResource(() => healthApi.get(), []);
  const metrics = useResource(() => aiAdminApi.metrics().catch(() => null), []);
  const s = stats.data;
  const h = health.data;
  const maxDay = Math.max(1, ...(s?.conversations.perDay.map((d) => d.messages) ?? [1]));

  return (
    <>
      <PageHeader title="Tableau de bord" description="Ce que les candidats demandent, ce que l’assistant répond, et l’état de la chaîne."
        actions={<Button onClick={() => { void stats.reload(); void health.reload(); void metrics.reload(); }}>Actualiser</Button>} />

      <section aria-label="État des services" className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-line bg-surface px-5 py-3 text-sm">
        {!h ? <Spinner label="Vérification des services" /> : (
          <>
            <Status ok={h.backend.ok} label="Backend" />
            <Status ok={h.database.ok} label="Base PostgreSQL" detail={h.database.detail} />
            <Status ok={h.ai.ok} label="Service IA" detail={h.ai.ok ? `${h.ai.model}, ${formatNumber(h.ai.passages)} passages indexés` : h.ai.detail} />
            {h.ai.ok && <Status ok={!!h.ai.stt} label="Voix" detail={h.ai.stt ? 'transcription active' : 'module vocal absent'} />}
            {h.whatsapp && <Status ok={h.whatsapp.configured} label="WhatsApp" detail={h.whatsapp.configured ? 'branché' : 'non configuré (envoi simulé)'} />}
            {h.ai.queue && <span className="text-muted">File d’attente : {h.ai.queue.waiting ?? 0} sur {h.ai.queue.max_waiting ?? '—'}</span>}
          </>
        )}
      </section>

      {stats.error && <Notice action={<Button size="sm" onClick={stats.reload}>Réessayer</Button>}>{stats.error}</Notice>}
      {!s ? (!stats.error && <Spinner />) : (
        <>
          <dl className="mb-6 grid grid-cols-2 divide-line rounded-lg border border-line bg-surface sm:grid-cols-4 lg:grid-cols-7 [&>div]:border-line [&>div:not(:last-child)]:border-r">
            <Figure value={formatNumber(s.conversations.conversations)} label="Conversations" href="/admin/conversations" />
            <Figure value={formatNumber(s.conversations.answers)} label="Réponses" />
            <Figure value={formatNumber(s.conversations.abstained)} label="Sans réponse sûre" href="/admin/lacunes" tone={s.conversations.abstained ? 'warn' : undefined} />
            <Figure value={formatNumber(s.conversations.handoffs)} label="À rappeler" href="/admin/conversations?status=handoff" tone={s.conversations.handoffs ? 'warn' : undefined} />
            <Figure value={formatMs(s.conversations.averageLatencyMs)} label="Temps de réponse moyen" />
            <Figure value={formatNumber(s.candidates.total)} label="Fiches candidats" href="/admin/candidats" />
            <Figure value={formatNumber(s.formations.active)} label="Formations actives" href="/admin/formations" />
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Messages des 7 derniers jours">
              <ol className="flex h-36 items-end gap-2" aria-label="Messages par jour">
                {s.conversations.perDay.map((d) => (
                  <li key={d.day} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-xs tabular-nums text-muted">{d.messages}</span>
                    <span className="w-full rounded-t-sm bg-olive" style={{ height: `${Math.max(2, (d.messages / maxDay) * 100)}px` }} aria-hidden />
                    <span className="text-xs text-muted">{new Date(d.day).toLocaleDateString('fr-FR', { weekday: 'short' })}</span>
                  </li>
                ))}
              </ol>
            </Panel>
            <Panel title="Agent qui a répondu"><Bars data={s.conversations.byAgent} labels={AGENT_LABEL} /></Panel>
            <Panel title="Langue des questions"><Bars data={s.conversations.byLanguage} labels={LANG_LABEL} tone="bg-olive" /></Panel>
            <Panel title="Candidats par étape">
              <Bars data={s.candidates.byStage} labels={STAGE_LABEL} tone="bg-olive" />
              <p className="mt-4 text-sm text-muted">{s.candidates.optOut} candidat(s) ont demandé à ne plus être relancés ; {s.candidates.handoff} attendent un appel.</p>
            </Panel>
            <Panel title="Service IA depuis son démarrage">
              {metrics.data ? (
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div><dt className="text-muted">Temps médian</dt><dd className="text-lg tabular-nums">{formatMs(metrics.data.latency_ms?.p50)}</dd></div>
                  <div><dt className="text-muted">95 % des réponses en moins de</dt><dd className="text-lg tabular-nums">{formatMs(metrics.data.latency_ms?.p95)}</dd></div>
                  <div><dt className="text-muted">Réponses gardées en cache</dt><dd className="text-lg tabular-nums">{formatNumber(metrics.data.cache_items)}</dd></div>
                  <div className="col-span-2 flex flex-wrap gap-1.5">
                    {Object.entries(metrics.data.counts ?? {}).map(([k, v]) => <Badge key={k}>{`${k} : ${v}`}</Badge>)}
                  </div>
                </dl>
              ) : <p className="text-sm text-muted">Mesures indisponibles (service IA arrêté ?).</p>}
            </Panel>
            <Panel title="Contenu et campagnes">
              <ul className="space-y-2 text-sm">
                <li><Link href="/admin/faq">{s.faq.published} question(s) fréquente(s) publiée(s)</Link> sur {s.faq.total}</li>
                <li><Link href="/admin/campagnes">{s.campaigns.sent} campagne(s) envoyée(s)</Link> sur {s.campaigns.total}</li>
                <li>{s.users.candidates} compte(s) candidat, {s.users.admins} compte(s) d’administration</li>
              </ul>
            </Panel>
          </div>
        </>
      )}
    </>
  );
}

function Status({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`size-2 rounded-full ${ok ? 'bg-ok' : 'bg-danger'}`} aria-hidden />
      <span className="font-medium">{label}</span>
      <span className="text-muted">{ok ? (detail ?? 'en marche') : (detail ?? 'indisponible')}</span>
    </span>
  );
}
