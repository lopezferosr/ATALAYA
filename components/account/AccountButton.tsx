'use client';
import { useEffect, useState } from 'react';
import { CloudOff, CloudCheck, CloudUpload, RefreshCw, LogOut, UserRound, KeyRound, Mail, AlertTriangle } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Link from 'next/link';
import { googleLoginEnabled } from '@/lib/supabase';
import {
  accountStore, startCloudSync, signIn, signUp, signInWithGoogle, sendPasswordReset, updatePassword, signOut,
  syncNow, resolveConflict, type AccountState,
} from '@/services/cloudSync';

const input =
  'h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-[13px] text-[var(--text)] outline-none focus:border-[var(--accent)]';
const primary =
  'inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-3 text-[13px] font-medium text-white disabled:opacity-60';
const secondary =
  'inline-flex h-9 w-full items-center justify-center gap-2 rounded-md border border-[var(--border)] px-3 text-[13px] hover:bg-[var(--hover)] disabled:opacity-60';
const link = 'text-[12px] text-[var(--accent)] hover:underline';

const STATUS: Record<AccountState['status'], { label: string; dot: string }> = {
  off: { label: 'Sin sincronizar', dot: 'bg-[var(--muted)]' },
  synced: { label: 'Todo guardado en la nube', dot: 'bg-emerald-500' },
  pending: { label: 'Cambios por subir…', dot: 'bg-amber-400' },
  syncing: { label: 'Sincronizando…', dot: 'bg-sky-400' },
  offline: { label: 'Sin conexión: se subirá al volver', dot: 'bg-amber-400' },
  error: { label: 'Error al sincronizar', dot: 'bg-red-500' },
};

function ago(t: number | null) {
  if (!t) return '';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 10) return 'ahora mismo';
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  return new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

