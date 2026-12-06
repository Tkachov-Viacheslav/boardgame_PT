'use client';

import type {
  ParticipantView,
  RoomReactionEvent,
  UnoPlayerView,
} from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { OwlCardBackSvg } from '@/components/games/durak/OwlCardBackSvg';
import { cn } from '@/lib/cn';

export interface UnoOpponentStripProps {
  opponents: UnoPlayerView[];
  participantsById: Record<string, ParticipantView>;
  activeReactions: Record<string, RoomReactionEvent>;
  catchablePlayerIds: Set<string>;
  isInteractive: boolean;
  onCatchUno: (targetPlayerId: string) => void;
}

const MAX_MINI_BACKS = 6;

function MiniCardFan({ count }: { count: number }): JSX.Element {
  const visible = Math.min(count, MAX_MINI_BACKS);
  if (visible <= 0) {
    return <div className="h-6 w-3 sm:h-8" />;
  }

  return (
    <div className="flex items-center pl-0.5" aria-hidden="true">
      {Array.from({ length: visible }).map((_, index) => (
        <div
          key={index}
          className={cn(
            'h-6 w-4 overflow-hidden rounded-[3px] border border-[#FFFDF8] bg-[#FFFDF8] p-[1px] shadow-sm sm:h-8 sm:w-5',
            index > 0 && '-ml-2.5 sm:-ml-3',
          )}
        >
          <OwlCardBackSvg compact className="rounded-[2px]" />
        </div>
      ))}
    </div>
  );
}

interface OpponentCardProps {
  player: UnoPlayerView;
  participant?: ParticipantView;
  reaction?: RoomReactionEvent;
  compact: boolean;
  canCatch: boolean;
  onCatchUno: (targetPlayerId: string) => void;
}

function OpponentCard({
  player,
  participant,
  reaction,
  compact,
  canCatch,
  onCatchUno,
}: OpponentCardProps): JSX.Element {
  const isActive = player.isActiveTurn && !player.isRemoved;
  const showUnoBadge = !player.isRemoved && player.cardCount === 1 && player.calledUno;
  const showCatchButton = !player.isRemoved && player.canBeCaught;

  return (
    <div
      className={cn(
        'relative flex shrink-0 flex-col items-center rounded-2xl border px-2 py-1 transition-all sm:px-2.5 sm:py-1.5',
        isActive
          ? 'border-[#C45D3E] bg-[#FFFDF8]/95 shadow-[0_0_0_2px_rgba(196,93,62,0.25)]'
          : 'border-[#E2D6C1]/90 bg-[#FFFDF8]/75',
        player.isRemoved && 'opacity-65',
      )}
    >
      <div className="flex items-center gap-1.5">
        <AvatarBadge
          nickname={player.nickname}
          avatarSeed={participant?.avatarSeed ?? player.avatarSeed ?? player.id}
          isOnline={participant?.isConnected ?? true}
          size={compact ? 'sm' : 'md'}
        />
        <MiniCardFan count={player.cardCount} />
      </div>

      <div className="mt-1 flex items-center gap-1">
        <span className="max-w-[68px] truncate text-[11px] font-semibold text-[#3A2C20] sm:max-w-[88px] sm:text-xs">
          {player.nickname}
        </span>
        <span
          aria-label={`Карт у гравця: ${player.cardCount}`}
          className="inline-flex items-center gap-0.5 rounded-full bg-[#3A2C20] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#FFFDF8]"
        >
          {player.cardCount}
        </span>
        {showUnoBadge && (
          <span className="rounded-full bg-[#DFA428] px-1.5 py-0.5 text-[9px] font-extrabold leading-none tracking-wide text-[#3A2C20] shadow-sm">
            UNO!
          </span>
        )}
        {player.isRemoved && (
          <span className="rounded-full bg-[#E2D6C1]/90 px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#7A6A58]">
            Вибув
          </span>
        )}
      </div>

      {showCatchButton && (
        <button
          type="button"
          disabled={!canCatch}
          onClick={() => onCatchUno(player.id)}
          className={cn(
            'mt-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold text-[#FFFDF8] shadow-sm transition active:scale-95',
            canCatch
              ? 'animate-pulse bg-[#C45D3E] hover:bg-[#AE4E31]'
              : 'cursor-not-allowed bg-[#C45D3E]/50',
          )}
        >
          Спіймати +2
        </button>
      )}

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
    </div>
  );
}

export function UnoOpponentStrip({
  opponents,
  participantsById,
  activeReactions,
  catchablePlayerIds,
  isInteractive,
  onCatchUno,
}: UnoOpponentStripProps): JSX.Element {
  const compact = opponents.length >= 3;

  return (
    <div
      aria-label="Суперники за столом"
      className="flex w-full shrink-0 overflow-x-auto px-2 pb-1 pt-1.5 sm:px-4 sm:pt-2"
    >
      <div className="mx-auto flex items-start gap-2 sm:gap-3">
        {opponents.map((player) => (
          <OpponentCard
            key={player.id}
            player={player}
            participant={participantsById[player.id]}
            reaction={activeReactions[player.id]}
            compact={compact}
            canCatch={isInteractive && catchablePlayerIds.has(player.id)}
            onCatchUno={onCatchUno}
          />
        ))}
      </div>
    </div>
  );
}
