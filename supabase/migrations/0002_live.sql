-- Atalaya · directos (salas en vivo)
-- Ejecutar una vez en Supabase → SQL Editor → New query → Run (ya aplicada en el proyecto de Atalaya).
--
-- Qué viaja por dónde:
--   · live_rooms   → una sala por usuario (id = su id). Estado del gráfico (símbolo, temporalidad, dibujos)
--                    y latido. Sólo el dueño la escribe; todos la leen (también sin cuenta).
--   · live_trades  → operaciones emitidas. Sólo el dueño las escribe; una vez cerradas no se pueden
--                    tocar ni borrar (registro público fiable).
--   · live_messages→ chat. Para escribir hace falta cuenta; el servidor pone el nombre, la hora y
--                    limita la velocidad. El dueño de la sala puede ocultar mensajes.
--   · live_bans    → usuarios bloqueados por sala.
--   · live_profiles→ nombre público de cada usuario en los directos.
-- Reacciones, cursor y número de espectadores van por Realtime Broadcast/Presence (no tocan la base de datos).

-- ─── Perfiles ───────────────────────────────────────────────────────
create table if not exists public.live_profiles (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 24 and name ~ '^[[:alnum:]_.\- ]+$'),
  created_at timestamptz not null default now()
);
create unique index if not exists live_profiles_name_ci on public.live_profiles (lower(name));
alter table public.live_profiles enable row level security;
drop policy if exists "perfiles visibles" on public.live_profiles;
create policy "perfiles visibles" on public.live_profiles for select to anon, authenticated using (true);
drop policy if exists "perfil propio: crear" on public.live_profiles;
create policy "perfil propio: crear" on public.live_profiles for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "perfil propio: cambiar" on public.live_profiles;
create policy "perfil propio: cambiar" on public.live_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ─── Salas ──────────────────────────────────────────────────────────
create table if not exists public.live_rooms (
  id           uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  title        text not null default 'Directo' check (char_length(title) between 1 and 80),
  embed_url    text check (embed_url is null or char_length(embed_url) <= 300),
  is_live      boolean not null default false,
  started_at   timestamptz,
  heartbeat_at timestamptz,
  viewers      integer not null default 0 check (viewers between 0 and 100000),
  state        jsonb not null default '{}'::jsonb check (pg_column_size(state) < 250000),
  updated_at   timestamptz not null default now()
);
create index if not exists live_rooms_live on public.live_rooms (is_live, heartbeat_at desc);
alter table public.live_rooms enable row level security;
drop policy if exists "salas visibles" on public.live_rooms;
create policy "salas visibles" on public.live_rooms for select to anon, authenticated using (true);
drop policy if exists "sala propia: crear" on public.live_rooms;
create policy "sala propia: crear" on public.live_rooms for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "sala propia: cambiar" on public.live_rooms;
create policy "sala propia: cambiar" on public.live_rooms for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists "sala propia: borrar" on public.live_rooms;
create policy "sala propia: borrar" on public.live_rooms for delete to authenticated using (id = (select auth.uid()));

create or replace function public.live_rooms_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  -- la hora del latido la pone el servidor (no el reloj del móvil)
  if new.is_live then
    new.heartbeat_at := now();
    if tg_op = 'INSERT' or not old.is_live then new.started_at := now(); end if;
  end if;
  return new;
end;
$$;
drop trigger if exists live_rooms_touch on public.live_rooms;
create trigger live_rooms_touch before insert or update on public.live_rooms
  for each row execute function public.live_rooms_touch();

-- ─── Operaciones emitidas ──────────────────────────────────────────
create table if not exists public.live_trades (
  room_id    uuid not null references public.live_rooms (id) on delete cascade,
  id         text not null check (char_length(id) <= 64),
  symbol     text not null check (char_length(symbol) <= 32),
  side       text not null check (side in ('long', 'short')),
  entry      double precision not null,
  stop       double precision not null,
  target     double precision not null,
  exit_price double precision,
  r          double precision,
  status     text not null default 'open' check (status in ('open', 'closed')),
  opened_at  timestamptz not null default now(),
  closed_at  timestamptz,
  primary key (room_id, id)
);
create index if not exists live_trades_room_time on public.live_trades (room_id, opened_at desc);
alter table public.live_trades enable row level security;
drop policy if exists "operaciones visibles" on public.live_trades;
create policy "operaciones visibles" on public.live_trades for select to anon, authenticated using (true);
drop policy if exists "operaciones propias: crear" on public.live_trades;
create policy "operaciones propias: crear" on public.live_trades for insert to authenticated with check (room_id = (select auth.uid()));
drop policy if exists "operaciones propias: cambiar" on public.live_trades;
create policy "operaciones propias: cambiar" on public.live_trades for update to authenticated
  using (room_id = (select auth.uid())) with check (room_id = (select auth.uid()));
-- sin política de borrado: el historial no se puede borrar

