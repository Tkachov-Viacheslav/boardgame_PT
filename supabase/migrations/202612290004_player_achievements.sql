-- Таблиця отриманих досягнень (ачівок) гравця.
-- Запис дозволено лише серверу через service_role.
CREATE TABLE IF NOT EXISTS public.player_achievements (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS idx_player_achievements_user_unlocked
  ON public.player_achievements (user_id, unlocked_at DESC);

ALTER TABLE public.player_achievements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read player_achievements" ON public.player_achievements;
CREATE POLICY "Public read player_achievements"
  ON public.player_achievements
  FOR SELECT
  USING (true);

REVOKE INSERT, UPDATE, DELETE ON public.player_achievements FROM anon, authenticated;
GRANT SELECT ON public.player_achievements TO anon, authenticated;
