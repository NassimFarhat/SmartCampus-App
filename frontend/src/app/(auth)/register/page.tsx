'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { errorMessage } from '@/lib/api/http';
import { useAuth } from '@/lib/auth/auth-context';

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const weak = form.password !== '' && !PASSWORD_RULE.test(form.password);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(form.email, form.password, form.fullName);
      router.replace('/chat');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <h2 className="text-2xl">Créer un compte candidat</h2>
      <p className="text-sm text-muted">Votre compte garde vos conversations et ce que vous avez déjà dit à l’assistant.</p>
      {error && <Notice>{error}</Notice>}
      <Field label="Prénom et nom">{(p) => <Input {...p} autoComplete="name" required value={form.fullName} onChange={set('fullName')} />}</Field>
      <Field label="Adresse e-mail">{(p) => <Input {...p} type="email" autoComplete="email" required value={form.email} onChange={set('email')} />}</Field>
      <Field label="Mot de passe" hint="8 caractères au moins, avec une lettre et un chiffre." error={weak ? 'Mot de passe trop faible.' : null}>
        {(p) => <Input {...p} type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} />}
      </Field>
      <Button type="submit" variant="primary" busy={busy} disabled={!form.fullName || !form.email || weak || !form.password}>Créer mon compte</Button>
      <p className="text-sm text-muted">Déjà inscrit ? <Link href="/login">Se connecter</Link></p>
    </form>
  );
}
