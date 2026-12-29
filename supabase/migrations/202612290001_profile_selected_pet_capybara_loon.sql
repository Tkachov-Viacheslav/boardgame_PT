-- PIXEL TABLE SPACE: додати капібару та гагару до списку улюбленців профілю
-- Застосуйте цю міграцію в SQL Editor вашого проєкту Supabase або через Supabase CLI.

alter table public.profiles
  drop constraint if exists profiles_selected_pet_check;

alter table public.profiles
  add constraint profiles_selected_pet_check
  check (selected_pet in ('snowy-owl', 'royal-owl', 'beaver', 'horse', 'cat', 'capybara', 'loon'));
