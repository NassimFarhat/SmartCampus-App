'use client';

import { FormEvent, useEffect, useState } from 'react';
import { AppHeader } from '@/components/layout/app-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api/http';
import { candidatesApi } from '@/lib/api/services';
import { Candidate } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { useResource } from '@/lib/hooks/use-resource';
import { formatDateTime, STAGE_LABEL } from '@/lib/format';

const BAC_SECTIONS = ['Mathématiques', 'Sciences expérimentales', 'Sciences techniques', "Sciences de l'informatique", 'Économie et gestion', 'Lettres', 'Sport'];

/** Le profil que l'assistant connaît : il ne redemande jamais ce qui est rempli ici. */
export default function ProfilePage() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <h1 className="text-2xl">Mon profil</h1>
        {user?.role === 'admin'
          ? <p className="mt-2 text-muted">Compte d’administration ({user.email}). Les fiches des candidats se gèrent dans l’administration.</p>
          : <CandidateProfile />}
      </main>
    </div>
  );
}

function CandidateProfile() {
  const toast = useToast();
  const me = useResource(() => candidatesApi.me(), []);
  const [form, setForm] = useState<Candidate | null>(null);
  const [interests, setInterests] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (me.data) { setForm(me.data); setInterests(me.data.interests.join(', ')); }
  }, [me.data]);

  if (me.error) return <Notice className="mt-4" action={<Button size="sm" onClick={me.reload}>Réessayer</Button>}>{me.error}</Notice>;
  if (!form) return <div className="mt-6"><Spinner /></div>;

  const set = <K extends keyof Candidate>(key: K, value: Candidate[K]) => setForm({ ...form, [key]: value });

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await candidatesApi.updateMe({
        firstName: form.firstName, lastName: form.lastName, phone: form.phone, bacSection: form.bacSection,
        average: form.average, school: form.school, status: form.status,
        interests: interests.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5),
      });
      me.setData(saved);
      toast('Profil enregistré.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="mt-2 text-muted">L’assistant lit ce profil pour adapter ses réponses à votre bac et à vos envies. Il le complète aussi quand vous lui en parlez.</p>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <Badge tone="olive">Étape : {STAGE_LABEL[form.stage]}</Badge>
        {form.handoff && <Badge tone="warn">Un conseiller doit vous rappeler</Badge>}
        {form.optOut && <Badge>Relances désactivées</Badge>}
        <span className="text-xs text-muted">Mis à jour le {formatDateTime(form.updatedAt)}</span>
      </div>
      <form onSubmit={save} className="mt-6 grid gap-4 sm:grid-cols-2">
        {error && <Notice className="sm:col-span-2">{error}</Notice>}
        <Field label="Prénom">{(p) => <Input {...p} value={form.firstName} required maxLength={60} onChange={(e) => set('firstName', e.target.value)} />}</Field>
        <Field label="Nom">{(p) => <Input {...p} value={form.lastName ?? ''} maxLength={60} onChange={(e) => set('lastName', e.target.value || null)} />}</Field>
        <Field label="Téléphone">{(p) => <Input {...p} type="tel" value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value || null)} placeholder="+216 …" />}</Field>
        <Field label="Section du bac">{(p) => (
          <Select {...p} value={form.bacSection ?? ''} onChange={(e) => set('bacSection', e.target.value || null)}>
            <option value="">Non précisée</option>
            {[...new Set([...BAC_SECTIONS, ...(form.bacSection ? [form.bacSection] : [])])].map((s) => <option key={s}>{s}</option>)}
          </Select>
        )}</Field>
        <Field label="Moyenne du bac (sur 20)">{(p) => (
          <Input {...p} type="number" min={0} max={20} step={0.01} value={form.average ?? ''}
            onChange={(e) => set('average', e.target.value === '' ? null : Number(e.target.value))} />
        )}</Field>
        <Field label="École qui vous intéresse">{(p) => (
          <Select {...p} value={form.school ?? ''} onChange={(e) => set('school', (e.target.value || null) as Candidate['school'])}>
            <option value="">Les deux</option><option value="IIT">IIT (ingénierie, informatique)</option><option value="ISB">ISB (gestion, commerce)</option>
          </Select>
        )}</Field>
        <Field label="Statut">{(p) => (
          <Select {...p} value={form.status ?? ''} onChange={(e) => set('status', (e.target.value || null) as Candidate['status'])}>
            <option value="">Non précisé</option><option value="national">Tunisien</option><option value="international">International</option>
          </Select>
        )}</Field>
        <Field label="Centres d’intérêt" hint="Séparés par des virgules, 5 au plus.">{(p) => <Input {...p} value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="informatique, réseaux" />}</Field>
        <div className="sm:col-span-2"><Button type="submit" variant="primary" busy={busy}>Enregistrer le profil</Button></div>
      </form>
    </>
  );
}
