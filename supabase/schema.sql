-- ============================================================================
-- Mario Kart 8 Deluxe Cup - Schema & Row Level Security (Supabase / Postgres)
-- Execute este arquivo completo no SQL Editor do seu projeto Supabase.
-- ============================================================================

create extension if not exists pgcrypto;
create extension if not exists unaccent;

-- 1. Tabela de Administradores (vinculada ao Auth do Supabase)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins where user_id = auth.uid()
  );
$$;

drop policy if exists "Admins can view own row" on public.admins;
create policy "Admins can view own row"
  on public.admins for select
  using (auth.uid() = user_id);

-- 2. Tabela de Pilotos (garante consistência de nomes no ranking semanal/mensal)
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text not null unique,
  favorite_character text,
  created_at timestamptz not null default now()
);

alter table public.players enable row level security;

drop policy if exists "Public read players" on public.players;
create policy "Public read players"
  on public.players for select
  using (true);

drop policy if exists "Public insert players" on public.players;
create policy "Public insert players"
  on public.players for insert
  with check (char_length(trim(name)) between 2 and 32);

drop policy if exists "Admin update players" on public.players;
create policy "Admin update players"
  on public.players for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin delete players" on public.players;
create policy "Admin delete players"
  on public.players for delete
  using (public.is_admin());

