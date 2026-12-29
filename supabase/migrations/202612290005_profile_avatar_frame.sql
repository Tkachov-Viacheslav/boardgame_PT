-- Додає збереження обраної рамки аватара у профілі гравця.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_frame TEXT NOT NULL DEFAULT 'none';
