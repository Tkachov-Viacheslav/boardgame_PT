-- PIXEL TABLE SPACE: Persistent runtime settings (disabled games & feature flags)
-- Застосуйте цю міграцію в SQL Editor вашого проєкту Supabase або через Supabase CLI.

create table if not exists public.app_runtime_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Обов'язковий RLS: доступ лише через service_role (сервер)
alter table public.app_runtime_settings enable row level security;

revoke all on table public.app_runtime_settings from public, anon, authenticated;
