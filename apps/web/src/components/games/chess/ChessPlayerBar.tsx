'use client';

import type {
  ChessColor,
  ChessPieceType,
  ChessPlayerSummary,
  RoomReactionEvent,
} from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { ChessPieceSvg } from './ChessPieceSvg';

export interface ChessPlayerBarProps {
  player: ChessPlayerSummary;
  isActiveTurn: boolean;
  isOnline: boolean;
  isMe: boolean;
  position: 'top' | 'bottom';
  reaction?: RoomReactionEvent;
}

const PIECE_SORT_ORDER: Readonly<Record<ChessPieceType, number>> = {
  queen: 0,
  rook: 1,
  bishop: 2,
  knight: 3,
  pawn: 4,
  king: 5,
};

function PieceColorChip({ color }: { color: ChessColor }): JSX.Element {
  const isWhite = color === 'white';
  return (
    <span
      aria-label={isWhite ? 'Білі фігури' : 'Чорні фігури'}
      title={isWhite ? 'Білі' : 'Чорні'}
      className={cn(
        'inline-block h-3.5 w-3.5 shrink-0 rounded-full border shadow-sm',
        isWhite
          ? 'border-[#3A2C20]/60 bg-[#FFFDF8]'
          : 'border-[#1E150E] bg-[#3A2C20]',
      )}
    />
  );
}

function CapturedPiecesTray({
  pieces,
  ownerColor,
  materialAdvantage,
}: {
  pieces: ChessPieceType[];
  ownerColor: ChessColor;
  materialAdvantage: number;
}): JSX.Element | null {
  if (pieces.length === 0 && materialAdvantage <= 0) {
    return null;
  }

  const capturedColor: ChessColor = ownerColor === 'white' ? 'black' : 'white';
  const sorted = [...pieces].sort(
    (a, b) => PIECE_SORT_ORDER[a] - PIECE_SORT_ORDER[b],
  );

  return (
    <div className="flex items-center gap-1 border-l border-borderWarm pl-2">
      {sorted.length > 0 && (
        <div
          aria-label={`Взяті фігури: ${sorted.length}`}
          className="flex max-w-[108px] items-center -space-x-1.5 overflow-hidden sm:max-w-[152px]"
        >
          {sorted.map((pieceType, idx) => (
            <ChessPieceSvg
              key={`${pieceType}-${idx}`}
              type={pieceType}
              color={capturedColor}
              className="h-4 w-4 shrink-0"
            />
          ))}
        </div>
      )}
      {materialAdvantage > 0 && (
        <span
          aria-label={`Матеріальна перевага плюс ${materialAdvantage}`}
          className="rounded-full bg-olive/15 px-1.5 py-0.5 text-[11px] font-bold leading-none text-olive"
        >
          +{materialAdvantage}
        </span>
      )}
    </div>
  );
}

function ReactionBubble({
  reaction,
  position,
}: {
  reaction?: RoomReactionEvent;
  position: 'top' | 'bottom';
}): JSX.Element {
  return (
    <AnimatePresence>
      {reaction && (
        <motion.div
          key={reaction.id}
          initial={{ opacity: 0, scale: 0.65, y: position === 'top' ? 6 : -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.7, y: position === 'top' ? -6 : 6 }}
          transition={{ type: 'spring', stiffness: 460, damping: 26 }}
          aria-label={`Реакція ${reaction.emoji}`}
          className={cn(
            'pointer-events-none absolute -right-12 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-borderWarm bg-surface text-xl shadow-[0_8px_18px_-6px_rgba(58,44,32,0.28)] sm:-right-14',
            position === 'top' ? '-top-1' : '-bottom-1',
          )}
        >
          <span>{reaction.emoji}</span>
          <span
            aria-hidden="true"
            className="absolute -left-1 bottom-2 h-2.5 w-2.5 rotate-45 border-b border-l border-borderWarm bg-surface"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ChessPlayerBar({
  player,
  isActiveTurn,
  isOnline,
  isMe,
  position,
  reaction,
}: ChessPlayerBarProps): JSX.Element {
  return (
    <div className="relative flex max-w-full items-center justify-center">
      <div
        className={cn(
          'flex max-w-full items-center gap-2 rounded-full border bg-surface/95 px-2.5 py-1.5 shadow-[0_6px_18px_-8px_rgba(58,44,32,0.22)] transition-all sm:gap-3 sm:px-4',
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

        <div className="flex min-w-0 items-center gap-1.5">
          <PieceColorChip color={player.color} />
          <span className="max-w-[96px] truncate text-sm font-semibold text-textPrimary sm:max-w-[156px]">
            {player.nickname}
          </span>
          {isMe && (
            <span className="rounded-full bg-table px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-textMuted">
              Ви
            </span>
          )}
        </div>

        <CapturedPiecesTray
          pieces={player.capturedPieces}
          ownerColor={player.color}
          materialAdvantage={player.materialAdvantage}
        />
      </div>

      <ReactionBubble reaction={reaction} position={position} />
    </div>
  );
}
