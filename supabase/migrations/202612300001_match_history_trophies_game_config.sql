-- PIXEL TABLE SPACE: Store game_config in match history & tournament trophies
-- Застосуйте цю міграцію в SQL Editor вашого проєкту Supabase або через Supabase CLI.

alter table public.player_match_history
  add column if not exists game_config jsonb;

alter table public.player_tournament_trophies
  add column if not exists game_config jsonb;

-- Оновлюємо сигнатуру record_player_match_result, додаючи опційний p_game_config
drop function if exists public.record_player_match_result(uuid, text, text, text, text, text[], text);

create or replace function public.record_player_match_result(
  p_user_id uuid,
  p_game_id text,
  p_outcome text,
  p_source text default 'room',
  p_room_code text default null,
  p_opponents text[] default '{}',
  p_reason_uk text default null,
  p_game_config jsonb default null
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
    game_config,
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
    p_game_config,
    now()
  );
end;
$$;

revoke all on function public.record_player_match_result(uuid, text, text, text, text, text[], text, jsonb) from public, anon, authenticated;
grant execute on function public.record_player_match_result(uuid, text, text, text, text, text[], text, jsonb) to service_role;

-- Оновлюємо сигнатуру record_tournament_trophy, додаючи опційний p_game_config
drop function if exists public.record_tournament_trophy(uuid, text, text, integer, integer);

create or replace function public.record_tournament_trophy(
  p_user_id uuid,
  p_game_id text,
  p_tournament_code text,
  p_players_count integer,
  p_best_of integer,
  p_game_config jsonb default null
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
    game_config,
    won_at
  )
  values (
    p_user_id,
    p_game_id,
    upper(trim(p_tournament_code)),
    p_players_count,
    p_best_of,
    p_game_config,
    now()
  );
end;
$$;

revoke all on function public.record_tournament_trophy(uuid, text, text, integer, integer, jsonb) from public, anon, authenticated;
grant execute on function public.record_tournament_trophy(uuid, text, text, integer, integer, jsonb) to service_role;
