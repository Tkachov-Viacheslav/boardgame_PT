'use client';

import type {
  DominoPlayerView,
  ParticipantView,
  RoomReactionEvent,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';

export interface DominoOpponentStripProps {
  opponents: readonly DominoPlayerView[];
  participantsById: Record<string, ParticipantView>;
  activeReactions: Record<string, RoomReactionEvent>;
}

function OpponentStats({ player }: { player: DominoPlayerView }): React.JSX.Element {
  return (
    <div className="mt-0.5 flex items-center gap-1">
      <span
        aria-label={`Кістяшок у гравця ${player.nickname}: ${player.tileCount}`}
        className="rounded-full bg-[#3A2C20] px-2 py-0.5 text-[10px] font-bold leading-none text-[#FFFDF8] dark:border dark:border-borderWarm dark:bg-table dark:text-textPrimary"
      >
        Кістяшок: {player.tileCount}
      </span>
      {player.isRemoved && (
        <span className="rounded-full bg-borderWarm px-1.5 py-0.5 text-[9px] font-bold leading-none text-textMuted">
          Вибув
        </span>
      )}
      {player.finalPipSum !== null && (
        <span className="rounded-full bg-table px-1.5 py-0.5 text-[9px] font-bold leading-none text-textMuted">
          {player.finalPipSum} оч.
        </span>
      )}
    </div>
  );
}

function OpponentCard({
  player,
  participant,
  compact,
}: {
  player: DominoPlayerView;
  participant?: ParticipantView;
  compact: boolean;
}): React.JSX.Element {
  const isActive = player.isActiveTurn && !player.isRemoved;

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center gap-2 rounded-2xl border px-2.5 py-1.5 transition-all sm:px-3',
        isActive
          ? 'border-terracotta bg-surface/95 shadow-[0_0_0_2px_rgba(196,93,62,0.28)]'
          : 'border-borderWarm/90 bg-surface/80',
        player.isRemoved && 'opacity-60',
      )}
    >
      <AvatarBadge
        nickname={player.nickname}
        avatarSeed={participant?.avatarSeed ?? player.avatarSeed ?? player.id}
        isOnline={participant?.isConnected ?? true}
        size={compact ? 'sm' : 'md'}
      />
      <div className="flex min-w-0 flex-col">
        <span className="max-w-[78px] truncate text-xs font-semibold text-textPrimary sm:max-w-[108px]">
          {player.nickname}
        </span>
        <OpponentStats player={player} />
      </div>
    </div>
  );
}

export function DominoOpponentStrip({
  opponents,
  participantsById,
}: DominoOpponentStripProps): React.JSX.Element {
  const compact = opponents.length >= 3;

  return (
    <div
      aria-label="Суперники за столом"
      className="flex w-full shrink-0 overflow-x-auto px-2 pb-1 pt-2 sm:px-4 sm:pt-2.5"
    >
      <div className="mx-auto flex items-center gap-2 sm:gap-3">
        {opponents.map((player) => (
          <OpponentCard
            key={player.id}
            player={player}
            participant={participantsById[player.id]}
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}
