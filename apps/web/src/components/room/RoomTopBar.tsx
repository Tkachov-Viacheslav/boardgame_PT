'use client';

import { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Crown,
  Hand,
  Pause,
  Play,
  Settings,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RoomStateView } from '@boardgame/shared';
import { ThemeToggleButton } from '@/components/shared/ThemeToggleButton';
import { cn } from '@/lib/cn';
import { copyTextToClipboard } from '@/lib/clipboard';
import { CATALOG_GAMES, getRoomModeBadgesUk } from '@/lib/gameCatalog';
import { useTurnCountdown } from '@/hooks/useTurnCountdown';

export interface RoomTopBarProps {
  roomState: RoomStateView;
  isMuted: boolean;
  onToggleMute: () => void;
  onToggleNextGameQueue: () => void;
  onOpenRules: () => void;
  onOpenDrawer: () => void;
  onLeaveRoom: () => void;
  onCopiedCode: () => void;
  onTogglePause?: () => void;
}

function TimerPauseButton({
  isPaused,
  onToggle,
}: {
  isPaused: boolean;
  onToggle: () => void;
}): JSX.Element {
  const label = isPaused ? 'Продовжити гру' : 'Поставити на паузу';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition',
        isPaused
          ? 'border-olive bg-olive text-onAccent shadow-sm hover:bg-oliveHover'
          : 'border-borderWarm bg-surface text-textPrimary hover:bg-table',
      )}
    >
      {isPaused ? (
        <Play className="h-4 w-4" />
      ) : (
        <Pause className="h-4 w-4 text-terracotta" />
      )}
    </button>
  );
}

function readInvestigationCaseTimerSec(gameConfig: unknown): number {
  if (gameConfig === null || typeof gameConfig !== 'object') return 0;
  const val = (gameConfig as Record<string, unknown>).caseTimerSec;
  return typeof val === 'number' && val > 0 ? val : 0;
}

function formatSecondsSimple(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function RoomTimerBadge({ roomState }: { roomState: RoomStateView }): JSX.Element {
  const isInvestigation = roomState.gameId === 'investigation';
  const investigationCaseSec = isInvestigation
    ? readInvestigationCaseTimerSec(roomState.gameConfig)
    : 0;
  const fallbackTurnTimerSec = isInvestigation ? 0 : roomState.turnTimerSec;
  const countdown = useTurnCountdown(roomState.timer, fallbackTurnTimerSec);
  const isMyTurn =
    roomState.status === 'playing' &&
    roomState.timer.targetPlayerId === roomState.me.id;
  const isPaused = roomState.isPaused || countdown.isPaused;

  if (isInvestigation && roomState.status === 'lobby' && investigationCaseSec > 0) {
    return (
      <div
        title="Таймер на справу"
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3.5 text-sm font-bold tabular-nums text-textPrimary sm:text-base"
      >
        <Clock className="h-3.5 w-3.5 text-textMuted" />
        <span>{formatSecondsSimple(investigationCaseSec)}</span>
      </div>
    );
  }

  if (!countdown.enabled) {
    return (
      <div
        title="Без обмеження часу"
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 text-sm font-semibold tabular-nums text-textMuted"
      >
        <span>∞</span>
      </div>
    );
  }

  if (isPaused) {
    return (
      <div className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D9B88C] bg-[#F8EBD7] px-3 text-xs font-semibold text-textPrimary dark:border-[#755A3B] dark:bg-[#33271B] sm:text-sm">
        <Pause className="h-3.5 w-3.5 text-terracotta" />
        <span>Пауза</span>
      </div>
    );
  }

  const isUrgent = roomState.status === 'playing' && !isPaused && countdown.isLow;
  const isCritical = isUrgent && countdown.remainingSec <= 5;
  const highlightTerracotta = roomState.status === 'playing' && isMyTurn;

  if (isUrgent) {
    return (
      <>
        <div aria-hidden="true" className="h-9 min-w-[78px] shrink-0" />
        <div className="pointer-events-none fixed left-1/2 top-2 z-40 -translate-x-1/2 sm:top-2.5">
          <div
            className={cn(
              'inline-flex items-center justify-center rounded-2xl border-2 border-onAccent/85 bg-terracotta px-4 py-1.5 font-extrabold tabular-nums text-onAccent shadow-[0_10px_28px_rgba(196,93,62,0.48)] transition-[font-size]',
              isCritical
                ? 'animate-timer-shake-fast text-3xl sm:text-4xl'
                : 'animate-timer-shake text-2xl sm:text-3xl',
            )}
          >
            <span>{countdown.formattedClock}</span>
          </div>
        </div>
      </>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold tabular-nums transition sm:text-base',
        highlightTerracotta
          ? 'bg-terracotta text-onAccent shadow-[0_3px_10px_rgba(196,93,62,0.28)]'
          : 'border border-borderWarm bg-surface text-textPrimary',
      )}
    >
      {!highlightTerracotta && <Clock className="h-3.5 w-3.5 text-textMuted" />}
      <span>{countdown.formattedClock}</span>
    </div>
  );
}

