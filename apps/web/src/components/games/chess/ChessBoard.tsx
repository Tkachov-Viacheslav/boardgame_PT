'use client';

import {
  CHESS_BOARD_SIZE,
  type ChessBoard as ChessBoardGrid,
  type ChessLastMove,
  type ChessLegalMove,
  type ChessPiece,
  type ChessPos,
} from '@boardgame/shared';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';
import { CHESS_PIECE_LABELS, ChessPieceSvg } from './ChessPieceSvg';

export interface ChessBoardProps {
  board: ChessBoardGrid;
  isFlipped: boolean;
  selectedPos: ChessPos | null;
  movableKeys: ReadonlySet<string>;
  targetMoves: ReadonlyMap<string, ChessLegalMove>;
  lastMove: ChessLastMove | null;
  checkedKingKey: string | null;
  canInteract: boolean;
  onSquareTap: (pos: ChessPos) => void;
}

const INDICES = Array.from({ length: CHESS_BOARD_SIZE }, (_, idx) => idx);
const REVERSED_INDICES = [...INDICES].reverse();
const FILE_LABELS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function chessPosKey(pos: ChessPos): string {
  return `${pos.row}:${pos.col}`;
}

function getSquareCoordLabel(pos: ChessPos): string {
  return `${FILE_LABELS[pos.col] ?? ''}${CHESS_BOARD_SIZE - pos.row}`;
}

interface SquareOverlaysProps {
  isDark: boolean;
  isLastMove: boolean;
  isSelected: boolean;
  isCheckedKing: boolean;
  targetMove: ChessLegalMove | undefined;
}

function SquareOverlays({
  isDark,
  isLastMove,
  isSelected,
  isCheckedKing,
  targetMove,
}: SquareOverlaysProps): JSX.Element {
  return (
    <>
      {isDark && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,238,214,0.06)_0%,rgba(44,27,15,0.12)_100%)]"
        />
      )}
      {isLastMove && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#D9A74A]/30 ring-1 ring-inset ring-[#C58E2B]/40"
        />
      )}
      {isCheckedKing && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(210,58,42,0.72)_0%,rgba(196,93,62,0.38)_58%,transparent_88%)] ring-2 ring-inset ring-[#C83E2B]/80"
        />
      )}
      {isSelected && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-terracotta/20 ring-[3px] ring-inset ring-terracotta"
        />
      )}
      {targetMove && !targetMove.isCapture && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <span className="h-[30%] w-[30%] rounded-full bg-[#56704F] shadow-[0_2px_6px_rgba(40,56,35,0.45)] ring-2 ring-[#EFE3CE]/70 transition-transform duration-150 group-hover:scale-125 group-active:scale-110" />
        </span>
      )}
      {targetMove && targetMove.isCapture && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[5%] z-20 rounded-full border-[3.5px] border-terracotta/85 ring-2 ring-[#56704F]/75 transition-transform duration-150 group-hover:scale-105"
        />
      )}
    </>
  );
}

function SquareEdgeLabels({
  pos,
  isDark,
  showRankLabel,
  showFileLabel,
}: {
  pos: ChessPos;
  isDark: boolean;
  showRankLabel: boolean;
  showFileLabel: boolean;
}): JSX.Element {
  const labelColor = isDark ? 'text-[#EFE3CE]/80' : 'text-[#8F6A4A]/85';
  return (
    <>
      {showRankLabel && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute left-0.5 top-0.5 z-10 text-[9px] font-bold leading-none sm:left-1 sm:text-[10px]',
            labelColor,
          )}
        >
          {CHESS_BOARD_SIZE - pos.row}
        </span>
      )}
      {showFileLabel && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute bottom-0.5 right-0.5 z-10 text-[9px] font-bold leading-none sm:right-1 sm:text-[10px]',
            labelColor,
          )}
        >
          {FILE_LABELS[pos.col]}
        </span>
      )}
    </>
  );
}

interface ChessSquareProps {
  pos: ChessPos;
  piece: ChessPiece | null;
  showRankLabel: boolean;
  showFileLabel: boolean;
  isSelected: boolean;
  isMovable: boolean;
  targetMove: ChessLegalMove | undefined;
  isLastMove: boolean;
  isCheckedKing: boolean;
  canInteract: boolean;
  onTap: (pos: ChessPos) => void;
}