/** Botón de cuenta de la barra superior + ventanas de acceso, conflicto y nueva contraseña */
export default function AccountButton({ className }: { className: string }) {
  const acc = accountStore.use();
  const [open, setOpen] = useState(false);
  useEffect(() => startCloudSync(), []);

  const initial = acc.user?.email?.[0]?.toUpperCase();
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} title={acc.user ? `Cuenta · ${acc.user.email}` : 'Iniciar sesión'}>
        {initial ? (
          <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-semibold text-white">
            {initial}
            <span className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-[var(--panel)] ${STATUS[acc.status].dot}`} />
          </span>
        ) : (
          <UserRound className="h-4 w-4" />
        )}
      </button>
      {open && <AccountModal acc={acc} onClose={() => setOpen(false)} />}
      {acc.conflict && <ConflictModal acc={acc} />}
      {acc.recovery && <RecoveryModal />}
    </>
  );
}

function AccountModal({ acc, onClose }: { acc: AccountState; onClose: () => void }) {
  if (!acc.configured) {
    return (
      <Modal title="Cuenta" onClose={onClose} width="max-w-sm">
        <div className="space-y-2 p-4 text-[13px] leading-relaxed text-[var(--muted)]">
          <p className="text-[var(--text)]">El inicio de sesión aún no está activado en esta instalación.</p>
          <p>
            Hace falta un proyecto de Supabase y dos variables en Vercel (<code>NEXT_PUBLIC_SUPABASE_URL</code> y{' '}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>). Los pasos están en <code>docs/cuenta-y-nube.md</code>.
          </p>
          <p>Mientras tanto todo se sigue guardando en este navegador.</p>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={acc.user ? 'Tu cuenta' : 'Inicia sesión'} onClose={onClose} width="max-w-sm">
      {acc.user ? <SignedIn acc={acc} onClose={onClose} /> : <SignInForm onDone={onClose} />}
    </Modal>
  );
}

function SignedIn({ acc, onClose }: { acc: AccountState; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, []);
  const st = STATUS[acc.status];
  const Icon = acc.status === 'synced' ? CloudCheck : acc.status === 'offline' || acc.status === 'error' ? CloudOff : CloudUpload;
  return (
    <div className="space-y-4 p-4 text-[13px]">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-semibold text-white">
          {acc.user!.email[0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <div className="truncate font-medium">{acc.user!.email}</div>
          <div className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]">
            <Icon className="h-3.5 w-3.5" /> {st.label}
            {acc.status === 'synced' && acc.lastSync ? ` · ${ago(acc.lastSync)}` : ''}
          </div>
        </div>
      </div>
      {acc.error && (
        <div className="flex gap-2 rounded-md bg-[var(--down)]/10 p-2 text-[12px] text-[var(--down)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {acc.error}
        </div>
      )}
      <p className="text-[12px] leading-relaxed text-[var(--muted)]">
        Tus dibujos, indicadores, scripts, alertas, plantillas, diario y ajustes se guardan en tu cuenta y aparecen en
        cualquier dispositivo donde entres. La API key de Twelve Data y las capturas del diario se quedan sólo en este dispositivo.
      </p>
      <div className="flex gap-2">
        <button
          className={secondary}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await syncNow();
            setBusy(false);
          }}
        >
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> Sincronizar
        </button>
        <button
          className={secondary}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await signOut();
            setBusy(false);
            onClose();
          }}
        >
          <LogOut className="h-4 w-4" /> Cerrar sesión
        </button>
      </div>
    </div>
  );
}

type Mode = 'signin' | 'signup' | 'reset';

function SignInForm({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.includes('@')) return setError('Escribe tu email.');
    if (mode !== 'reset' && password.length < (mode === 'signup' ? 8 : 1)) {
      return setError(mode === 'signup' ? 'La contraseña necesita al menos 8 caracteres.' : 'Escribe tu contraseña.');
    }
    setBusy(true);
    if (mode === 'signin') {
      const err = await signIn(email, password);
      setBusy(false);
      if (err) return setError(err);
      onDone();
    } else if (mode === 'signup') {
      const res = await signUp(email, password);
      setBusy(false);
      if (res === 'confirm') return setInfo(`Te hemos enviado un email a ${email}. Abre el enlace para activar la cuenta y vuelve aquí.`);
      if (res) return setError(res);
      onDone();
    } else {
      const err = await sendPasswordReset(email);
      setBusy(false);
      if (err) return setError(err);
      setInfo('Si existe una cuenta con ese email, te llegará un enlace para poner una contraseña nueva.');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 p-4 text-[13px]">
      <p className="text-[12px] leading-relaxed text-[var(--muted)]">
        {mode === 'reset'
          ? 'Te enviaremos un enlace para crear una contraseña nueva.'
          : 'Guarda tus gráficos, dibujos, scripts y alertas en la nube y úsalos en el móvil y en el ordenador.'}
      </p>
      <label className="block space-y-1">
        <span className="text-[12px] text-[var(--muted)]">Email</span>
        <input className={input} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
      </label>
      {mode !== 'reset' && (
        <label className="block space-y-1">
          <span className="text-[12px] text-[var(--muted)]">Contraseña</span>
          <input
            className={input}
            type="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      )}
      {error && <div className="rounded-md bg-[var(--down)]/10 p-2 text-[12px] text-[var(--down)]">{error}</div>}
      {info && (
        <div className="flex gap-2 rounded-md bg-[var(--up)]/10 p-2 text-[12px] text-[var(--up)]">
          <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {info}
        </div>
      )}
      <button type="submit" className={primary} disabled={busy}>
        {busy && <RefreshCw className="h-4 w-4 animate-spin" />}
        {mode === 'signin' ? 'Entrar' : mode === 'signup' ? 'Crear cuenta' : 'Enviar enlace'}
      </button>
      {mode === 'signup' && (
        <p className="text-[11px] leading-relaxed text-[var(--muted)]">
          Al crear la cuenta aceptas los{' '}
          <Link href="/legal/terminos" target="_blank" className="text-[var(--accent)] hover:underline">términos de uso</Link> y la{' '}
          <Link href="/legal/privacidad" target="_blank" className="text-[var(--accent)] hover:underline">política de privacidad</Link>. Atalaya no
          ofrece asesoramiento financiero (<Link href="/legal/riesgo" target="_blank" className="text-[var(--accent)] hover:underline">aviso de riesgo</Link>).
        </p>
      )}
      {googleLoginEnabled && mode !== 'reset' && (
        <button type="button" className={secondary} disabled={busy} onClick={async () => setError(await signInWithGoogle())}>
          Continuar con Google
        </button>
      )}
      <div className="flex justify-between pt-1">
        {mode === 'signin' ? (
          <>
            <button type="button" className={link} onClick={() => setMode('signup')}>Crear cuenta</button>
            <button type="button" className={link} onClick={() => setMode('reset')}>¿Olvidaste la contraseña?</button>
          </>
        ) : (
          <button type="button" className={link} onClick={() => setMode('signin')}>Ya tengo cuenta: entrar</button>
        )}
      </div>
    </form>
  );
}

function ConflictModal({ acc }: { acc: AccountState }) {
  const [busy, setBusy] = useState(false);
  const pick = async (c: 'cloud' | 'device') => {
    setBusy(true);
    await resolveConflict(c);
    setBusy(false);
  };
  const when = acc.conflict ? new Date(acc.conflict.cloudUpdated).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  return (
    <Modal title="¿Qué datos conservamos?" onClose={() => undefined} width="max-w-md" dismissible={false}>
      <div className="space-y-3 p-4 text-[13px] leading-relaxed">
        <p>
          Tu cuenta ya tiene datos guardados (último cambio: {when}) y este dispositivo también tiene los suyos. Elige con
          cuáles quedarte:
        </p>
        <button className={primary} disabled={busy} onClick={() => pick('cloud')}>
          Usar los de la nube
        </button>
        <p className="-mt-1 text-[12px] text-[var(--muted)]">
          Donde haya datos en los dos sitios manda la nube. Lo que sólo tenga este dispositivo se conserva y se sube.
        </p>
        <button className={secondary} disabled={busy} onClick={() => pick('device')}>
          Subir los de este dispositivo
        </button>
        <p className="-mt-1 text-[12px] text-[var(--muted)]">
          Lo de este dispositivo sustituye a lo de la nube (lo que sólo exista en la nube se conserva).
        </p>
      </div>
    </Modal>
  );
}

function RecoveryModal() {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const close = () => accountStore.set((s) => ({ ...s, recovery: false }));
  return (
    <Modal title="Nueva contraseña" onClose={close} width="max-w-sm">
      <form
        className="space-y-3 p-4 text-[13px]"
        onSubmit={async (e) => {
          e.preventDefault();
          if (password.length < 8) return setError('Al menos 8 caracteres.');
          setBusy(true);
          const err = await updatePassword(password);
          setBusy(false);
          if (err) return setError(err);
          setDone(true);
          setTimeout(close, 1200);
        }}
      >
        <label className="block space-y-1">
          <span className="text-[12px] text-[var(--muted)]">Contraseña nueva</span>
          <input className={input} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        </label>
        {error && <div className="rounded-md bg-[var(--down)]/10 p-2 text-[12px] text-[var(--down)]">{error}</div>}
        <button type="submit" className={primary} disabled={busy || done}>
          <KeyRound className="h-4 w-4" /> {done ? 'Contraseña cambiada' : 'Guardar contraseña'}
        </button>
      </form>
    </Modal>
  );
}
