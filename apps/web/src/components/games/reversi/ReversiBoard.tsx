'use client';

import { useMemo, useState } from 'react';
import {
  REVERSI_BOARD_SIZE,
  type ReversiCell,
  type ReversiColor,
  type ReversiLastMove,
  type ReversiLegalMove,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { ReversiDisc } from './ReversiDisc';

export interface ReversiBoardProps {
  board: ReversiCell[][];
  legalMoves: readonly ReversiLegalMove[];
  lastMove: ReversiLastMove | null;
  myColor: ReversiColor | null;
  canInteract: boolean;
  onCellClick: (row: number, col: number) => void;
}

const INDICES = Array.from({ length: REVERSI_BOARD_SIZE }, (_, idx) => idx);
const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

function coordKey(row: number, col: number): string {
  return `${row}:${col}`;
}

interface BoardCellProps {
  row: number;
  col: number;
  cell: ReversiCell;
  legalMove: ReversiLegalMove | undefined;
  myColor: ReversiColor | null;
  canInteract: boolean;
  isLastPlaced: boolean;
  flippedIndex: number;
  isPreviewFlipped: boolean;
  isHovered: boolean;
  onHover: (key: string | null) => void;
  onClick: (row: number, col: number) => void;
}

function ReversiSquare({
  row,
  col,
  cell,
  legalMove,
  myColor,
  canInteract,
  isLastPlaced,
  flippedIndex,
  isPreviewFlipped,
  isHovered,
  onHover,
  onClick,
}: BoardCellProps): React.JSX.Element {
  const key = coordKey(row, col);
  const interactive = canInteract && legalMove !== undefined;
  const label = `${COL_LABELS[col]}${row + 1}`;
  const isCorner = (row === 0 || row === 7) && (col === 0 || col === 7);

  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={() => onClick(row, col)}
      onMouseEnter={() => {
        if (interactive) onHover(key);
      }}
      onMouseLeave={() => {
        if (isHovered) onHover(null);
      }}
      onFocus={() => {
        if (interactive) onHover(key);
      }}
      onBlur={() => {
        if (isHovered) onHover(null);
      }}
      aria-label={`Клітинка ${label}${
        cell === 'black'
          ? ', чорна фішка'
          : cell === 'white'
            ? ', біла фішка'
            : interactive
              ? `, доступний хід (+${legalMove.flipped.length})`
              : ''
      }`}
      className={cn(
        'group relative flex aspect-square w-full items-center justify-center border-[0.5px] border-[#1A4730]/75 p-0 transition-colors focus:outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-amber-300 dark:border-[#123322]/85',
        (row + col) % 2 === 0
          ? 'bg-[#2C6B49] dark:bg-[#23563B]'
          : 'bg-[#276141] dark:bg-[#1E4D34]',
        interactive && 'cursor-pointer hover:bg-[#347D55] dark:hover:bg-[#2B6847]',
        !interactive && 'cursor-default',
      )}
    >
      {isLastPlaced && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-amber-300/18 ring-1 ring-inset ring-amber-200/45"
        />
      )}

      {cell && (
        <ReversiDisc
          key={`${key}-${cell}`}
          color={cell}
          isLastPlaced={isLastPlaced}
          isJustFlipped={flippedIndex >= 0}
          isPreviewFlipped={isPreviewFlipped}
          flipDelayIndex={flippedIndex >= 0 ? flippedIndex : 0}
        />
      )}

      {interactive && !cell && (
        <span
          aria-hidden="true"
          className="pointer-events-none relative z-10 flex h-full w-full items-center justify-center"
        >
          <span
            className={cn(
              'flex items-center justify-center rounded-full text-[10px] font-bold transition-all duration-150 sm:text-xs',
              isHovered
                ? myColor === 'white'
                  ? 'h-[66%] w-[66%] border border-[#DFD0B7]/80 bg-[#F6EFE2]/80 text-[#2C241E] shadow-sm'
                  : 'h-[66%] w-[66%] border border-white/25 bg-[#1C1A18]/80 text-[#F6EFE2] shadow-sm'
                : isCorner
                  ? 'h-[34%] w-[34%] bg-amber-200/75 ring-2 ring-amber-200/40 group-hover:scale-125'
                  : 'h-[28%] w-[28%] bg-[#E9F5EC]/45 ring-1 ring-[#E9F5EC]/35 group-hover:scale-125',
            )}
          >
            {isHovered ? `+${legalMove.flipped.length}` : ''}
          </span>
        </span>
      )}
    </button>
  );
}

