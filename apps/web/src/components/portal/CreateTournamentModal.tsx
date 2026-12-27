'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Eye, ShieldCheck, Trophy, UserCheck, X } from 'lucide-react';
import {
  NicknameSchema,
  TOURNAMENT_BEST_OF_OPTIONS,
  TOURNAMENT_GAME_IDS,
  TURN_TIMER_OPTIONS,
  type ParticipantRole,
  type TournamentBestOf,
  type TournamentGameId,
  type TurnTimerOption,
} from '@boardgame/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { ProfileNicknameField } from '@/components/auth/ProfileNicknameField';
import { GameModeChips, OptionChip } from '@/components/shared/game-config';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import {
  CATALOG_GAMES,
  GAME_ICON_SRC,
  formatTournamentBestOfUk,
  formatTurnTimerLabel,
} from '@/lib/gameCatalog';
import { getStoredNickname } from '@/lib/session';
import { createTournamentViaSocket } from '@/lib/tournamentClient';

export interface CreateTournamentModalProps {
  isOpen: boolean;
  initialGameId?: TournamentGameId;
  onClose: () => void;
}

export function CreateTournamentModal({
  isOpen,
  initialGameId,
  onClose,
}: CreateTournamentModalProps): React.JSX.Element | null {
  const router = useRouter();
  const { profile } = useAuth();
  const [gameId, setGameId] = useState<TournamentGameId>(initialGameId ?? 'chess');
  const [bestOf, setBestOf] = useState<TournamentBestOf>(1);
  const [turnTimerSec, setTurnTimerSec] = useState<TurnTimerOption>(60);
  const [hostRole, setHostRole] = useState<ParticipantRole>('player');
  const [gameConfig, setGameConfig] = useState<Record<string, unknown>>({});
  const [nickname, setNickname] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialGameId) {
      setGameId(initialGameId);
      setGameConfig({});
    }
    const stored = profile?.displayName ?? getStoredNickname();
    if (stored) {
      setNickname(stored);
    }
    setErrorUk(null);
  }, [initialGameId, isOpen, profile?.displayName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleSelectGame = (nextId: TournamentGameId): void => {
    if (nextId === gameId) return;
    setGameId(nextId);
    setGameConfig({});
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const parsedName = NicknameSchema.safeParse(nickname);
    if (!parsedName.success) {
      setErrorUk(parsedName.error.issues[0]?.message ?? 'Введіть нікнейм');
      return;
    }

    setIsSubmitting(true);
    setErrorUk(null);
    const res = await createTournamentViaSocket({
      nickname: parsedName.data,
      gameId,
      bestOf,
      turnTimerSec,
      hostRole,
      gameConfig,
    });
    if (!res.ok) {
      setIsSubmitting(false);
      setErrorUk(res.errorUk);
      return;
    }

    router.push(`/tournament/${res.code}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-3 backdrop-blur-[2px] sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-borderWarm bg-surface shadow-[0_24px_60px_-20px_rgba(31,25,21,0.45)]">
        <div className="flex items-center justify-between border-b border-borderWarm px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-semibold text-textPrimary">
                Створити турнір
              </h2>
              <p className="text-xs text-textMuted">
                Сітка на виліт (1 на 1) · паралельні матчі
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Закрити"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-textMuted">
              Дисципліна (1 на 1)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {TOURNAMENT_GAME_IDS.map((id) => {
                const meta = CATALOG_GAMES[id];
                const active = gameId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectGame(id)}
                    className={cn(
                      'flex items-center gap-2 rounded-2xl border p-2 text-left transition',
                      active
                        ? 'border-terracotta bg-terracotta/10 text-textPrimary shadow-sm'
                        : 'border-borderWarm bg-canvas/60 text-textPrimary hover:bg-table/70',
                    )}
                  >
                    <AdaptiveImage
                      src={GAME_ICON_SRC[id]}
                      alt={meta.titleUk}
                      width={32}
                      height={32}
                      sizes="32px"
                      className="h-8 w-8 shrink-0 rounded-lg object-cover"
                    />
                    <span className="truncate text-xs font-semibold sm:text-sm">
                      {meta.titleUk}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <GameModeChips
            gameId={gameId}
            gameConfig={gameConfig}
            tournamentMode
            onPatchConfig={(patch) => setGameConfig((prev) => ({ ...prev, ...patch }))}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-textMuted">
                <ShieldCheck className="h-3.5 w-3.5" />
                Формат матчу
              </label>
              <div className="flex flex-wrap gap-2">
                {TOURNAMENT_BEST_OF_OPTIONS.map((bo) => (
                  <OptionChip
                    key={bo}
                    active={bestOf === bo}
                    label={formatTournamentBestOfUk(bo)}
                    tone="terracotta"
                    onClick={() => setBestOf(bo)}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-textMuted">
                <Clock className="h-3.5 w-3.5" />
                Таймер ходу
              </label>
              <div className="flex flex-wrap gap-2">
                {TURN_TIMER_OPTIONS.map((sec) => (
                  <OptionChip
                    key={sec}
                    active={turnTimerSec === sec}
                    label={formatTurnTimerLabel(sec)}
                    onClick={() => setTurnTimerSec(sec)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-textMuted">
              Ваша роль як організатора
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setHostRole('player')}
                className={cn(
                  'flex items-center gap-2.5 rounded-2xl border p-3 text-left transition',
                  hostRole === 'player'
                    ? 'border-olive bg-olive/12 text-textPrimary'
                    : 'border-borderWarm bg-canvas/60 text-textMuted hover:bg-table/70',
                )}
              >
                <UserCheck className="h-5 w-5 shrink-0 text-olive" />
                <div>
                  <div className="text-sm font-semibold text-textPrimary">Учасник</div>
                  <div className="text-[11px] text-textMuted">Граю в сітці разом з усіма</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setHostRole('spectator')}
                className={cn(
                  'flex items-center gap-2.5 rounded-2xl border p-3 text-left transition',
                  hostRole === 'spectator'
                    ? 'border-terracotta bg-terracotta/12 text-textPrimary'
                    : 'border-borderWarm bg-canvas/60 text-textMuted hover:bg-table/70',
                )}
              >
                <Eye className="h-5 w-5 shrink-0 text-terracotta" />
                <div>
                  <div className="text-sm font-semibold text-textPrimary">Наглядач</div>
                  <div className="text-[11px] text-textMuted">Керую і дивлюся матчі</div>
                </div>
              </button>
            </div>
          </div>

          <ProfileNicknameField
            id="tournament-nickname"
            label="Ваш нікнейм"
            placeholder="Введіть нікнейм"
            nickname={nickname}
            profile={profile}
            onChange={setNickname}
          />

          {errorUk && (
            <p className="rounded-xl border border-terracotta/30 bg-terracotta/10 px-3.5 py-2.5 text-sm font-medium text-terracotta">
              {errorUk}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-borderWarm bg-canvas px-4 py-2.5 text-sm font-semibold text-textPrimary transition hover:bg-table"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-onAccent transition hover:bg-terracottaHover disabled:opacity-60"
            >
              <Trophy className="h-4 w-4" />
              {isSubmitting ? 'Створюємо…' : 'Створити турнір'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
