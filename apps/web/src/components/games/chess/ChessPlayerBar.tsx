'use client';

import type {
  ChessColor,
  ChessPieceType,
  ChessPlayerSummary,
  ChessVariant,
  RoomReactionEvent,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { ChessPieceIcon } from './ChessPieceIcon';

export interface ChessPlayerBarProps {
  player: ChessPlayerSummary;
  variant: ChessVariant;
  isActiveTurn: boolean;
  isOnline: boolean;
  isMe: boolean;
  position: 'top' | 'bottom';
  reaction?: RoomReactionEvent;
}

const PIECE_SORT_ORDER: Readonly<Record<ChessPieceType, number>> = {
  queen: 0,
  sotnykRook: 1,
  sotnykBishop: 2,
  rook: 3,
  jumper: 4,
  bishop: 5,
  knight: 6,
  pawn: 7,
  king: 8,
};

function PieceColorChip({ color }: { color: ChessColor }): React.JSX.Element {
  const isWhite = color === 'white';
  return (
    <span
      aria-label={isWhite ? 'Білі фігури' : 'Чорні фігури'}
      title={isWhite ? 'Білі' : 'Чорні'}
      className={cn(
        'inline-block h-3.5 w-3.5 shrink-0 rounded-full border shadow-sm',
        isWhite
          ? 'border-[#3A2C20]/60 bg-[#FFFDF8] dark:border-[#A69276] dark:bg-[#E8DEC8]'
          : 'border-[#1E150E] bg-[#3A2C20] dark:border-[#785E49]',
      )}
    />
  );
}

function CapturedPiecesTray({
  pieces,
  ownerColor,
  variant,
  materialAdvantage,
}: {
  pieces: ChessPieceType[];
  ownerColor: ChessColor;
  variant: ChessVariant;
  materialAdvantage: number;
}): React.JSX.Element | null {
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
            <ChessPieceIcon
              key={`${pieceType}-${idx}`}
              type={pieceType}
              color={capturedColor}
              variant={variant}
              sizePx={20}
              sizes="20px"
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

export function ChessPlayerBar({
  player,
  variant,
  isActiveTurn,
  isOnline,
  isMe,
}: ChessPlayerBarProps): React.JSX.Element {
  return (
    <div className="relative flex max-w-full items-center justify-center">
      <div
        className={cn(
          'flex max-w-full items-center gap-2 rounded-full border bg-surface/95 px-2.5 py-1.5 shadow-[0_6px_18px_-8px_rgba(58,44,32,0.22)] transition-all dark:shadow-[0_8px_20px_-8px_rgba(0,0,0,0.65)] sm:gap-3 sm:px-4',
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
          variant={variant}
          materialAdvantage={player.materialAdvantage}
        />
      </div>
    </div>
  );
}
