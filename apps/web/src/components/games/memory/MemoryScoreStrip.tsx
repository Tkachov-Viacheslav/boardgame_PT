'use client';

import type {
  MemoryPlayerView,
  ParticipantView,
  RoomReactionEvent,
} from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';

export interface MemoryScoreStripProps {
  players: readonly MemoryPlayerView[];
  selfPlayerId: string;
  participantsById: Record<string, ParticipantView>;
  activeReactions: Record<string, RoomReactionEvent>;
}

interface PlayerScoreCardProps {
  player: MemoryPlayerView;
  isSelf: boolean;
  participant?: ParticipantView;
  reaction?: RoomReactionEvent;
  compact: boolean;
}

function ReactionBubble({ reaction }: { reaction?: RoomReactionEvent }): JSX.Element {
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

function PlayerScoreCard({
  player,
  isSelf,
  participant,
  reaction,
  compact,
}: PlayerScoreCardProps): JSX.Element {
  const isActive = player.isActiveTurn && !player.isRemoved;
  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center gap-1.5 rounded-2xl border px-2 py-1 transition-all sm:gap-2 sm:px-3 sm:py-1.5',
        isActive
          ? 'border-[#C45D3E] bg-[#FFFDF8] ring-2 ring-[#C45D3E]/30 shadow-sm'
          : 'border-[#E2D6C1]/90 bg-[#FFFDF8]/80',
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
        <div className="flex items-center gap-1">
          <span className="max-w-[72px] truncate text-[11px] font-semibold text-[#3A2C20] sm:max-w-[104px] sm:text-xs">
            {player.nickname}
          </span>
          {isSelf && <span className="text-[10px] font-medium text-[#7A6A58]">(Ви)</span>}
        </div>
        <div className="mt-0.5 flex items-center gap-1">
          <span
            aria-label={`Знайдено пар: ${player.score}`}
            className={cn(
              'inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
              isActive ? 'bg-[#C45D3E] text-[#FFFDF8]' : 'bg-[#56704F]/15 text-[#3A4D35]',
            )}
          >
            Пари: {player.score}
          </span>
          {player.isRemoved && (
            <span className="rounded-full bg-[#E2D6C1] px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#7A6A58]">
              Вибув
            </span>
          )}
        </div>
      </div>
      <ReactionBubble reaction={reaction} />
    </div>
  );
}

export function MemoryScoreStrip({
  players,
  selfPlayerId,
  participantsById,
  activeReactions,
}: MemoryScoreStripProps): JSX.Element {
  const compact = players.length >= 3;

  return (
    <div
      aria-label="Рахунок гравців"
      className="flex w-full shrink-0 overflow-x-auto px-2 pb-1 pt-1.5 sm:px-4 sm:pt-2.5"
    >
      <div className="mx-auto flex items-center gap-1.5 sm:gap-2.5">
        {players.map((player) => (
          <PlayerScoreCard
            key={player.id}
            player={player}
            isSelf={player.id === selfPlayerId}
            participant={participantsById[player.id]}
            reaction={activeReactions[player.id]}
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}
