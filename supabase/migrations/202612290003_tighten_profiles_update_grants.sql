-- Tighten column-level UPDATE privileges on public.profiles
-- Allows authenticated users to update only user-editable fields.

revoke update on public.profiles from authenticated;
grant update (display_name, selected_pet, pet_preferences, handle, updated_at)
  on public.profiles to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_avatar_url_https_check'
  ) then
    alter table public.profiles
      add constraint profiles_avatar_url_https_check
      check (avatar_url is null or avatar_url ~* '^https://');
  end if;
end
$$;
