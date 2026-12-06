'use client';

import type {
  DominoPlayerView,
  ParticipantView,
  RoomReactionEvent,
} from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';

export interface DominoOpponentStripProps {
  opponents: readonly DominoPlayerView[];
  participantsById: Record<string, ParticipantView>;
  activeReactions: Record<string, RoomReactionEvent>;
}

function OpponentReactionBubble({
  reaction,
}: {
  reaction?: RoomReactionEvent;
}): JSX.Element {
  return (
    <AnimatePresence>
      {reaction && (
        <motion.span
          key={reaction.id}
          initial={{ opacity: 0, scale: 0.6, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.7, y: -6 }}
          aria-label={`Реакція ${reaction.emoji}`}
          className="pointer-events-none absolute -bottom-3 -right-1 z-20 rounded-full border border-[#E2D6C1] bg-[#FFFDF8] px-1.5 py-0.5 text-sm shadow-md sm:text-base"
        >
          {reaction.emoji}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function OpponentStats({ player }: { player: DominoPlayerView }): JSX.Element {
  return (
    <div className="mt-0.5 flex items-center gap-1">
      <span
        aria-label={`Кістяшок у гравця ${player.nickname}: ${player.tileCount}`}
        className="rounded-full bg-[#3A2C20] px-2 py-0.5 text-[10px] font-bold leading-none text-[#FFFDF8]"
      >
        Кістяшок: {player.tileCount}
      </span>
      {player.isRemoved && (
        <span className="rounded-full bg-[#E2D6C1] px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#7A6A58]">
          Вибув
        </span>
      )}
      {player.finalPipSum !== null && (
        <span className="rounded-full bg-[#EFE6D5] px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#7A6A58]">
          {player.finalPipSum} оч.
        </span>
      )}
    </div>
  );
}

function OpponentCard({
  player,
  participant,
  reaction,
  compact,
}: {
  player: DominoPlayerView;
  participant?: ParticipantView;
  reaction?: RoomReactionEvent;
  compact: boolean;
}): JSX.Element {
  const isActive = player.isActiveTurn && !player.isRemoved;

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center gap-2 rounded-2xl border px-2.5 py-1.5 transition-all sm:px-3',
        isActive
          ? 'border-[#C45D3E] bg-[#FFFDF8]/95 shadow-[0_0_0_2px_rgba(196,93,62,0.28)]'
          : 'border-[#D5BF9E]/90 bg-[#FFFDF8]/80',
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
        <span className="max-w-[78px] truncate text-xs font-semibold text-[#3A2C20] sm:max-w-[108px]">
          {player.nickname}
        </span>
        <OpponentStats player={player} />
      </div>
      <OpponentReactionBubble reaction={reaction} />
    </div>
  );
}

export function DominoOpponentStrip({
  opponents,
  participantsById,
  activeReactions,
}: DominoOpponentStripProps): JSX.Element {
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
            reaction={activeReactions[player.id]}
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}
