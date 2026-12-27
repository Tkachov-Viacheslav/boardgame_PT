'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Clock, Globe, X } from 'lucide-react';
import {
  NicknameSchema,
  TURN_TIMER_OPTIONS,
  type TurnTimerOption,
} from '@boardgame/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { ProfileNicknameField } from '@/components/auth/ProfileNicknameField';
import { formatTurnTimerLabel, type CatalogGameItem } from '@/lib/gameCatalog';
import { getStoredNickname } from '@/lib/session';
import { createRoomViaSocket } from '@/lib/socketClient';
import { GameModeSelectors } from './GameModeSelectors';
import { ModeChip } from './ModeChip';
import {
  buildGameConfig,
  DEFAULT_MODE_OPTIONS,
  validateModeOptions,
  type ModeOptionsState,
} from './modeOptions';

export function CreateRoomDialogCard({
  game,
  onClose,
}: {
  game: CatalogGameItem;
  onClose: () => void;
}): React.JSX.Element {
  const router = useRouter();
  const { profile } = useAuth();
  const [nickname, setNickname] = useState<string>(
    () => profile?.displayName ?? getStoredNickname(),
  );
  const [turnTimerSec, setTurnTimerSec] = useState<TurnTimerOption>(60);
  const [isPublic, setIsPublic] = useState<boolean>(false);
  const [opts, setOpts] = useState<ModeOptionsState>(DEFAULT_MODE_OPTIONS);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  useEffect(() => {
    setNickname(profile?.displayName ?? getStoredNickname());
    setOpts(DEFAULT_MODE_OPTIONS);
    setIsPublic(false);
    setErrorUk(null);
    setIsSubmitting(false);
  }, [game.id, profile?.displayName]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (isSubmitting) return;

    const parsedNick = NicknameSchema.safeParse(nickname);
    if (!parsedNick.success) {
      setErrorUk(parsedNick.error.issues[0]?.message ?? 'Введіть нікнейм');
      return;
    }

    const modeError = validateModeOptions(game.id, opts);
    if (modeError) {
      setErrorUk(modeError);
      return;
    }

    setErrorUk(null);
    setIsSubmitting(true);
    const gameConfig = buildGameConfig(game.id, opts);
    const res = await createRoomViaSocket({
      nickname: parsedNick.data,
      gameId: game.id,
      turnTimerSec: game.id === 'investigation' || game.id === 'tetris' ? 0 : turnTimerSec,
      ...(isPublic ? { isPublic: true } : {}),
      ...(gameConfig ? { gameConfig } : {}),
    });
    if (!res.ok) {
      setIsSubmitting(false);
      setErrorUk(res.errorUk);
      return;
    }
    router.push(`/room/${res.code}`);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-room-title"
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onClick={(e) => e.stopPropagation()}
      className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-borderWarm bg-surface p-6 shadow-[0_24px_60px_-15px_rgba(58,44,32,0.3)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)] sm:p-7"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 id="create-room-title" className="font-serif text-2xl font-semibold text-textPrimary">
              {game.titleUk}
            </h2>
            <span className="rounded-lg border border-borderWarm bg-canvas px-2.5 py-0.5 text-xs font-semibold text-textMuted">
              {game.playersPillUk}
            </span>
          </div>
          <p className="mt-1 text-sm text-textMuted">{game.summaryUk}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити вікно"
          className="rounded-xl p-1.5 text-textMuted transition hover:bg-table hover:text-textPrimary"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
        <ProfileNicknameField
          id="creator-nickname"
          label="Ваш нікнейм за столом"
          placeholder="Наприклад, Олена"
          nickname={nickname}
          profile={profile}
          onChange={setNickname}
        />

        <GameModeSelectors
          gameId={game.id}
          opts={opts}
          onPatch={(patch) => setOpts((prev) => ({ ...prev, ...patch }))}
        />

        {game.id !== 'investigation' && game.id !== 'tetris' && (
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
              <Clock className="h-3.5 w-3.5" />
              Таймер на хід
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TURN_TIMER_OPTIONS.map((option) => (
                <ModeChip
                  key={option}
                  active={turnTimerSec === option}
                  tone="terracotta"
                  label={formatTurnTimerLabel(option)}
                  onClick={() => setTurnTimerSec(option)}
                />
              ))}
            </div>
          </div>
        )}

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-borderWarm bg-canvas/65 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <Globe className="h-4 w-4 shrink-0 text-olive" />
            <div>
              <span className="block text-xs font-semibold text-textPrimary">
                Відкрита кімната
              </span>
              <span className="block text-[11px] text-textMuted">
                Показувати лобі у списку на головній
              </span>
            </div>
          </div>
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="h-4 w-4 rounded border-borderWarm accent-olive"
          />
        </label>

        {errorUk && (
          <p className="rounded-xl border border-terracotta/30 bg-terracotta/10 px-3.5 py-2 text-xs font-medium text-terracotta">
            {errorUk}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-xl bg-terracotta py-3.5 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-65 sm:text-base"
        >
          {isSubmitting ? 'Створюємо кімнату…' : 'Створити та увійти'}
        </button>
      </form>
    </motion.div>
  );
}
