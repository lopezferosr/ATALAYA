'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, Field, Input, Notice } from '@/components/ui';

export function LoginForm({ setup, needsToken }: { setup: boolean; needsToken: boolean }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const res = await fetch(setup ? '/api/auth/setup' : '/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(needsToken ? { 'x-setup-token': String(f.get('token') ?? '') } : {}) },
      body: JSON.stringify({ name: f.get('name') ?? undefined, email: f.get('email'), password: f.get('password') }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.issues?.join('; ') || data.error || 'No se pudo iniciar sesión');
    router.replace('/');
    router.refresh();
  }

  return (
    <Card className="p-6">
      <form onSubmit={submit} className="space-y-4">
        {setup && <Field label="Tu nombre"><Input name="name" required autoComplete="name" /></Field>}
        <Field label="Email"><Input name="email" type="email" required autoComplete="email" /></Field>
        <Field label="Contraseña" hint={setup ? 'Mínimo 10 caracteres.' : undefined}>
          <Input name="password" type="password" required minLength={setup ? 10 : 1} autoComplete={setup ? 'new-password' : 'current-password'} />
        </Field>
        {needsToken && <Field label="Código de instalación" hint="El valor de SETUP_TOKEN de tu servidor."><Input name="token" required /></Field>}
        {error && <Notice tone="bad">{error}</Notice>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Un momento…' : setup ? 'Crear cuenta y entrar' : 'Entrar'}</Button>
      </form>
    </Card>
  );
}
