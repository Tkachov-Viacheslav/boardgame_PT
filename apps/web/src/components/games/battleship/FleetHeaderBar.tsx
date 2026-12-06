'use client';

import type { BattleshipBoardView, RoomReactionEvent } from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { Anchor, CheckCircle2, Clock } from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { TOTAL_FLEET_SHIPS } from './fleetHelpers';

export interface FleetHeaderBarProps {
  boards: readonly [BattleshipBoardView, BattleshipBoardView];
  activePlayerId: string | null;
  myPlayerId: string;
  onlineMap: ReadonlyMap<string, boolean>;
  activeReactions: Record<string, RoomReactionEvent>;
  isPlacementPhase?: boolean;
}

function ReactionPill({ reaction }: { reaction?: RoomReactionEvent }): JSX.Element {
  return (
    <AnimatePresence>
      {reaction && (
        <motion.div
          key={reaction.id}
          initial={{ opacity: 0, scale: 0.65, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.7, y: -6 }}
          transition={{ type: 'spring', stiffness: 460, damping: 26 }}
          aria-label={`Реакція ${reaction.emoji}`}
          className="pointer-events-none absolute -top-2 right-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-borderWarm bg-surface text-base shadow-[0_8px_18px_-6px_rgba(58,44,32,0.28)]"
        >
          <span>{reaction.emoji}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface PlayerFleetCardProps {
  board: BattleshipBoardView;
  isActiveTurn: boolean;
  isMe: boolean;
  isOnline: boolean;
  isPlacementPhase: boolean;
  reaction?: RoomReactionEvent;
}

function PlayerFleetCard({
  board,
  isActiveTurn,
  isMe,
  isOnline,
  isPlacementPhase,
  reaction,
}: PlayerFleetCardProps): JSX.Element {
  return (
    <div
      className={cn(
        'relative flex min-w-0 flex-1 items-center gap-2 rounded-2xl border bg-surface/95 px-2.5 py-1.5 shadow-[0_6px_16px_-10px_rgba(58,44,32,0.24)] transition-all sm:gap-2.5 sm:px-3.5',
        isActiveTurn
          ? 'border-terracotta ring-2 ring-terracotta/25'
          : 'border-borderWarm',
      )}
    >
      <AvatarBadge
        nickname={board.nickname}
        avatarSeed={board.avatarSeed}
        isOnline={isOnline}
        size="sm"
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-textPrimary sm:text-sm">
            {board.nickname}
          </span>
          {isMe && (
            <span className="shrink-0 rounded-full bg-table px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-textMuted">
              Ви
            </span>
          )}
        </div>

        <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-textMuted">
          {isPlacementPhase ? (
            board.ready ? (
              <span className="inline-flex items-center gap-1 text-olive">
                <CheckCircle2 className="h-3 w-3" />
                Готовий
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Розставляє...
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1">
              <Anchor className="h-3 w-3 text-olive" />
              Кораблів: <strong className="text-textPrimary">{board.shipsRemaining}/{TOTAL_FLEET_SHIPS}</strong>
            </span>
          )}
        </div>
      </div>

      <ReactionPill reaction={reaction} />
    </div>
  );
}

export function FleetHeaderBar({
  boards,
  activePlayerId,
  myPlayerId,
  onlineMap,
  activeReactions,
  isPlacementPhase = false,
}: FleetHeaderBarProps): JSX.Element {
  const orderedBoards =
    boards[1].playerId === myPlayerId ? [boards[1], boards[0]] : [boards[0], boards[1]];

  return (
    <div className="mx-auto flex w-full max-w-4xl shrink-0 items-stretch gap-2 sm:gap-3">
      {orderedBoards.map((board) => (
        <PlayerFleetCard
          key={board.playerId}
          board={board}
          isActiveTurn={!isPlacementPhase && activePlayerId === board.playerId}
          isMe={board.playerId === myPlayerId}
          isOnline={onlineMap.get(board.playerId) ?? false}
          isPlacementPhase={isPlacementPhase}
          reaction={activeReactions[board.playerId]}
        />
      ))}
    </div>
  );
}
