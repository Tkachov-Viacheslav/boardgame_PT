'use client';

import {
  BOARD_SIZE,
  isDarkSquare,
  type CheckersBoard as CheckersBoardGrid,
  type CheckersLastMove,
  type CheckersPiece,
  type CheckersPos,
} from '@boardgame/shared';
import { AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/cn';
import { CheckersPieceDisc } from './CheckersPieceDisc';

export interface CheckersBoardProps {
  board: CheckersBoardGrid;
  isFlipped: boolean;
  selectedPos: CheckersPos | null;
  movableKeys: ReadonlySet<string>;
  targetKeys: ReadonlySet<string>;
  pendingCapturedKeys: ReadonlySet<string>;
  lastMove: CheckersLastMove | null;
  hasMandatoryCapture: boolean;
  canInteract: boolean;
  onSquareTap: (pos: CheckersPos) => void;
}

const INDICES = Array.from({ length: BOARD_SIZE }, (_, idx) => idx);
const REVERSED_INDICES = [...INDICES].reverse();

export function posKey(pos: CheckersPos): string {
  return `${pos.row}:${pos.col}`;
}

interface BoardSquareProps {
  pos: CheckersPos;
  piece: CheckersPiece | null;
  isSelected: boolean;
  isMovable: boolean;
  isTarget: boolean;
  isPendingCaptured: boolean;
  isLastMoveSquare: boolean;
  hasMandatoryCapture: boolean;
  canInteract: boolean;
  onTap: (pos: CheckersPos) => void;
}

function BoardSquare({
  pos,
  piece,
  isSelected,
  isMovable,
  isTarget,
  isPendingCaptured,
  isLastMoveSquare,
  hasMandatoryCapture,
  canInteract,
  onTap,
}: BoardSquareProps): React.JSX.Element {
  const dark = isDarkSquare(pos);
  const interactive = canInteract && (isMovable || isTarget || isSelected);

  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={() => onTap(pos)}
      aria-label={`Клітинка ${pos.row + 1}-${pos.col + 1}${isTarget ? ', доступний хід' : ''}`}
      className={cn(
        'group relative flex aspect-square w-full items-center justify-center p-0 focus:outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-terracotta',
        dark ? 'bg-boardDark' : 'bg-boardLight',
        interactive ? 'cursor-pointer' : 'cursor-default',
      )}
    >
      {dark && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,238,214,0.06)_0%,rgba(44,27,15,0.12)_100%)]"
        />
      )}

      {isLastMoveSquare && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-olive/25 ring-1 ring-inset ring-olive/45"
        />
      )}

      <AnimatePresence mode="popLayout">
        {piece && (
          <CheckersPieceDisc
            key={`${pos.row}-${pos.col}-${piece.color}-${piece.isKing ? 'k' : 'm'}`}
            piece={piece}
            isSelected={isSelected}
            isMovable={canInteract && isMovable}
            isMandatoryCapture={hasMandatoryCapture}
            isPendingCaptured={isPendingCaptured}
          />
        )}
      </AnimatePresence>

      {isTarget && (
        <span
          aria-hidden="true"
          className="pointer-events-none relative z-20 flex h-full w-full items-center justify-center"
        >
          <span className="h-[34%] w-[34%] rounded-full bg-olive shadow-[0_2px_6px_rgba(40,56,35,0.45)] ring-2 ring-boardLight/70 transition-transform duration-150 group-hover:scale-125 group-active:scale-110" />
        </span>
      )}
    </button>
  );
}

export function CheckersBoard({
  board,
  isFlipped,
  selectedPos,
  movableKeys,
  targetKeys,
  pendingCapturedKeys,
  lastMove,
  hasMandatoryCapture,
  canInteract,
  onSquareTap,
}: CheckersBoardProps): React.JSX.Element {
  const rowOrder = isFlipped ? REVERSED_INDICES : INDICES;
  const colOrder = isFlipped ? REVERSED_INDICES : INDICES;
  const selectedKey = selectedPos ? posKey(selectedPos) : null;
  const lastFromKey = lastMove ? posKey(lastMove.from) : null;
  const lastToKey = lastMove ? posKey(lastMove.to) : null;

  return (
    <div
      className="aspect-square w-[min(96vw,calc(100dvh-185px),560px)] shrink-0 rounded-2xl border border-[#7A5739] bg-[linear-gradient(145deg,#C49C71_0%,#9E7650_48%,#86603F_100%)] p-1.5 shadow-[0_18px_36px_-14px_rgba(58,40,24,0.42),inset_0_1px_1px_rgba(255,244,225,0.45)] dark:border-[#4B3624] dark:bg-[linear-gradient(145deg,#7A583B_0%,#5B4029_48%,#47311E_100%)] dark:shadow-[0_18px_36px_-14px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,236,210,0.18)] sm:w-[min(100%,calc(100dvh-220px))] sm:max-w-[600px] sm:p-3"
      role="grid"
      aria-label="Шашкова дошка 8 на 8"
    >
      <div className="grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-[10px] border-2 border-[#5D4029] shadow-[inset_0_2px_8px_rgba(38,24,13,0.38)] dark:border-[#372415]">
        {rowOrder.map((row) =>
          colOrder.map((col) => {
            const pos: CheckersPos = { row, col };
            const key = posKey(pos);
            return (
              <BoardSquare
                key={key}
                pos={pos}
                piece={board[row]?.[col] ?? null}
                isSelected={selectedKey === key}
                isMovable={movableKeys.has(key)}
                isTarget={targetKeys.has(key)}
                isPendingCaptured={pendingCapturedKeys.has(key)}
                isLastMoveSquare={lastFromKey === key || lastToKey === key}
                hasMandatoryCapture={hasMandatoryCapture}
                canInteract={canInteract}
                onTap={onSquareTap}
              />
            );
          }),
        )}
      </div>
    </div>
  );
}
