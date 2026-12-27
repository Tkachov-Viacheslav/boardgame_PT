'use client';

import { useMemo } from 'react';
import {
  CORNERS_BOARD_SIZE,
  isBlackHomeCell,
  isWhiteHomeCell,
  type CornersCell,
  type CornersColor,
  type CornersCoord,
  type CornersLastMove,
  type CornersLegalMove,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface CornersBoardProps {
  board: readonly (readonly CornersCell[])[];
  legalMoves: readonly CornersLegalMove[];
  lastMove: CornersLastMove | null;
  selectedCoord: CornersCoord | null;
  myColor: CornersColor | null;
  canInteract: boolean;
  onCellClick: (row: number, col: number) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function coordKey(row: number, col: number): string {
  return `${row}:${col}`;
}

export function CornersBoard({
  board,
  legalMoves,
  lastMove,
  selectedCoord,
  myColor,
  canInteract,
  onCellClick,
}: CornersBoardProps): React.JSX.Element {
  const flipped = myColor === 'black';

  const movableFromSet = useMemo(() => {
    const set = new Set<string>();
    if (!canInteract) return set;
    for (const move of legalMoves) {
      set.add(coordKey(move.from.row, move.from.col));
    }
    return set;
  }, [canInteract, legalMoves]);

  const targetMoveMap = useMemo(() => {
    const map = new Map<string, CornersLegalMove>();
    if (!canInteract || !selectedCoord) return map;
    for (const move of legalMoves) {
      if (move.from.row === selectedCoord.row && move.from.col === selectedCoord.col) {
        map.set(coordKey(move.to.row, move.to.col), move);
      }
    }
    return map;
  }, [canInteract, legalMoves, selectedCoord]);

  const lastPathSet = useMemo(() => {
    const set = new Set<string>();
    if (!lastMove) return set;
    for (const step of lastMove.path) {
      set.add(coordKey(step.row, step.col));
    }
    return set;
  }, [lastMove]);

  const displayIndices = useMemo(() => {
    const indices = Array.from({ length: CORNERS_BOARD_SIZE }, (_, i) => i);
    return flipped ? [...indices].reverse() : indices;
  }, [flipped]);

  return (
    <div className="relative flex items-center justify-center">
      <div className="rounded-2xl border-2 border-[#7A5434] bg-[#6B472B] p-2 shadow-[0_14px_34px_-12px_rgba(42,28,16,0.45)] dark:border-[#5D412A] dark:bg-[#49311F] sm:p-3">
        <div
          role="grid"
          aria-label="Дошка Куточки 8 на 8"
          className="grid aspect-square w-[min(88vw,460px)] grid-cols-8 grid-rows-8 overflow-hidden rounded-lg border border-[#5A3B22] sm:w-[min(72vh,500px)]"
        >
          {displayIndices.map((row) =>
            displayIndices.map((col) => {
              const cell = board[row]?.[col] ?? null;
              const isDarkSquare = (row + col) % 2 === 1;
              const key = coordKey(row, col);
              const isSelected =
                selectedCoord?.row === row && selectedCoord?.col === col;
              const targetMove = targetMoveMap.get(key);
              const isMovablePiece = movableFromSet.has(key);
              const isLastFrom = lastMove?.from.row === row && lastMove?.from.col === col;
              const isLastTo = lastMove?.to.row === row && lastMove?.to.col === col;
              const isOnLastPath = !isLastFrom && !isLastTo && lastPathSet.has(key);

              const inWhiteCorner = isWhiteHomeCell(row, col);
              const inBlackCorner = isBlackHomeCell(row, col);

              const rankLabel = String(CORNERS_BOARD_SIZE - row);
              const fileLabel = FILES[col] ?? '';
              const showRank = flipped ? col === CORNERS_BOARD_SIZE - 1 : col === 0;
              const showFile = flipped ? row === 0 : row === CORNERS_BOARD_SIZE - 1;

              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  aria-label={`${fileLabel}${rankLabel}`}
                  onClick={() => onCellClick(row, col)}
                  className={cn(
                    'relative flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-terracotta',
                    isDarkSquare ? 'bg-boardDark' : 'bg-boardLight',
                    inWhiteCorner && 'shadow-[inset_0_0_0_1px_rgba(246,239,226,0.35)]',
                    inBlackCorner && 'shadow-[inset_0_0_0_1px_rgba(45,36,30,0.35)]',
                    (isLastFrom || isLastTo) && 'after:pointer-events-none after:absolute after:inset-0 after:bg-amber-400/25',
                    isSelected && 'ring-2 ring-inset ring-terracotta bg-terracotta/25',
                    (isMovablePiece || targetMove) && 'cursor-pointer',
                  )}
                >
                  {/* Легкий маркер кутової зони */}
                  {(inWhiteCorner || inBlackCorner) && !cell && !targetMove && (
                    <span
                      className={cn(
                        'pointer-events-none h-1.5 w-1.5 rounded-full opacity-35',
                        inWhiteCorner ? 'bg-[#F6EFE2]' : 'bg-[#2D241E]',
                      )}
                    />
                  )}

                  {/* Проміжна точка останнього ланцюгового стрибка */}
                  {isOnLastPath && !cell && !targetMove && (
                    <span className="pointer-events-none h-2 w-2 rounded-full bg-amber-400/75" />
                  )}

                  {/* Координати */}
                  {showRank && (
                    <span
                      className={cn(
                        'pointer-events-none absolute left-0.5 top-0.5 text-[9px] font-bold leading-none opacity-65 sm:text-[10px]',
                        isDarkSquare ? 'text-boardLight' : 'text-boardDark',
                      )}
                    >
                      {rankLabel}
                    </span>
                  )}
                  {showFile && (
                    <span
                      className={cn(
                        'pointer-events-none absolute bottom-0.5 right-0.5 text-[9px] font-bold leading-none opacity-65 sm:text-[10px]',
                        isDarkSquare ? 'text-boardLight' : 'text-boardDark',
                      )}
                    >
                      {fileLabel}
                    </span>
                  )}

                  {/* Фішка */}
                  {cell && (
                    <span
                      className={cn(
                        'relative z-10 h-[76%] w-[76%] rounded-full border-2 transition-transform duration-150',
                        cell === 'white'
                          ? 'border-[#C5AD8C] bg-gradient-to-br from-[#FFFDF7] via-[#F4EBD9] to-[#DECBA9] shadow-[0_3px_6px_rgba(38,24,12,0.38),inset_0_1px_2px_rgba(255,255,255,0.9)]'
                          : 'border-[#1E1712] bg-gradient-to-br from-[#4D3D31] via-[#2F241D] to-[#1A130F] shadow-[0_3px_6px_rgba(12,8,4,0.55),inset_0_1px_2px_rgba(255,255,255,0.18)]',
                        isSelected && 'scale-110 ring-2 ring-terracotta ring-offset-1 ring-offset-transparent',
                        !isSelected && isMovablePiece && 'hover:scale-105',
                      )}
                    />
                  )}

                  {/* Підсвітка доступного ходу */}
                  {targetMove && !cell && (
                    <span
                      className={cn(
                        'pointer-events-none z-10 rounded-full transition-transform',
                        targetMove.isJump
                          ? 'h-5 w-5 border-2 border-terracotta bg-terracotta/30 shadow-sm sm:h-6 sm:w-6'
                          : 'h-3.5 w-3.5 bg-terracotta/75 shadow-sm sm:h-4 sm:w-4',
                      )}
                    />
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}
