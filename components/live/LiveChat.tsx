'use client';
import { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Ban, Crown, Loader2, LogIn, SendHorizontal, Trash2 } from 'lucide-react';
import { useLiveChat } from '@/hooks/live';
import { signIn, signUp } from '@/services/cloudSync';
import { ReactionBar } from './Reactions';

const input =
  'h-9 w-full min-w-0 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 text-[13px] text-[var(--text)] outline-none focus:border-[var(--accent)] compact:h-10 compact:text-[15px]';
const primary = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-[13px] font-medium text-white disabled:opacity-50';

const time = (iso: string) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

/** Chat en vivo de una sala. El dueño puede borrar mensajes y bloquear usuarios. */
export default function LiveChat({ roomId, user, onReact }: { roomId: string; user: User | null; onReact?: (e: string) => void }) {
  const isOwner = !!user && user.id === roomId;
  const chat = useLiveChat(roomId, user, isOwner);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  // baja sola mientras estás abajo del todo; si subes a leer, no te mueve
  useEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [chat.messages]);

  const submit = async () => {
    if (sending || !text.trim()) return;
    setSending(true);
    const err = await chat.send(text);
    setSending(false);
    setError(err);
    if (!err) {
      setText('');
      stick.current = true;
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-2"
      >
        {chat.messages.length === 0 && <div className="py-8 text-center text-[12px] text-[var(--muted)]">Aún no hay mensajes. ¡Saluda!</div>}
        {chat.messages.map((m) => {
          const mine = m.user_id === user?.id;
          const host = m.user_id === roomId;
          return (
            <div key={m.id} className="group relative text-[13px] leading-snug" onClick={() => isOwner && !host && setMenu(menu === m.id ? null : m.id)}>
              {m.deleted ? (
                <span className="italic text-[var(--muted)]">Mensaje borrado</span>
              ) : (
                <>
                  <span className="mr-1.5 text-[10px] tabular-nums text-[var(--muted)]">{time(m.created_at)}</span>
                  <span className={`mr-1 font-semibold ${host ? 'text-[var(--accent)]' : mine ? 'text-emerald-500' : 'text-[var(--text)]'}`}>
                    {host && <Crown className="-mt-0.5 mr-0.5 inline h-3 w-3" />}
                    {m.name}
                  </span>
                  <span className="break-words text-[var(--text)]">{m.body}</span>
                </>
              )}
              {isOwner && !host && !m.deleted && (
                <span className={`absolute right-0 top-0 gap-0.5 rounded-md bg-[var(--elev)] shadow ${menu === m.id ? 'flex' : 'hidden group-hover:flex'}`}>
                  <button
                    title="Borrar mensaje"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenu(null);
                      void chat.remove(m.id);
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--muted)] hover:text-[var(--text)] compact:h-9 compact:w-9"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    title={`Bloquear a ${m.name}`}
                    onClick={async (e) => {
                      e.stopPropagation();
                      setMenu(null);
                      setError(await chat.ban(m.user_id));
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--down)] hover:bg-[var(--down)]/10 compact:h-9 compact:w-9"
                  >
                    <Ban className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="shrink-0 border-t border-[var(--border)] px-2 pb-2 pt-1.5">
        {onReact && <ReactionBar onReact={onReact} />}
        {error && <div className="px-1 pb-1 text-[11px] text-[var(--down)]">{error}</div>}
        {!user ? (
          <LoginInline />
        ) : chat.banned ? (
          <div className="px-1 py-2 text-[12px] text-[var(--muted)]">Te han bloqueado en esta sala. Puedes seguir viendo el directo.</div>
        ) : chat.profileName === null ? (
          <NamePicker onSave={chat.saveName} initial={(user.email ?? '').split('@')[0].replace(/[^\p{L}\p{N}_.\- ]/gu, '').slice(0, 24)} />
        ) : (
          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <input
              className={input}
              value={text}
              maxLength={300}
              onChange={(e) => setText(e.target.value)}
              placeholder={isOwner ? 'Escribe a tu sala…' : 'Escribe en el chat…'}
              enterKeyHint="send"
            />
            <button type="submit" disabled={sending || !text.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white disabled:opacity-40 compact:h-10 compact:w-10" aria-label="Enviar">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function NamePicker({ onSave, initial }: { onSave: (n: string) => Promise<string | null>; initial: string }) {
  const [name, setName] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-1.5 px-1"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(await onSave(name));
        setBusy(false);
      }}
    >
      <div className="text-[12px] text-[var(--muted)]">Elige el nombre que verán los demás en los directos:</div>
      <div className="flex gap-1.5">
        <input className={input} value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" />
        <button className={primary} disabled={busy || name.trim().length < 2}>Guardar</button>
      </div>
      {err && <div className="text-[11px] text-[var(--down)]">{err}</div>}
    </form>
  );
}

function LoginInline() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className={`${primary} w-full`}>
        <LogIn className="h-4 w-4" /> Entra para chatear
      </button>
    );
  }
  const run = async (fn: () => Promise<string | null | 'confirm'>) => {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    setMsg(r === 'confirm' ? 'Te hemos enviado un email para confirmar la cuenta. Ábrelo y vuelve aquí.' : r);
  };
  return (
    <form className="space-y-1.5 px-1" onSubmit={(e) => { e.preventDefault(); void run(() => signIn(email, password)); }}>
      <input className={input} type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className={input} type="password" autoComplete="current-password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} />
      <div className="flex gap-1.5">
        <button className={`${primary} flex-1`} disabled={busy || !email || !password}>Entrar</button>
        <button type="button" onClick={() => void run(() => signUp(email, password))} disabled={busy || !email || password.length < 8} className="inline-flex h-9 flex-1 items-center justify-center rounded-full border border-[var(--border)] text-[13px] disabled:opacity-50">
          Crear cuenta
        </button>
      </div>
      {msg && <div className="text-[11px] text-[var(--muted)]">{msg}</div>}
    </form>
  );
}