create or replace function public.live_trades_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'open';
    new.opened_at := now();
    new.closed_at := null;
    new.exit_price := null;
    new.r := null;
    return new;
  end if;
  if old.status = 'closed' then
    raise exception 'Una operación cerrada no se puede modificar';
  end if;
  -- lo esencial no cambia una vez abierta (el SL y el TP sí se pueden mover)
  new.symbol := old.symbol;
  new.side := old.side;
  new.entry := old.entry;
  new.opened_at := old.opened_at;
  if new.status = 'closed' then
    if new.exit_price is null then raise exception 'Falta el precio de salida'; end if;
    new.closed_at := now();
  else
    new.closed_at := null;
    new.exit_price := null;
    new.r := null;
  end if;
  return new;
end;
$$;
drop trigger if exists live_trades_guard on public.live_trades;
create trigger live_trades_guard before insert or update on public.live_trades
  for each row execute function public.live_trades_guard();

-- ─── Bloqueos ───────────────────────────────────────────────────────
create table if not exists public.live_bans (
  room_id    uuid not null references public.live_rooms (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
alter table public.live_bans enable row level security;
drop policy if exists "bloqueos: ver" on public.live_bans;
-- el dueño ve los de su sala; cada usuario ve sólo si él está bloqueado
create policy "bloqueos: ver" on public.live_bans for select to authenticated
  using (room_id = (select auth.uid()) or user_id = (select auth.uid()));
drop policy if exists "bloqueos: crear" on public.live_bans;
create policy "bloqueos: crear" on public.live_bans for insert to authenticated
  with check (room_id = (select auth.uid()) and user_id <> (select auth.uid()));
drop policy if exists "bloqueos: quitar" on public.live_bans;
create policy "bloqueos: quitar" on public.live_bans for delete to authenticated using (room_id = (select auth.uid()));

-- ─── Chat ───────────────────────────────────────────────────────────
create table if not exists public.live_messages (
  id         bigint generated always as identity primary key,
  room_id    uuid not null references public.live_rooms (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null default '',
  body       text not null check (char_length(body) between 0 and 300),
  deleted    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists live_messages_room_time on public.live_messages (room_id, created_at desc);
create index if not exists live_messages_user_time on public.live_messages (user_id, created_at desc);
alter table public.live_messages enable row level security;
drop policy if exists "chat visible" on public.live_messages;
create policy "chat visible" on public.live_messages for select to anon, authenticated using (true);
drop policy if exists "chat: escribir" on public.live_messages;
create policy "chat: escribir" on public.live_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.live_rooms r where r.id = room_id)
    and not exists (select 1 from public.live_bans b where b.room_id = live_messages.room_id and b.user_id = (select auth.uid()))
  );
drop policy if exists "chat: moderar" on public.live_messages;
create policy "chat: moderar" on public.live_messages for update to authenticated
  using (room_id = (select auth.uid())) with check (room_id = (select auth.uid()));
-- el dueño sólo puede cambiar la marca «borrado», nunca el texto ni el autor
revoke update on public.live_messages from anon, authenticated;
grant update (deleted) on public.live_messages to authenticated;

create or replace function public.live_messages_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  recent int;
begin
  new.created_at := now();
  new.deleted := false;
  new.body := btrim(new.body);
  if char_length(new.body) = 0 then raise exception 'Mensaje vacío'; end if;
  -- límite de velocidad: 1 mensaje por segundo y 8 cada 20 segundos
  if exists (select 1 from public.live_messages m where m.user_id = new.user_id and m.created_at > now() - interval '1 second') then
    raise exception 'Vas demasiado rápido. Espera un momento.';
  end if;
  select count(*) into recent from public.live_messages m where m.user_id = new.user_id and m.created_at > now() - interval '20 seconds';
  if recent >= 8 then raise exception 'Vas demasiado rápido. Espera unos segundos.'; end if;
  -- el nombre lo pone el servidor: nadie puede hacerse pasar por otro
  select p.name into new.name from public.live_profiles p where p.user_id = new.user_id;
  if new.name is null then new.name := 'trader-' || left(new.user_id::text, 4); end if;
  return new;
end;
$$;
revoke execute on function public.live_messages_before_insert() from public, anon, authenticated;
drop trigger if exists live_messages_before_insert on public.live_messages;
create trigger live_messages_before_insert before insert on public.live_messages
  for each row execute function public.live_messages_before_insert();

create or replace function public.live_messages_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.deleted then new.body := ''; end if; -- el texto borrado desaparece de verdad
  if old.deleted and not new.deleted then new.deleted := true; new.body := ''; end if;
  return new;
end;
$$;
drop trigger if exists live_messages_before_update on public.live_messages;
create trigger live_messages_before_update before update on public.live_messages
  for each row execute function public.live_messages_before_update();

-- ─── Tiempo real (cambios de tabla) ────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['live_rooms', 'live_trades', 'live_messages'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
