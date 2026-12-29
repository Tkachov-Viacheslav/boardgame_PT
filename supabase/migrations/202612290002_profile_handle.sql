-- PIXEL TABLE SPACE: Unique profile handle (/u/<handle>)
-- Застосуйте цю міграцію в SQL Editor вашого проєкту Supabase або через Supabase CLI.

alter table public.profiles
  add column if not exists handle text;

create or replace function public.generate_unique_profile_handle(
  p_raw text,
  p_exclude_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base text;
  v_candidate text;
  v_suffix integer := 2;
begin
  v_base := lower(trim(coalesce(p_raw, '')));
  v_base := regexp_replace(v_base, '\s+', '-', 'g');
  v_base := regexp_replace(v_base, '[^a-zа-яіїєґ0-9_-]+', '', 'g');
  v_base := left(v_base, 24);
  if v_base = '' then
    v_base := 'player';
  end if;

  v_candidate := v_base;
  while exists (
    select 1
    from public.profiles p
    where lower(p.handle) = lower(v_candidate)
      and (p_exclude_id is null or p.id <> p_exclude_id)
  ) loop
    v_candidate := left(v_base, 20) || '-' || v_suffix::text;
    v_suffix := v_suffix + 1;
  end loop;

  return v_candidate;
end;
$$;

revoke all on function public.generate_unique_profile_handle(text, uuid) from public, anon, authenticated;

-- Заповнити handle для всіх існуючих профілів
do $$
declare
  r record;
begin
  for r in
    select id, coalesce(nullif(trim(discord_username), ''), display_name) as base_name
    from public.profiles
    where handle is null or trim(handle) = ''
    order by created_at asc, id asc
  loop
    update public.profiles
    set handle = public.generate_unique_profile_handle(r.base_name, r.id)
    where id = r.id;
  end loop;
end;
$$;

create unique index if not exists profiles_handle_lower_unique_idx
  on public.profiles (lower(handle))
  where handle is not null;

-- Оновлюємо тригер створення користувача, щоб одразу призначати унікальний handle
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
  v_handle text;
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
  v_handle := public.generate_unique_profile_handle(
    coalesce(nullif(trim(v_discord_username), ''), v_display_name),
    new.id
  );

  insert into public.profiles (id, discord_username, display_name, avatar_url, handle)
  values (new.id, v_discord_username, v_display_name, v_avatar_url, v_handle)
  on conflict (id) do update
    set discord_username = coalesce(excluded.discord_username, public.profiles.discord_username),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
        handle = coalesce(public.profiles.handle, excluded.handle),
        updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
