'use client';

import type { CheckersPlayerSummary, RoomReactionEvent } from '@boardgame/shared';
import { Crown } from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';

export interface CheckersPlayerBarProps {
  player: CheckersPlayerSummary;
  isActiveTurn: boolean;
  isOnline: boolean;
  isMe: boolean;
  position: 'top' | 'bottom';
  reaction?: RoomReactionEvent;
}

function PieceColorChip({ color }: { color: CheckersPlayerSummary['color'] }): React.JSX.Element {
  const isWhite = color === 'white';
  return (
    <span
      aria-label={isWhite ? 'Білі шашки' : 'Чорні шашки'}
      title={isWhite ? 'Білі' : 'Чорні'}
      className={cn(
        'inline-block h-3.5 w-3.5 shrink-0 rounded-full border shadow-sm',
        isWhite
          ? 'border-[#C4AE8E] bg-[#F5EBDC] dark:border-[#A69276] dark:bg-[#E8DEC8]'
          : 'border-[#25170E] bg-[#3E2A1D] dark:border-[#6E523E]',
      )}
    />
  );
}

export function CheckersPlayerBar({
  player,
  isActiveTurn,
  isOnline,
  isMe,
}: CheckersPlayerBarProps): React.JSX.Element {
  return (
    <div className="relative flex items-center justify-center">
      <div
        className={cn(
          'flex items-center gap-2.5 rounded-full border bg-surface/95 px-3 py-1.5 shadow-[0_6px_18px_-8px_rgba(58,44,32,0.22)] transition-all dark:shadow-[0_8px_20px_-8px_rgba(0,0,0,0.65)] sm:gap-3 sm:px-4',
          isActiveTurn
            ? 'border-terracotta ring-2 ring-terracotta/25'
            : 'border-borderWarm',
        )}
      >
        <AvatarBadge
          nickname={player.nickname}
          avatarSeed={player.avatarSeed}
          isOnline={isOnline}
          size="sm"
        />

        <div className="flex items-center gap-1.5">
          <span className="max-w-[120px] truncate text-sm font-semibold text-textPrimary sm:max-w-[168px]">
            {player.nickname}
          </span>
          {isMe && (
            <span className="rounded-full bg-table px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-textMuted">
              Ви
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 border-l border-borderWarm pl-2.5 text-xs font-semibold text-textMuted">
          <PieceColorChip color={player.color} />
          <span aria-label={`Залишилось шашок: ${player.pieceCount}`} className="text-textPrimary">
            {player.pieceCount}
          </span>
          {player.kingCount > 0 && (
            <span
              aria-label={`Дамок: ${player.kingCount}`}
              className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-300"
            >
              <Crown className="h-3 w-3 fill-amber-400 text-amber-700 dark:text-amber-300" />
              {player.kingCount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
