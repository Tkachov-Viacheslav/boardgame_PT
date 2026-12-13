-- PIXEL TABLE SPACE: Discord profiles & per-game statistics
-- Застосуйте цю міграцію в SQL Editor вашого проєкту Supabase або через Supabase CLI.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  discord_username text,
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.player_game_stats (
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_id text not null,
  games_played integer not null default 0 check (games_played >= 0),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  draws integer not null default 0 check (draws >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

create index if not exists player_game_stats_user_id_idx
  on public.player_game_stats (user_id);

-- Явні права для Data API
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant select on public.player_game_stats to anon, authenticated;

-- Обов'язковий RLS
alter table public.profiles enable row level security;
alter table public.player_game_stats enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Game stats are viewable by everyone" on public.player_game_stats;
create policy "Game stats are viewable by everyone"
  on public.player_game_stats
  for select
  to anon, authenticated
  using (true);

-- Автоматичне створення/оновлення профілю при вході через Discord OAuth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
  v_discord_username text;
  v_avatar_url text;
begin
  v_discord_username := coalesce(
    new.raw_user_meta_data -> 'custom_claims' ->> 'global_name',
    new.raw_user_meta_data ->> 'preferred_username',
    new.raw_user_meta_data ->> 'user_name',
    new.raw_user_meta_data ->> 'name'
  );
  v_display_name := coalesce(
    nullif(trim(v_discord_username), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    'Гравець'
  );
  v_display_name := left(v_display_name, 24);
  v_avatar_url := nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '');

  insert into public.profiles (id, discord_username, display_name, avatar_url)
  values (new.id, v_discord_username, v_display_name, v_avatar_url)
  on conflict (id) do update
    set discord_username = coalesce(excluded.discord_username, public.profiles.discord_username),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
        updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Атомарний інкремент статистики партії (викликається лише сервером із service_role)
create or replace function public.increment_player_game_stat(
  p_user_id uuid,
  p_game_id text,
  p_outcome text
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
begin
  if p_outcome not in ('win', 'loss', 'draw') then
    raise exception 'Invalid outcome: %', p_outcome;
  end if;

  insert into public.player_game_stats (user_id, game_id, games_played, wins, losses, draws, updated_at)
  values (p_user_id, p_game_id, 1, v_win, v_loss, v_draw, now())
  on conflict (user_id, game_id) do update
    set games_played = public.player_game_stats.games_played + 1,
        wins = public.player_game_stats.wins + v_win,
        losses = public.player_game_stats.losses + v_loss,
        draws = public.player_game_stats.draws + v_draw,
        updated_at = now();
end;
$$;

revoke all on function public.increment_player_game_stat(uuid, text, text) from public, anon, authenticated;
grant execute on function public.increment_player_game_stat(uuid, text, text) to service_role;