function ChessSquare(props: ChessSquareProps): JSX.Element {
  const { pos, piece, isSelected, isMovable, targetMove, canInteract, onTap } = props;
  const isDark = (pos.row + pos.col) % 2 === 1;
  const interactive = canInteract && (isMovable || Boolean(targetMove) || isSelected);
  const pieceDesc = piece ? `, ${CHESS_PIECE_LABELS[piece.type]}` : '';
  const targetDesc = targetMove ? (targetMove.isCapture ? ', взяття' : ', доступний хід') : '';

  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={() => onTap(pos)}
      aria-label={`Клітинка ${getSquareCoordLabel(pos)}${pieceDesc}${targetDesc}`}
      className={cn(
        'group relative flex aspect-square w-full items-center justify-center p-0 focus:outline-none focus-visible:z-30 focus-visible:ring-2 focus-visible:ring-terracotta',
        isDark ? 'bg-[#8F6A4A]' : 'bg-[#EFE3CE]',
        interactive ? 'cursor-pointer' : 'cursor-default',
      )}
    >
      <SquareOverlays
        isDark={isDark}
        isLastMove={props.isLastMove}
        isSelected={isSelected}
        isCheckedKing={props.isCheckedKing}
        targetMove={targetMove}
      />
      <SquareEdgeLabels
        pos={pos}
        isDark={isDark}
        showRankLabel={props.showRankLabel}
        showFileLabel={props.showFileLabel}
      />
      {piece && (
        <motion.div
          key={`${pos.row}-${pos.col}-${piece.color}-${piece.type}`}
          initial={{ scale: 0.88, opacity: 0.7 }}
          animate={{ scale: isSelected ? 1.07 : 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
          className="relative z-10 flex h-[86%] w-[86%] items-center justify-center"
        >
          <ChessPieceSvg type={piece.type} color={piece.color} className="h-full w-full" />
        </motion.div>
      )}
    </button>
  );
}

export function ChessBoard({
  board,
  isFlipped,
  selectedPos,
  movableKeys,
  targetMoves,
  lastMove,
  checkedKingKey,
  canInteract,
  onSquareTap,
}: ChessBoardProps): JSX.Element {
  const rowOrder = isFlipped ? REVERSED_INDICES : INDICES;
  const colOrder = isFlipped ? REVERSED_INDICES : INDICES;
  const selectedKey = selectedPos ? chessPosKey(selectedPos) : null;
  const lastFromKey = lastMove ? chessPosKey(lastMove.from) : null;
  const lastToKey = lastMove ? chessPosKey(lastMove.to) : null;

  return (
    <div
      className="aspect-square w-[min(96vw,calc(100dvh-185px),560px)] shrink-0 rounded-2xl border border-[#7A5739] bg-[linear-gradient(145deg,#C49C71_0%,#9E7650_48%,#86603F_100%)] p-1.5 shadow-[0_18px_36px_-14px_rgba(58,40,24,0.42),inset_0_1px_1px_rgba(255,244,225,0.45)] sm:w-[min(100%,calc(100dvh-210px),600px)] sm:p-3"
      role="grid"
      aria-label="Шахова дошка 8 на 8"
    >
      <div className="grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-[10px] border-2 border-[#5D4029] shadow-[inset_0_2px_8px_rgba(38,24,13,0.38)]">
        {rowOrder.map((row, rIdx) =>
          colOrder.map((col, cIdx) => {
            const pos: ChessPos = { row, col };
            const key = chessPosKey(pos);
            return (
              <ChessSquare
                key={key}
                pos={pos}
                piece={board[row]?.[col] ?? null}
                showRankLabel={cIdx === 0}
                showFileLabel={rIdx === CHESS_BOARD_SIZE - 1}
                isSelected={selectedKey === key}
                isMovable={movableKeys.has(key)}
                targetMove={targetMoves.get(key)}
                isLastMove={lastFromKey === key || lastToKey === key}
                isCheckedKing={checkedKingKey === key}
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