export function RoomTopBar({
  roomState,
  isMuted,
  onToggleMute,
  onToggleNextGameQueue,
  onOpenRules,
  onOpenDrawer,
  onLeaveRoom,
  onCopiedCode,
  onTogglePause,
}: RoomTopBarProps): JSX.Element {
  const [copied, setCopied] = useState<boolean>(false);
  const gameTitle = CATALOG_GAMES[roomState.gameId].titleUk;
  const modeBadges = getRoomModeBadgesUk(roomState.gameId, roomState.gameConfig);
  const isSpectator = roomState.me.role === 'spectator';
  const canTogglePause =
    Boolean(onTogglePause) &&
    roomState.me.isHost &&
    roomState.status === 'playing' &&
    (roomState.gameId === 'investigation'
      ? roomState.timer.enabled
      : roomState.turnTimerSec > 0);
  const meWantsNextGame = Boolean(
    roomState.participants.find((p) => p.id === roomState.me.id)?.wantsNextGame,
  );

  const handleCopyCode = async (): Promise<void> => {
    const copiedOk = await copyTextToClipboard(roomState.code);
    if (copiedOk) {
      setCopied(true);
      onCopiedCode();
      setTimeout(() => setCopied(false), 1_800);
    }
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-borderWarm bg-[#FAF6EE]/95 px-2.5 dark:bg-[#1E1915]/95 sm:h-16 sm:gap-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onLeaveRoom}
          aria-label="На головну"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-textPrimary transition hover:bg-table"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <h1 className="hidden truncate font-serif text-base font-semibold text-textPrimary sm:inline sm:text-xl">
          {gameTitle}
        </h1>

        {modeBadges.slice(0, 2).map((badge) => (
          <span
            key={badge}
            className="hidden shrink-0 rounded-lg border border-olive/35 bg-felt px-2 py-0.5 text-[11px] font-semibold text-olive sm:inline-flex"
          >
            {badge}
          </span>
        ))}

        {roomState.status !== 'lobby' && (
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            title="Скопіювати код кімнати"
            className="hidden h-9 shrink-0 items-center gap-1.5 rounded-xl border border-borderWarm bg-[#F0E9DA] px-3 text-sm font-medium text-textPrimary transition hover:bg-table dark:bg-table md:inline-flex"
          >
            <span className="hidden text-textMuted md:inline">Код:</span>
            <span className="font-bold tracking-wider">{roomState.code}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-olive" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-textMuted" />
            )}
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <RoomTimerBadge roomState={roomState} />
        {canTogglePause && onTogglePause && (
          <TimerPauseButton isPaused={roomState.isPaused} onToggle={onTogglePause} />
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {isSpectator && (
          <button
            type="button"
            aria-pressed={meWantsNextGame}
            onClick={onToggleNextGameQueue}
            aria-label={meWantsNextGame ? 'Вийти зі списку охочих' : 'Хочу в наступну партію'}
            title={meWantsNextGame ? 'Ви у списку охочих ✓' : 'Хочу в наступну партію'}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition sm:px-3 sm:text-sm',
              meWantsNextGame
                ? 'border-olive bg-olive text-onAccent shadow-sm hover:bg-oliveHover'
                : 'border-borderWarm bg-surface text-textPrimary hover:bg-table',
            )}
          >
            <Hand className="h-4 w-4" />
            <span className="hidden lg:inline">
              {meWantsNextGame ? 'У черзі' : 'В наступну'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenDrawer}
          title="Учасники кімнати"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-transparent px-2 text-xs font-semibold tabular-nums text-textPrimary transition hover:border-borderWarm hover:bg-surface sm:px-2.5 sm:text-sm"
        >
          <Users className="h-4 w-4 text-textMuted" />
          <span>{roomState.participants.length}</span>
        </button>

        <button
          type="button"
          onClick={onOpenRules}
          aria-label="Правила гри"
          title="Правила гри"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-2.5 text-xs font-medium text-textPrimary transition hover:bg-table sm:px-3 sm:text-sm"
        >
          <BookOpen className="h-4 w-4 text-textMuted" />
          <span className="hidden lg:inline">Правила</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Увімкнути звук' : 'Вимкнути звук'}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-2.5 text-xs font-medium text-textPrimary transition hover:bg-table sm:px-3 sm:text-sm"
        >
          {isMuted ? (
            <VolumeX className="h-4 w-4 text-textMuted" />
          ) : (
            <Volume2 className="h-4 w-4 text-olive" />
          )}
          <span className="hidden lg:inline">{isMuted ? 'Без звуку' : 'Звук'}</span>
        </button>

        <ThemeToggleButton size="sm" />

        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label="Меню кімнати"
          title="Меню кімнати"
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold shadow-sm transition sm:px-3 sm:text-sm',
            roomState.me.isHost
              ? 'bg-[#C59B5F] text-onAccent hover:bg-[#B48A4E] dark:bg-[#B68D52] dark:hover:bg-[#A47C43]'
              : 'border border-borderWarm bg-surface text-textPrimary hover:bg-table',
          )}
        >
          <Settings className="h-4 w-4" />
          <span className="hidden md:inline">Меню</span>
          {roomState.me.isHost && <Crown className="hidden h-3.5 w-3.5 sm:inline" />}
        </button>
      </div>
    </header>
  );
}
