-- PIXEL TABLE SPACE: Match history, win streaks & tournament trophies
-- Застосуйте цю міграцію в SQL Editor вашого проєкту Supabase або через Supabase CLI.

-- 1. Розширення player_game_stats серіями перемог
alter table public.player_game_stats
  add column if not exists current_streak integer not null default 0 check (current_streak >= 0),
  add column if not exists best_streak integer not null default 0 check (best_streak >= 0);

-- 2. Лог зіграних партій
create table if not exists public.player_match_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_id text not null,
  outcome text not null check (outcome in ('win', 'loss', 'draw')),
  source text not null default 'room' check (source in ('room', 'tournament')),
  room_code text,
  opponents text[] not null default '{}',
  reason_uk text,
  played_at timestamptz not null default now()
);

create index if not exists player_match_history_user_played_idx
  on public.player_match_history (user_id, played_at desc);

-- 3. Кубки за виграні турніри
create table if not exists public.player_tournament_trophies (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_id text not null,
  tournament_code text not null,
  players_count integer not null check (players_count >= 2),
  best_of integer not null check (best_of in (1, 3, 5)),
  won_at timestamptz not null default now()
);

create index if not exists player_tournament_trophies_user_won_idx
  on public.player_tournament_trophies (user_id, won_at desc);

-- Явні права для Data API
grant select on public.player_match_history to anon, authenticated;
grant select on public.player_tournament_trophies to anon, authenticated;

-- Обов'язковий RLS
alter table public.player_match_history enable row level security;
alter table public.player_tournament_trophies enable row level security;

drop policy if exists "Match history is viewable by everyone" on public.player_match_history;
create policy "Match history is viewable by everyone"
  on public.player_match_history
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Tournament trophies are viewable by everyone" on public.player_tournament_trophies;
create policy "Tournament trophies are viewable by everyone"
  on public.player_tournament_trophies
  for select
  to anon, authenticated
  using (true);

-- Атомарний запис результату партії: оновлює статистику, серії перемог та додає запис в історію
create or replace function public.record_player_match_result(
  p_user_id uuid,
  p_game_id text,
  p_outcome text,
  p_source text default 'room',
  p_room_code text default null,
  p_opponents text[] default '{}',
  p_reason_uk text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_win integer := case when p_outcome = 'win' then 1 else 0 end;
  v_loss integer := case when p_outcome = 'loss' then 1 else 0 end;
  v_draw integer := case when p_outcome = 'draw' then 1 else 0 end;
  v_source text := case when p_source = 'tournament' then 'tournament' else 'room' end;
begin
  if p_outcome not in ('win', 'loss', 'draw') then
    raise exception 'Invalid outcome: %', p_outcome;
  end if;

  insert into public.player_game_stats (
    user_id,
    game_id,
    games_played,
    wins,
    losses,
    draws,
    current_streak,
    best_streak,
    updated_at
  )
  values (
    p_user_id,
    p_game_id,
    1,
    v_win,
    v_loss,
    v_draw,
    v_win,
    v_win,
    now()
  )
  on conflict (user_id, game_id) do update
    set games_played = public.player_game_stats.games_played + 1,
        wins = public.player_game_stats.wins + v_win,
        losses = public.player_game_stats.losses + v_loss,
        draws = public.player_game_stats.draws + v_draw,
        current_streak = case
          when p_outcome = 'win' then public.player_game_stats.current_streak + 1
          when p_outcome = 'loss' then 0
          else public.player_game_stats.current_streak
        end,
        best_streak = case
          when p_outcome = 'win' then greatest(
            public.player_game_stats.best_streak,
            public.player_game_stats.current_streak + 1
          )
          else public.player_game_stats.best_streak
        end,
        updated_at = now();

  insert into public.player_match_history (
    user_id,
    game_id,
    outcome,
    source,
    room_code,
    opponents,
    reason_uk,
    played_at
  )
  values (
    p_user_id,
    p_game_id,
    p_outcome,
    v_source,
    nullif(trim(coalesce(p_room_code, '')), ''),
    coalesce(p_opponents, '{}'),
    nullif(trim(coalesce(p_reason_uk, '')), ''),
    now()
  );
end;
$$;

revoke all on function public.record_player_match_result(uuid, text, text, text, text, text[], text) from public, anon, authenticated;
grant execute on function public.record_player_match_result(uuid, text, text, text, text, text[], text) to service_role;

-- Запис кубка за перемогу в турнірі (викликається лише сервером із service_role)
create or replace function public.record_tournament_trophy(
  p_user_id uuid,
  p_game_id text,
  p_tournament_code text,
  p_players_count integer,
  p_best_of integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_players_count < 2 then
    raise exception 'Invalid players_count: %', p_players_count;
  end if;
  if p_best_of not in (1, 3, 5) then
    raise exception 'Invalid best_of: %', p_best_of;
  end if;

  insert into public.player_tournament_trophies (
    user_id,
    game_id,
    tournament_code,
    players_count,
    best_of,
    won_at
  )
  values (
    p_user_id,
    p_game_id,
    upper(trim(p_tournament_code)),
    p_players_count,
    p_best_of,
    now()
  );
end;
$$;

revoke all on function public.record_tournament_trophy(uuid, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.record_tournament_trophy(uuid, text, text, integer, integer) to service_role;