export function ReversiBoard({
  board,
  legalMoves,
  lastMove,
  myColor,
  canInteract,
  onCellClick,
}: ReversiBoardProps): React.JSX.Element {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const legalMap = useMemo(() => {
    const map = new Map<string, ReversiLegalMove>();
    for (const move of legalMoves) {
      map.set(coordKey(move.row, move.col), move);
    }
    return map;
  }, [legalMoves]);

  const lastFlippedIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    lastMove?.flipped.forEach((coord, idx) => {
      map.set(coordKey(coord.row, coord.col), idx);
    });
    return map;
  }, [lastMove]);

  const previewFlippedKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!canInteract || !hoveredKey) return keys;
    const hoveredMove = legalMap.get(hoveredKey);
    if (!hoveredMove) return keys;
    for (const coord of hoveredMove.flipped) {
      keys.add(coordKey(coord.row, coord.col));
    }
    return keys;
  }, [canInteract, hoveredKey, legalMap]);

  const lastPlacedKey = lastMove ? coordKey(lastMove.row, lastMove.col) : null;

  return (
    <div
      className="aspect-square w-[min(95vw,calc(100dvh-205px),540px)] shrink-0 rounded-2xl border border-[#7A5739] bg-[linear-gradient(145deg,#C49C71_0%,#9E7650_48%,#86603F_100%)] p-2 shadow-[0_18px_36px_-14px_rgba(32,48,34,0.45),inset_0_1px_1px_rgba(255,244,225,0.45)] dark:border-[#4B3624] dark:bg-[linear-gradient(145deg,#7A583B_0%,#5B4029_48%,#47311E_100%)] dark:shadow-[0_18px_36px_-14px_rgba(0,0,0,0.72),inset_0_1px_1px_rgba(255,236,210,0.18)] sm:w-[min(100%,calc(100dvh-235px))] sm:max-w-[580px] sm:p-3.5"
      role="grid"
      aria-label="Дошка Реверсі 8 на 8"
      onMouseLeave={() => setHoveredKey(null)}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[10px] border-2 border-[#163D29] shadow-[inset_0_2px_10px_rgba(9,28,17,0.45)] dark:border-[#0F2B1C]">
        <div className="grid h-full w-full grid-cols-8 grid-rows-8">
          {INDICES.map((row) =>
            INDICES.map((col) => {
              const key = coordKey(row, col);
              return (
                <ReversiSquare
                  key={key}
                  row={row}
                  col={col}
                  cell={board[row]?.[col] ?? null}
                  legalMove={legalMap.get(key)}
                  myColor={myColor}
                  canInteract={canInteract}
                  isLastPlaced={lastPlacedKey === key}
                  flippedIndex={lastFlippedIndexMap.get(key) ?? -1}
                  isPreviewFlipped={previewFlippedKeys.has(key)}
                  isHovered={hoveredKey === key}
                  onHover={setHoveredKey}
                  onClick={onCellClick}
                />
              );
            }),
          )}
        </div>

        {/* Класичні 4 крапки-орієнтири Отелло на перетинах (2,2), (2,6), (6,2), (6,6) */}
        {[
          'left-[25%] top-[25%]',
          'left-[75%] top-[25%]',
          'left-[25%] top-[75%]',
          'left-[75%] top-[75%]',
        ].map((posClass) => (
          <span
            key={posClass}
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute z-20 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#133824]/85 dark:bg-[#0D2719]',
              posClass,
            )}
          />
        ))}
      </div>
    </div>
  );
}
