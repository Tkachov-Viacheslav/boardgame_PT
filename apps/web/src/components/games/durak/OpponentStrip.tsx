'use client';

import type {
  DurakPlayerView,
  ParticipantView,
  RoomReactionEvent,
} from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { OwlCardBackSvg } from './OwlCardBackSvg';

export interface OpponentStripProps {
  opponents: DurakPlayerView[];
  participantsById: Record<string, ParticipantView>;
  activeReactions: Record<string, RoomReactionEvent>;
  teamMode?: boolean;
}

const MAX_MINI_BACKS = 7;

function getRoleChip(player: DurakPlayerView): { label: string; tone: string } | null {
  if (player.isRemoved) {
    return { label: 'Вибув', tone: 'bg-[#E2D6C1]/80 text-[#7A6A58]' };
  }
  if (player.isOut) {
    return { label: 'Вийшов', tone: 'bg-[#56704F]/18 text-[#3E5538]' };
  }
  if (player.isDefender) {
    return { label: 'Захист', tone: 'bg-[#C45D3E]/16 text-[#A3462B]' };
  }
  if (player.isAttacker) {
    return { label: 'Атака', tone: 'bg-[#56704F]/16 text-[#3E5538]' };
  }
  return null;
}

interface MiniCardFanProps {
  count: number;
}

function MiniCardFan({ count }: MiniCardFanProps): JSX.Element {
  const visible = Math.min(count, MAX_MINI_BACKS);
  if (visible <= 0) {
    return <div className="h-7 w-4 sm:h-9" />;
  }

  return (
    <div className="flex items-center pl-1" aria-hidden="true">
      {Array.from({ length: visible }).map((_, index) => (
        <div
          key={index}
          className={cn(
            'h-7 w-5 overflow-hidden rounded-[3px] border border-[#FFFDF8] bg-[#FFFDF8] p-[1px] shadow-sm sm:h-9 sm:w-6',
            index > 0 && '-ml-3 sm:-ml-3.5',
          )}
        >
          <OwlCardBackSvg compact className="rounded-[2px]" />
        </div>
      ))}
    </div>
  );
}

interface OpponentCardProps {
  player: DurakPlayerView;
  participant?: ParticipantView;
  reaction?: RoomReactionEvent;
  compact: boolean;
  teamMode: boolean;
}

function OpponentCard({
  player,
  participant,
  reaction,
  compact,
  teamMode,
}: OpponentCardProps): JSX.Element {
  const roleChip = getRoleChip(player);
  const isActive = player.isActiveTurn && !player.isOut && !player.isRemoved;
  const teamTag =
    teamMode && player.teamIndex !== null
      ? player.teamIndex === 0
        ? { label: 'Команда 1', tone: 'bg-[#56704F]/15 text-[#3E5538] border border-[#56704F]/25' }
        : { label: 'Команда 2', tone: 'bg-[#C45D3E]/15 text-[#A3462B] border border-[#C45D3E]/25' }
      : null;

  return (
    <div
      className={cn(
        'relative flex shrink-0 flex-col items-center rounded-2xl border px-2 py-1 transition-all sm:px-2.5 sm:py-1.5',
        isActive
          ? 'border-[#C45D3E] bg-[#FFFDF8]/95 shadow-[0_0_0_2px_rgba(196,93,62,0.22)]'
          : 'border-[#E2D6C1]/90 bg-[#FFFDF8]/75',
        (player.isOut || player.isRemoved) && 'opacity-70',
      )}
    >
      <div className="flex items-center gap-1.5 sm:gap-2">
        <AvatarBadge
          nickname={player.nickname}
          avatarSeed={participant?.avatarSeed ?? player.id}
          isOnline={participant?.isConnected ?? true}
          size={compact ? 'sm' : 'md'}
        />
        <MiniCardFan count={player.cardCount} />
      </div>

      <div className="mt-1 flex items-center gap-1.5">
        <span className="max-w-[72px] truncate text-[11px] font-semibold text-[#3A2C20] sm:max-w-[96px] sm:text-xs">
          {player.nickname}
        </span>
        <span
          aria-label={`Карт у гравця: ${player.cardCount}`}
          className="inline-flex items-center gap-1 rounded-full bg-[#3A2C20] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#FFFDF8]"
        >
          <span aria-hidden="true" className="inline-block h-2 w-1.5 rounded-[1px] bg-[#FFFDF8]/90" />
          {player.cardCount}
        </span>
        {roleChip && (
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none sm:text-[10px]',
              roleChip.tone,
            )}
          >
            {roleChip.label}
          </span>
        )}
        {teamTag && (
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none sm:text-[10px]',
              teamTag.tone,
            )}
          >
            {teamTag.label}
          </span>
        )}
      </div>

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

export function OpponentStrip({
  opponents,
  participantsById,
  activeReactions,
  teamMode = false,
}: OpponentStripProps): JSX.Element {
  const compact = opponents.length >= 3;

  return (
    <div
      aria-label="Суперники за столом"
      className="flex w-full shrink-0 items-start justify-center gap-2 overflow-x-auto px-2 pb-1 pt-1 sm:gap-3.5 sm:px-4"
    >
      {opponents.map((player) => (
        <OpponentCard
          key={player.id}
          player={player}
          participant={participantsById[player.id]}
          reaction={activeReactions[player.id]}
          compact={compact}
          teamMode={teamMode}
        />
      ))}
    </div>
  );
}
