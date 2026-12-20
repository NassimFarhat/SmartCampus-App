'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/http';
import { whatsappApi } from '@/lib/api/services';
import { formatDateTime } from '@/lib/format';
import { useResource } from '@/lib/hooks/use-resource';

const EVENT_TONE = { reçu: 'sea', envoyé: 'ok', état: 'neutral', erreur: 'danger' } as const;

/** Branchement de WhatsApp (API Cloud de Meta) : état, adresse du webhook, message d'essai, derniers événements. */
export default function WhatsAppPage() {
  const toast = useToast();
  const status = useResource(() => whatsappApi.status(), []);
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const s = status.data;

  useEffect(() => {
    const timer = setInterval(() => void status.reload(), 5000);
    return () => clearInterval(timer);
  }, [status.reload]);

  async function sendTest(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await whatsappApi.test(to);
      toast('Message d’essai envoyé : regardez WhatsApp sur ce téléphone.');
      await status.reload();
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast('Copié.'); } catch { toast('Copie impossible : sélectionnez le texte.', 'danger'); }
  };

  if (status.error) return <Notice action={<Button size="sm" onClick={status.reload}>Réessayer</Button>}>{status.error}</Notice>;
  if (!s) return <Spinner />;

  return (
    <>
      <PageHeader title="WhatsApp"
        description="Les candidats écrivent à l’assistant sur WhatsApp et reçoivent les relances des campagnes. Chaque message suit le même chemin que le chat du site." />

      <section className="mb-6 grid gap-4 rounded-lg border border-line bg-surface p-5 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-base">Configuration</h2>
          <dl className="grid grid-cols-[11rem_1fr] gap-y-2 text-sm">
            <dt className="text-muted">Envoi</dt>
            <dd>{s.configured ? <Badge tone="ok">branché</Badge> : <Badge tone="warn">non configuré : envoi simulé</Badge>}</dd>
            <dt className="text-muted">Identifiant du numéro</dt><dd className="break-all">{s.phoneNumberId ?? '—'}</dd>
            <dt className="text-muted">Signature de Meta</dt>
            <dd>{s.signatureChecked ? <Badge tone="ok">vérifiée</Badge> : <Badge tone="danger">secret manquant : messages reçus refusés</Badge>}</dd>
            <dt className="text-muted">Modèle du premier contact</dt><dd>{s.template}</dd>
          </dl>
          {!s.configured && (
            <p className="mt-3 text-sm text-muted">
              Renseignez WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID et WHATSAPP_APP_SECRET dans <code>backend\.env</code>, puis relancez le backend.
            </p>
          )}
        </div>
        <div>
          <h2 className="mb-3 text-base">À recopier dans l’application Meta (WhatsApp, Configuration)</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted">Callback URL</dt>
              <dd className="mt-1 flex items-center gap-2">
                {s.webhookUrl ? <><code className="break-all rounded-sm bg-paper px-2 py-1">{s.webhookUrl}</code><Button size="sm" onClick={() => copy(s.webhookUrl!)}>Copier</Button></>
                  : <span className="text-warn">Tunnel arrêté : lancez lancer.bat (l’adresse change à chaque lancement).</span>}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Verify token</dt>
              <dd className="mt-1 flex items-center gap-2">
                {s.verifyToken ? <><code className="break-all rounded-sm bg-paper px-2 py-1">{s.verifyToken}</code><Button size="sm" onClick={() => copy(s.verifyToken!)}>Copier</Button></>
                  : <span className="text-warn">WHATSAPP_VERIFY_TOKEN vide dans backend\.env.</span>}
              </dd>
            </div>
            <div><dt className="text-muted">Champ du webhook à cocher</dt><dd className="mt-1"><code className="rounded-sm bg-paper px-2 py-1">messages</code></dd></div>
          </dl>
        </div>
      </section>

      <form onSubmit={sendTest} className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-5">
        <Field label="Envoyer le message d’essai à" hint="Le numéro doit figurer dans la liste des destinataires du numéro de test Meta." className="w-72">
          {(p) => <Input {...p} type="tel" placeholder="+216 …" value={to} onChange={(e) => setTo(e.target.value)} />}
        </Field>
        <Button type="submit" variant="primary" busy={busy} disabled={!s.configured || to.trim().length < 6}>Envoyer l’essai</Button>
        {error && <Notice className="w-full">{error}</Notice>}
        <p className="w-full text-sm text-muted">Répondez ensuite à ce message sur WhatsApp : l’assistant vous répond, et la conversation apparaît dans « Conversations ».</p>
      </form>

      <section>
        <h2 className="mb-3 text-base">Derniers événements</h2>
        {s.events.length === 0 ? <p className="text-sm text-muted">Rien depuis le démarrage du backend.</p> : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface text-sm">
            {s.events.map((ev, i) => (
              <li key={`${ev.at}-${i}`} className="flex items-start gap-3 px-4 py-2">
                <span className="w-36 shrink-0 text-muted">{formatDateTime(ev.at)}</span>
                <Badge tone={EVENT_TONE[ev.kind]}>{ev.kind}</Badge>
                <span className="break-words" dir="auto">{ev.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
