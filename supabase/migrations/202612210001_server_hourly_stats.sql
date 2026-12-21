-- PIXEL TABLE SPACE: Hourly server online & activity statistics
-- Застосуйте цю міграцію в SQL Editor вашого проєкту Supabase або через Supabase CLI.

create table if not exists public.server_hourly_stats (
  hour_bucket timestamptz primary key,
  peak_sockets integer not null default 0 check (peak_sockets >= 0),
  peak_rooms integer not null default 0 check (peak_rooms >= 0),
  rooms_created integer not null default 0 check (rooms_created >= 0),
  tournaments_created integer not null default 0 check (tournaments_created >= 0),
  updated_at timestamptz not null default now()
);

-- Обов'язковий RLS: доступ лише через service_role (сервер)
alter table public.server_hourly_stats enable row level security;

revoke all on table public.server_hourly_stats from public, anon, authenticated;

-- Атомарний upsert погодинної статистики (зберігає максимум піків і сумує створені кімнати/турніри)
create or replace function public.upsert_server_hourly_stat(
  p_hour_bucket timestamptz,
  p_peak_sockets integer,
  p_peak_rooms integer,
  p_rooms_created integer,
  p_tournaments_created integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.server_hourly_stats (
    hour_bucket,
    peak_sockets,
    peak_rooms,
    rooms_created,
    tournaments_created,
    updated_at
  )
  values (
    date_trunc('hour', p_hour_bucket),
    greatest(0, coalesce(p_peak_sockets, 0)),
    greatest(0, coalesce(p_peak_rooms, 0)),
    greatest(0, coalesce(p_rooms_created, 0)),
    greatest(0, coalesce(p_tournaments_created, 0)),
    now()
  )
  on conflict (hour_bucket) do update
    set peak_sockets = greatest(public.server_hourly_stats.peak_sockets, excluded.peak_sockets),
        peak_rooms = greatest(public.server_hourly_stats.peak_rooms, excluded.peak_rooms),
        rooms_created = public.server_hourly_stats.rooms_created + excluded.rooms_created,
        tournaments_created = public.server_hourly_stats.tournaments_created + excluded.tournaments_created,
        updated_at = now();
end;
$$;

revoke all on function public.upsert_server_hourly_stat(timestamptz, integer, integer, integer, integer)
  from public, anon, authenticated;
