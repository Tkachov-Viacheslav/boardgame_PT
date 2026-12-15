'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Eye, ShieldCheck, Trophy, UserCheck, X } from 'lucide-react';
import {
  NicknameSchema,
  TOURNAMENT_BEST_OF_OPTIONS,
  TOURNAMENT_GAME_IDS,
  TURN_TIMER_OPTIONS,
  type BackgammonVariant,
  type ChessVariant,
  type DurakDeckSize,
  type MemoryBoardSize,
  type ParticipantRole,
  type TicTacToeVariant,
  type TournamentBestOf,
  type TournamentGameId,
  type TurnTimerOption,
} from '@boardgame/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { ProfileNicknameField } from '@/components/auth/ProfileNicknameField';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import {
  CATALOG_GAMES,
  GAME_ICON_SRC,
  formatTurnTimerLabel,
} from '@/lib/gameCatalog';
import { getStoredNickname } from '@/lib/session';
import { createTournamentViaSocket } from '@/lib/tournamentClient';

export interface CreateTournamentModalProps {
  isOpen: boolean;
  initialGameId?: TournamentGameId;
  onClose: () => void;
}

interface TournamentModeState {
  giveaway: boolean;
  chessVariant: ChessVariant;
  backgammonVariant: BackgammonVariant;
  tictactoeVariant: TicTacToeVariant;
  deckSize: DurakDeckSize;
  transferable: boolean;
  stacking: boolean;
  memoryBoardSize: MemoryBoardSize;
}

const DEFAULT_MODES: TournamentModeState = {
  giveaway: false,
  chessVariant: 'classic',
  backgammonVariant: 'short',
  tictactoeVariant: 'classic',
  deckSize: 36,
  transferable: false,
  stacking: true,
  memoryBoardSize: '4x4',
};

function buildGameConfig(gameId: TournamentGameId, modes: TournamentModeState): unknown {
  switch (gameId) {
    case 'checkers':
      return { giveaway: modes.giveaway };
    case 'chess':
      return { variant: modes.chessVariant };
    case 'backgammon':
      return { variant: modes.backgammonVariant };
    case 'tictactoe':
      return { variant: modes.tictactoeVariant };
    case 'durak':
      return {
        deckSize: modes.deckSize,
        transferable: modes.transferable,
        teamMode: false,
        neighborsOnly: false,
        jokers: false,
      };
    case 'uno':
      return { stacking: modes.stacking };
    case 'memory':
      return { boardSize: modes.memoryBoardSize, comboScoring: true };
    default:
      return {};
  }
}

function ChipButton({
  active,
  label,
  tone = 'olive',
  onClick,
}: {
  active: boolean;
  label: string;
  tone?: 'olive' | 'terracotta';
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm',
        active
          ? tone === 'olive'
            ? 'border-olive bg-olive text-onAccent shadow-sm'
            : 'border-terracotta bg-terracotta text-onAccent shadow-sm'
          : 'border-borderWarm bg-canvas/70 text-textPrimary hover:bg-table/70',
      )}
    >
      {label}
    </button>
  );
}

