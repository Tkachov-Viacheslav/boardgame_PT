-- PIXEL TABLE SPACE: збереження налаштувань та власних імен улюбленців у профілі
-- Застосуйте цю міграцію в SQL Editor вашого проєкту Supabase або через Supabase CLI.

alter table public.profiles
  add column if not exists pet_preferences jsonb not null default '{}'::jsonb;
