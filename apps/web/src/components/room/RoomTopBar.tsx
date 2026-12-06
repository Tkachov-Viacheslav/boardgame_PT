'use client';

import { useState } from 'react';
import {
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Crown,
  Pause,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RoomStateView } from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { CATALOG_GAMES, getRoomModeBadgesUk } from '@/lib/gameCatalog';
import { useTurnCountdown } from '@/hooks/useTurnCountdown';

export interface RoomTopBarProps {
  roomState: RoomStateView;
  isMuted: boolean;
  onToggleMute: () => void;
  onOpenDrawer: () => void;
  onLeaveRoom: () => void;
  onCopiedCode: () => void;
}

function RoomTimerBadge({ roomState }: { roomState: RoomStateView }): JSX.Element {
  const countdown = useTurnCountdown(roomState.timer, roomState.turnTimerSec);
  const isMyTurn =
    roomState.status === 'playing' &&
    roomState.timer.targetPlayerId === roomState.me.id;
  const isPaused = roomState.isPaused || countdown.isPaused;

  if (!countdown.enabled) {
    return (
      <div
        title="Без обмеження часу на хід"
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 text-sm font-semibold tabular-nums text-textMuted"
      >
        <span>∞</span>
      </div>
    );
  }

  if (isPaused) {
    return (
      <div className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D9B88C] bg-[#F8EBD7] px-3 text-xs font-semibold text-textPrimary sm:text-sm">
        <Pause className="h-3.5 w-3.5 text-terracotta" />
        <span>Пауза</span>
      </div>
    );
  }

  const highlightTerracotta =
    roomState.status === 'playing' && (countdown.isLow || isMyTurn);

  return (
    <div
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold tabular-nums transition sm:text-base',
        highlightTerracotta
          ? 'bg-terracotta text-surface shadow-[0_3px_10px_rgba(196,93,62,0.28)]'
          : 'border border-borderWarm bg-surface text-textPrimary',
        countdown.isLow && 'animate-pulse',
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
  onOpenDrawer,
  onLeaveRoom,
  onCopiedCode,
}: RoomTopBarProps): JSX.Element {
  const [copied, setCopied] = useState<boolean>(false);
  const gameTitle = CATALOG_GAMES[roomState.gameId].titleUk;
  const modeBadges = getRoomModeBadgesUk(roomState.gameId, roomState.gameConfig);

  const handleCopyCode = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      onCopiedCode();
      setTimeout(() => setCopied(false), 1_800);
    } catch {
      // Ігноруємо відмову доступу до буфера обміну
    }
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-borderWarm bg-[#FAF6EE]/95 px-2.5 sm:h-16 sm:px-5">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
        <button
          type="button"
          onClick={onLeaveRoom}
          aria-label="На головну"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-textPrimary transition hover:bg-table"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <h1 className="truncate font-serif text-base font-semibold text-textPrimary sm:text-xl">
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

        <button
          type="button"
          onClick={() => void handleCopyCode()}
          title="Скопіювати код кімнати"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-[#F0E9DA] px-2.5 text-xs font-medium text-textPrimary transition hover:bg-table sm:px-3 sm:text-sm"
        >
          <span className="hidden text-textMuted md:inline">Код:</span>
          <span className="font-bold tracking-wider">{roomState.code}</span>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-olive" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-textMuted" />
          )}
        </button>
      </div>

      <RoomTimerBadge roomState={roomState} />

      <div className="flex items-center gap-1.5 sm:gap-2">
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

        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label={roomState.me.isHost ? 'Панель хоста' : 'Список учасників'}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition sm:px-3 sm:text-sm',
            roomState.me.isHost
              ? 'bg-[#C59B5F] text-surface shadow-sm hover:bg-[#B48A4E]'
              : 'border border-borderWarm bg-surface text-textPrimary hover:bg-table',
          )}
        >
          <Crown className="h-4 w-4" />
          <span className="hidden md:inline">Хост</span>
        </button>
      </div>
    </header>
  );
}
