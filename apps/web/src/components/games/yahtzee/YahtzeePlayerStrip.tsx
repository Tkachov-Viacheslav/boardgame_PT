'use client';

import type { ParticipantView, YahtzeePlayerState } from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';

export interface YahtzeePlayerStripProps {
  players: readonly YahtzeePlayerState[];
  activePlayerId: string | null;
  selfPlayerId: string;
  round: number;
  totalRounds: number;
  isOrdered: boolean;
  participantsById: Readonly<Record<string, ParticipantView>>;
}

function PlayerChip({
  player,
  isActive,
  isSelf,
  compact,
  participant,
}: {
  player: YahtzeePlayerState;
  isActive: boolean;
  isSelf: boolean;
  compact: boolean;
  participant?: ParticipantView;
}): JSX.Element {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center gap-1.5 rounded-2xl border px-2.5 py-1 transition-all sm:gap-2 sm:px-3 sm:py-1.5',
        isActive && !player.isRemoved
          ? 'border-terracotta bg-surface shadow-sm ring-2 ring-terracotta/25'
          : 'border-borderWarm/90 bg-surface/85',
        player.isRemoved && 'opacity-55',
      )}
    >
      <AvatarBadge
        nickname={player.nickname}
        avatarSeed={participant?.avatarSeed ?? player.avatarSeed}
        avatarUrl={participant?.avatarUrl}
        isOnline={participant?.isConnected ?? true}
        size={compact ? 'sm' : 'md'}
      />
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center gap-1">
          <span className="max-w-[76px] truncate text-[11px] font-semibold text-textPrimary sm:max-w-[108px] sm:text-xs">
            {player.nickname}
          </span>
          {isSelf && <span className="text-[10px] font-medium text-textMuted">(Ви)</span>}
        </div>
        <div className="mt-0.5 flex items-center gap-1">
          <span
            className={cn(
              'inline-flex items-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none',
              isActive && !player.isRemoved
                ? 'bg-terracotta text-onAccent'
                : 'bg-olive/15 text-[#3A4D35] dark:bg-olive/25 dark:text-[#B9D8AF]',
            )}
          >
            {player.totalScore} оч.
          </span>
          <span className="text-[10px] font-medium text-textMuted">
            {player.filledCount}/13
          </span>
        </div>
      </div>
    </div>
  );
}

export function YahtzeePlayerStrip({
  players,
  activePlayerId,
  selfPlayerId,
  round,
  totalRounds,
  isOrdered,
  participantsById,
}: YahtzeePlayerStripProps): JSX.Element {
  const compact = players.length >= 3;

  return (
    <div className="flex w-full max-w-6xl shrink-0 flex-wrap items-center justify-between gap-2 px-2 pb-1 pt-1.5 sm:px-4 sm:pt-2">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 sm:gap-2">
        {players.map((player) => (
          <PlayerChip
            key={player.id}
            player={player}
            isActive={player.id === activePlayerId}
            isSelf={player.id === selfPlayerId}
            compact={compact}
            participant={participantsById[player.id]}
          />
        ))}
      </div>

      <div className="hidden shrink-0 items-center gap-1.5 md:flex">
        <span className="rounded-xl border border-borderWarm bg-surface/90 px-2.5 py-1 text-xs font-semibold text-textPrimary">
          Раунд {round}/{totalRounds}
        </span>
        <span className="rounded-xl border border-olive/35 bg-felt px-2.5 py-1 text-xs font-semibold text-olive">
          {isOrdered ? 'По порядку' : 'Класичний'}
        </span>
      </div>
    </div>
  );
}
