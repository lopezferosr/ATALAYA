'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { pushToast } from '@/hooks/alerts';
import { formatPrice } from '@/utils/format';
import {
  cleanReaction, liveError, plannedRR, reactionBus,
  type LiveCursor, type LiveMessage, type LiveRoom, type LiveTrade,
} from '@/services/live';

const rand = () => Math.random().toString(36).slice(2, 10);

/** Usuario con sesión iniciada (comparte la sesión con la app principal) */
export function useAuthUser(): { ready: boolean; user: User | null } {
  const [st, setSt] = useState<{ ready: boolean; user: User | null }>({ ready: false, user: null });
  useEffect(() => {
    const sb = supabase();
    if (!sb) {
      setSt({ ready: true, user: null });
      return;
    }
    let alive = true;
    sb.auth.getSession().then(({ data }) => alive && setSt({ ready: true, user: data.session?.user ?? null }));
    const { data } = sb.auth.onAuthStateChange((_e, session) => {
      setTimeout(() => alive && setSt({ ready: true, user: session?.user ?? null }), 0);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return st;
}

const tradeLabel = (t: LiveTrade) => `${t.side === 'long' ? 'Largo' : 'Corto'} ${t.symbol}`;
const px = (n: number) => formatPrice(n, n >= 1000 ? 2 : n >= 1 ? 4 : 6);

/** Sala vista por un espectador: datos, operaciones, espectadores, cursor y reacciones */
export function useLiveRoom(id: string) {
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [trades, setTrades] = useState<LiveTrade[]>([]);
  const tradesRef = useRef<LiveTrade[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [viewers, setViewers] = useState(0);
  const [cursor, setCursor] = useState<LiveCursor | null>(null);
  const liveChannel = useRef<ReturnType<NonNullable<ReturnType<typeof supabase>>['channel']> | null>(null);

  useEffect(() => {
    const sb = supabase();
    if (!sb) {
      setStatus('error');
      return;
    }
    let alive = true;
    const loadRoom = async () => {
      const { data, error } = await sb.from('live_rooms').select('*').eq('id', id).maybeSingle();
      if (!alive) return;
      if (error) return setStatus((s) => (s === 'ready' ? s : 'error'));
      if (!data) return setStatus('missing');
      setRoom(data as LiveRoom);
      setStatus('ready');
    };
    const loadTrades = async () => {
      const { data } = await sb.from('live_trades').select('*').eq('room_id', id).order('opened_at', { ascending: false }).limit(60);
      if (!alive || !data) return;
      tradesRef.current = data as LiveTrade[];
      setTrades(tradesRef.current);
    };
    void loadRoom();
    void loadTrades();

    // cambios de la base de datos (sólo el dueño puede escribirlos: no se pueden falsificar)
    const db = sb
      .channel(`room-db:${id}:${rand()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'live_rooms', filter: `id=eq.${id}` }, (p) => {
        setRoom(p.new as LiveRoom);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_trades', filter: `room_id=eq.${id}` }, (p) => {
        const t = p.new as LiveTrade;
        if (!t?.id) return;
        const list = tradesRef.current;
        const prev = list.find((x) => x.id === t.id);
        if (!prev && t.status === 'open') {
          pushToast(`Nueva operación · ${tradeLabel(t)}`, `Entrada ${px(t.entry)} · SL ${px(t.stop)} · TP ${px(t.target)} · R:R ${plannedRR(t).toFixed(2)}`);
        } else if (prev?.status === 'open' && t.status === 'closed') {
          const r = t.r ?? 0;
          pushToast(`Operación cerrada · ${tradeLabel(t)}`, `Salida ${px(t.exit_price ?? 0)} · ${r >= 0 ? '+' : ''}${r.toFixed(2)} R`);
        }
        tradesRef.current = prev ? list.map((x) => (x.id === t.id ? t : x)) : [t, ...list];
        setTrades(tradesRef.current);
      })
      .subscribe((s) => {
        // al (re)conectar se recarga por si algo cambió mientras tanto
        if (s === 'SUBSCRIBED') {
          void loadRoom();
          void loadTrades();
        }
      });

    // reacciones, cursor y espectadores
    const live = sb
      .channel(`live:${id}`, { config: { presence: { key: rand() }, broadcast: { self: false } } })
      .on('presence', { event: 'sync' }, () => {
        const st = live.presenceState<{ role?: string }>();
        setViewers(Object.values(st).filter((m) => m.some((x) => x.role === 'viewer')).length);
      })
      .on('broadcast', { event: 'cursor' }, ({ payload }) => {
        const c = payload as LiveCursor | null;
        setCursor(c && Number.isFinite(c.t) && Number.isFinite(c.p) ? { t: c.t, p: c.p } : null);
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        const e = cleanReaction((payload as { e?: unknown })?.e);
        if (e) reactionBus.emit(e);
      })
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') void live.track({ role: 'viewer' });
      });
    liveChannel.current = live;

    // respaldo por si el tiempo real se corta
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadRoom();
        void loadTrades();
      }
    }, 30_000);

    return () => {
      alive = false;
      clearInterval(poll);
      liveChannel.current = null;
      void sb.removeChannel(db);
      void sb.removeChannel(live);
    };
  }, [id]);

  const lastReaction = useRef(0);
  const sendReaction = useCallback((e: string) => {
    const now = Date.now();
    if (now - lastReaction.current < 350) return; // no más de ~3 por segundo
    lastReaction.current = now;
    reactionBus.emit(e);
    void liveChannel.current?.send({ type: 'broadcast', event: 'reaction', payload: { e } });
  }, []);

  return { room, trades, status, viewers, cursor, sendReaction };
}

/** Chat de una sala: mensajes, enviar, moderar, nombre propio y bloqueo */
export function useLiveChat(roomId: string, user: User | null, isOwner: boolean) {
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [profileName, setProfileName] = useState<string | null | undefined>(undefined);
  const [banned, setBanned] = useState(false);

  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    let alive = true;
    const load = async () => {
      const { data } = await sb.from('live_messages').select('*').eq('room_id', roomId).order('created_at', { ascending: false }).limit(80);
      if (alive && data) setMessages((data as LiveMessage[]).reverse());
    };
    const ch = sb
      .channel(`room-chat:${roomId}:${rand()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_messages', filter: `room_id=eq.${roomId}` }, (p) => {
        const m = p.new as LiveMessage;
        setMessages((l) => (l.some((x) => x.id === m.id) ? l : [...l, m].slice(-200)));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'live_messages', filter: `room_id=eq.${roomId}` }, (p) => {
        const m = p.new as LiveMessage;
        setMessages((l) => l.map((x) => (x.id === m.id ? m : x)));
      })
      .subscribe((s) => s === 'SUBSCRIBED' && void load());
    void load();
    return () => {
      alive = false;
      void sb.removeChannel(ch);
    };
  }, [roomId]);

  useEffect(() => {
    const sb = supabase();
    if (!sb || !user) {
      setProfileName(null);
      setBanned(false);
      return;
    }
    let alive = true;
    sb.from('live_profiles').select('name').eq('user_id', user.id).maybeSingle().then(({ data }) => alive && setProfileName((data?.name as string) ?? null));
    if (!isOwner) {
      sb.from('live_bans').select('user_id').eq('room_id', roomId).eq('user_id', user.id).maybeSingle().then(({ data }) => alive && setBanned(!!data));
    }
    return () => {
      alive = false;
    };
  }, [user, roomId, isOwner]);

  const send = useCallback(
    async (body: string): Promise<string | null> => {
      const sb = supabase();
      if (!sb || !user) return 'Entra en tu cuenta para escribir.';
      const text = body.trim().slice(0, 300);
      if (!text) return null;
      const { data, error } = await sb.from('live_messages').insert({ room_id: roomId, body: text }).select().single();
      if (error) {
        if (/row-level security/i.test(error.message)) setBanned(true);
        return liveError(error.message);
      }
      const m = data as LiveMessage;
      setMessages((l) => (l.some((x) => x.id === m.id) ? l : [...l, m].slice(-200)));
      return null;
    },
    [roomId, user],
  );

  const saveName = useCallback(
    async (name: string): Promise<string | null> => {
      const sb = supabase();
      if (!sb || !user) return 'Entra en tu cuenta.';
      const n = name.trim();
      const { error } = await sb.from('live_profiles').upsert({ user_id: user.id, name: n });
      if (error) return liveError(error.message);
      setProfileName(n);
      return null;
    },
    [user],
  );

  const remove = useCallback(
    async (id: number) => {
      if (!isOwner) return;
      setMessages((l) => l.map((x) => (x.id === id ? { ...x, deleted: true, body: '' } : x)));
      await supabase()?.from('live_messages').update({ deleted: true }).eq('id', id);
    },
    [isOwner],
  );

  const ban = useCallback(
    async (userId: string): Promise<string | null> => {
      const sb = supabase();
      if (!sb || !isOwner) return null;
      const { error } = await sb.from('live_bans').upsert({ room_id: roomId, user_id: userId }, { onConflict: 'room_id,user_id', ignoreDuplicates: true });
      if (error) return liveError(error.message);
      // y se ocultan sus mensajes
      setMessages((l) => l.map((x) => (x.user_id === userId ? { ...x, deleted: true, body: '' } : x)));
      await sb.from('live_messages').update({ deleted: true }).eq('room_id', roomId).eq('user_id', userId).eq('deleted', false);
      return null;
    },
    [roomId, isOwner],
  );

  return { messages, send, remove, ban, profileName, saveName, banned };
}