-- 3. Tabela de Campeonatos (sessões diárias: Seg-Sex 20h-21h e 23h-00h, ou custom)
create table if not exists public.championships (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Grand Prix Diário',
  race_date date not null,
  start_time time not null,
  end_time time not null,
  max_players integer not null default 12 check (max_players between 2 and 24),
  status text not null default 'open' check (status in ('open', 'locked', 'finished')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (race_date, start_time)
);

alter table public.championships enable row level security;

drop policy if exists "Public read championships" on public.championships;
create policy "Public read championships"
  on public.championships for select
  using (true);

drop policy if exists "Admin insert championships" on public.championships;
create policy "Admin insert championships"
  on public.championships for insert
  with check (public.is_admin());

drop policy if exists "Admin update championships" on public.championships;
create policy "Admin update championships"
  on public.championships for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin delete championships" on public.championships;
create policy "Admin delete championships"
  on public.championships for delete
  using (public.is_admin());

-- 4. Tabela de Inscrições & Pontuação Diária
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  championship_id uuid not null references public.championships(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete restrict,
  player_name_snapshot text not null,
  slot_position integer not null default 1,
  is_waitlist boolean not null default false,
  score bigint check (score is null or score >= 0),
  character_name text,
  locked boolean not null default true,
  created_at timestamptz not null default now(),
  unique (championship_id, player_id)
);

create index if not exists idx_registrations_championship
  on public.registrations (championship_id, slot_position);

create index if not exists idx_registrations_player
  on public.registrations (player_id);

alter table public.registrations enable row level security;

drop policy if exists "Public read registrations" on public.registrations;
create policy "Public read registrations"
  on public.registrations for select
  using (true);

drop policy if exists "Public insert registrations" on public.registrations;
create policy "Public insert registrations"
  on public.registrations for insert
  with check (true);

-- Apenas ADM pode alterar nomes, posições ou pontuações!
drop policy if exists "Admin update registrations" on public.registrations;
create policy "Admin update registrations"
  on public.registrations for update
  using (public.is_admin())
  with check (public.is_admin());

-- Apenas ADM pode remover um participante da lista!
drop policy if exists "Admin delete registrations" on public.registrations;
create policy "Admin delete registrations"
  on public.registrations for delete
  using (public.is_admin());

-- 5. Triggers de Integridade: vaga automática, bloqueio de score público e promoção da fila
create or replace function public.handle_registration_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_players integer;
  v_status text;
  v_next_slot integer;
  v_player_name text;
begin
  select max_players, status
    into v_max_players, v_status
    from public.championships
   where id = new.championship_id;

  if not found then
    raise exception 'Campeonato não encontrado.';
  end if;

  if v_status <> 'open' and not public.is_admin() then
    raise exception 'As inscrições para este campeonato estão fechadas.';
  end if;

  select name into v_player_name from public.players where id = new.player_id;
  if not found then
    raise exception 'Piloto não encontrado.';
  end if;

  -- Impede que usuário comum tente enviar pontuação no INSERT
  if not public.is_admin() then
    new.score := null;
  end if;

  -- Trava sempre ligada na criação
  new.locked := true;
  new.player_name_snapshot := v_player_name;

  -- Calcula próxima vaga atomicamente
  select coalesce(max(slot_position), 0) + 1
    into v_next_slot
    from public.registrations
   where championship_id = new.championship_id;

  new.slot_position := v_next_slot;
  new.is_waitlist := (v_next_slot > v_max_players);

  return new;
end;
$$;

drop trigger if exists trg_registration_before_insert on public.registrations;
create trigger trg_registration_before_insert
  before insert on public.registrations
  for each row
  execute function public.handle_registration_before_insert();

-- Reorganiza posições quando o ADM remove alguém (promove lista de espera automaticamente)
create or replace function public.resequence_championship_slots()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_players integer;
begin
  select max_players into v_max_players
    from public.championships
   where id = old.championship_id;

  if not found then
    return old;
  end if;

  with ordered as (
    select id, row_number() over (order by slot_position asc, created_at asc) as new_pos
      from public.registrations
     where championship_id = old.championship_id
  )
  update public.registrations r
     set slot_position = o.new_pos,
         is_waitlist = (o.new_pos > v_max_players)
    from ordered o
   where r.id = o.id;

  return old;
end;
$$;

drop trigger if exists trg_registration_after_delete on public.registrations;
create trigger trg_registration_after_delete
  after delete on public.registrations
  for each row
  execute function public.resequence_championship_slots();

-- 6. Sincroniza snapshot quando ADM renomeia um piloto
create or replace function public.sync_player_name_snapshot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.name <> old.name then
    update public.registrations
       set player_name_snapshot = new.name
     where player_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_player_name on public.players;
create trigger trg_sync_player_name
  after update on public.players
  for each row
  execute function public.sync_player_name_snapshot();

-- 7. RPC para o ADM unificar dois pilotos (caso alguém tenha digitado o nome errado)
create or replace function public.merge_players(source_player_id uuid, target_player_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_name text;
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem unificar pilotos.';
  end if;

  if source_player_id = target_player_id then
    return;
  end if;

  select name into v_target_name from public.players where id = target_player_id;
  if not found then
    raise exception 'Piloto destino não encontrado.';
  end if;

  -- Remove inscrições duplicadas se ambos estiverem no mesmo campeonato
  delete from public.registrations r_src
   where r_src.player_id = source_player_id
     and exists (
       select 1 from public.registrations r_tgt
        where r_tgt.championship_id = r_src.championship_id
          and r_tgt.player_id = target_player_id
     );

  -- Transfere as demais inscrições para o piloto principal
  update public.registrations
     set player_id = target_player_id,
         player_name_snapshot = v_target_name
   where player_id = source_player_id;

  delete from public.players where id = source_player_id;
end;
$$;

-- 8. Permissões de acesso para as roles anon e authenticated (a segurança por linha fica nas políticas RLS acima)
grant usage on schema public to anon, authenticated;
grant select on public.admins to authenticated;
grant select, insert on public.players to anon;
grant select, insert, update, delete on public.players to authenticated;
grant select on public.championships to anon;
grant select, insert, update, delete on public.championships to authenticated;
grant select, insert on public.registrations to anon;
grant select, insert, update, delete on public.registrations to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.merge_players(uuid, uuid) to authenticated;

-- 9. Habilita Realtime nas tabelas principais (idempotente se executado novamente)
do $$
begin
  alter publication supabase_realtime add table public.championships;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.registrations;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.players;
exception when duplicate_object then null;
end $$;