export function CreateTournamentModal({
  isOpen,
  initialGameId,
  onClose,
}: CreateTournamentModalProps): JSX.Element | null {
  const router = useRouter();
  const { profile } = useAuth();
  const [gameId, setGameId] = useState<TournamentGameId>(initialGameId ?? 'chess');
  const [bestOf, setBestOf] = useState<TournamentBestOf>(1);
  const [turnTimerSec, setTurnTimerSec] = useState<TurnTimerOption>(60);
  const [hostRole, setHostRole] = useState<ParticipantRole>('player');
  const [modes, setModes] = useState<TournamentModeState>(DEFAULT_MODES);
  const [nickname, setNickname] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialGameId) {
      setGameId(initialGameId);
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
      gameConfig: buildGameConfig(gameId, modes),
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
                    onClick={() => setGameId(id)}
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

          <TournamentGameVariantPicker
            gameId={gameId}
            modes={modes}
            onChange={setModes}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-textMuted">
                <ShieldCheck className="h-3.5 w-3.5" />
                Формат матчу
              </label>
              <div className="flex flex-wrap gap-2">
                {TOURNAMENT_BEST_OF_OPTIONS.map((bo) => (
                  <ChipButton
                    key={bo}
                    active={bestOf === bo}
                    label={bo === 1 ? 'Bo1 (1 перемога)' : bo === 3 ? 'Bo3 (до 2)' : 'Bo5 (до 3)'}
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
                  <ChipButton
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

function TournamentGameVariantPicker({
  gameId,
  modes,
  onChange,
}: {
  gameId: TournamentGameId;
  modes: TournamentModeState;
  onChange: (next: TournamentModeState) => void;
}): JSX.Element | null {
  if (gameId === 'checkers') {
    return (
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-textMuted">
          Режим шашок
        </label>
        <div className="flex gap-2">
          <ChipButton
            active={!modes.giveaway}
            label="Класичні"
            onClick={() => onChange({ ...modes, giveaway: false })}
          />
          <ChipButton
            active={modes.giveaway}
            label="Піддавки"
            onClick={() => onChange({ ...modes, giveaway: true })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'chess') {
    return (
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-textMuted">
          Варіант шахів
        </label>
        <div className="flex gap-2">
          <ChipButton
            active={modes.chessVariant === 'classic'}
            label="Класичні 8×8"
            onClick={() => onChange({ ...modes, chessVariant: 'classic' })}
          />
          <ChipButton
            active={modes.chessVariant === 'owl'}
            label="Совині 16×16"
            onClick={() => onChange({ ...modes, chessVariant: 'owl' })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'backgammon') {
    return (
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-textMuted">
          Варіант нардів
        </label>
        <div className="flex gap-2">
          <ChipButton
            active={modes.backgammonVariant === 'short'}
            label="Короткі"
            onClick={() => onChange({ ...modes, backgammonVariant: 'short' })}
          />
          <ChipButton
            active={modes.backgammonVariant === 'long'}
            label="Довгі"
            onClick={() => onChange({ ...modes, backgammonVariant: 'long' })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'tictactoe') {
    return (
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-textMuted">
          Поле
        </label>
        <div className="flex gap-2">
          <ChipButton
            active={modes.tictactoeVariant === 'classic'}
            label="Класичні 3×3"
            onClick={() => onChange({ ...modes, tictactoeVariant: 'classic' })}
          />
          <ChipButton
            active={modes.tictactoeVariant === 'gomoku'}
            label="5 в ряд (15×15)"
            onClick={() => onChange({ ...modes, tictactoeVariant: 'gomoku' })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'durak') {
    return (
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-textMuted">
          Налаштування дурня (1 на 1)
        </label>
        <div className="flex flex-wrap gap-2">
          <ChipButton
            active={modes.deckSize === 36}
            label="36 карт"
            onClick={() => onChange({ ...modes, deckSize: 36 })}
          />
          <ChipButton
            active={modes.deckSize === 52}
            label="52 карти"
            onClick={() => onChange({ ...modes, deckSize: 52 })}
          />
          <ChipButton
            active={modes.transferable}
            label="Перевідний"
            tone="terracotta"
            onClick={() => onChange({ ...modes, transferable: !modes.transferable })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'memory') {
    return (
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-textMuted">
          Розмір поля Меморі
        </label>
        <div className="flex gap-2">
          {(['4x4', '4x5', '6x6'] as const).map((size) => (
            <ChipButton
              key={size}
              active={modes.memoryBoardSize === size}
              label={size}
              onClick={() => onChange({ ...modes, memoryBoardSize: size })}
            />
          ))}
        </div>
      </div>
    );
  }
  return null;
}
