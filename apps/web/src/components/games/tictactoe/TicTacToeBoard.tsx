'use client';

import type { TicTacToeCell, TicTacToeCoord, TicTacToeMark } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface TicTacToeBoardProps {
  board: TicTacToeCell[][];
  boardSize: number;
  lastMove: TicTacToeCoord | null;
  winningLine: TicTacToeCoord[];
  canInteract: boolean;
  myMark: TicTacToeMark | null;
  onCellClick: (row: number, col: number) => void;
}

function coordKey(row: number, col: number): string {
  return `${row}:${col}`;
}

function MarkGlyph({
  mark,
  isGomoku,
  isGhost = false,
}: {
  mark: TicTacToeMark;
  isGomoku: boolean;
  isGhost?: boolean;
}): React.JSX.Element {
  const strokeWidth = isGomoku ? 3.2 : 2.8;
  if (mark === 'X') {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={cn(
          isGomoku ? 'h-[78%] w-[78%]' : 'h-[62%] w-[62%]',
          isGhost ? 'text-terracotta/35' : 'text-terracotta drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)]',
        )}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      >
        <line x1="5" y1="5" x2="19" y2="19" />
        <line x1="19" y1="5" x2="5" y2="19" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn(
        isGomoku ? 'h-[76%] w-[76%]' : 'h-[62%] w-[62%]',
        isGhost ? 'text-olive/35' : 'text-olive drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)]',
      )}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
    >
      <circle cx="12" cy="12" r="7.5" />
    </svg>
  );
}

export function TicTacToeBoard({
  board,
  boardSize,
  lastMove,
  winningLine,
  canInteract,
  myMark,
  onCellClick,
}: TicTacToeBoardProps): React.JSX.Element {
  const isGomoku = boardSize > 3;
  const winKeys = new Set(winningLine.map((c) => coordKey(c.row, c.col)));
  const lastKey = lastMove ? coordKey(lastMove.row, lastMove.col) : null;
  const centerIdx = Math.floor(boardSize / 2);

  return (
    <div
      role="grid"
      aria-label={`Поле Хрестики-нулики ${boardSize} на ${boardSize}`}
      className={cn(
        'mx-auto w-full select-none rounded-2xl border-2 border-borderWarm bg-table shadow-[0_16px_36px_-18px_rgba(58,44,32,0.35)] dark:shadow-[0_16px_36px_-18px_rgba(0,0,0,0.65)]',
        isGomoku ? 'max-w-[540px] p-1.5 sm:p-2.5' : 'max-w-[360px] p-2.5 sm:p-3.5',
      )}
    >
      <div
        className={cn('grid w-full', isGomoku ? 'gap-[2px]' : 'gap-2 sm:gap-2.5')}
        style={{
          gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
        }}
      >
        {board.map((rowArr, row) =>
          rowArr.map((cell, col) => {
            const key = coordKey(row, col);
            const isWin = winKeys.has(key);
            const isLast = lastKey === key;
            const isEmpty = cell === null;
            const clickable = canInteract && isEmpty;
            const isCenterStar = isGomoku && isEmpty && row === centerIdx && col === centerIdx;

            return (
              <button
                key={key}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onCellClick(row, col)}
                aria-label={`Рядок ${row + 1}, стовпець ${col + 1}${cell ? `, ${cell}` : ', вільно'}`}
                className={cn(
                  'group relative flex aspect-square items-center justify-center border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
                  isGomoku ? 'rounded-[3px]' : 'rounded-xl',
                  isWin
                    ? 'border-olive bg-olive/20 ring-2 ring-olive/70 dark:bg-olive/30'
                    : isLast
                      ? 'border-terracotta/55 bg-surface ring-1 ring-terracotta/45'
                      : 'border-borderWarm/80 bg-surface',
                  clickable && 'cursor-pointer hover:bg-canvas active:scale-[0.97]',
                )}
              >
                {isCenterStar && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-textMuted/45"
                  />
                )}
                {cell ? (
                  <span className={cn('flex h-full w-full items-center justify-center', isLast && 'animate-piece-land')}>
                    <MarkGlyph mark={cell} isGomoku={isGomoku} />
                  </span>
                ) : (
                  clickable && myMark && (
                    <span className="pointer-events-none flex h-full w-full items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
                      <MarkGlyph mark={myMark} isGomoku={isGomoku} isGhost />
                    </span>
                  )
                )}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
