'use client';

import {
  samePos,
  type ChessBoard as ChessBoardGrid,
  type ChessLastMove,
  type ChessLegalMove,
  type ChessPiece,
  type ChessPos,
  type ChessVariant,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { ChessPieceIcon, getChessPieceLabel } from './ChessPieceIcon';

export interface ChessBoardProps {
  board: ChessBoardGrid;
  variant: ChessVariant;
  isFlipped: boolean;
  selectedPos: ChessPos | null;
  movableKeys: ReadonlySet<string>;
  targetMoves: ReadonlyMap<string, ChessLegalMove>;
  lastMove: ChessLastMove | null;
  checkedKingKey: string | null;
  canInteract: boolean;
  onSquareTap: (pos: ChessPos) => void;
}

const FILE_LABELS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const OWL_HEX_LABELS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E', 'F'] as const;

export function chessPosKey(pos: ChessPos): string {
  return `${pos.row}:${pos.col}`;
}

function getSquareCoordLabel(pos: ChessPos, boardSize: number, variant: ChessVariant): string {
  if (variant === 'owl') {
    return `${OWL_HEX_LABELS[pos.row] ?? pos.row}:${OWL_HEX_LABELS[pos.col] ?? pos.col}`;
  }
  return `${FILE_LABELS[pos.col] ?? ''}${boardSize - pos.row}`;
}

interface SquareOverlaysProps {
  isDark: boolean;
  isLastMove: boolean;
  isLastCapturedSpot: boolean;
  isSelected: boolean;
  isCheckedKing: boolean;
  targetMove: ChessLegalMove | undefined;
  variant: ChessVariant;
}

function SquareOverlays({
  isDark,
  isLastMove,
  isLastCapturedSpot,
  isSelected,
  isCheckedKing,
  targetMove,
  variant,
}: SquareOverlaysProps): React.JSX.Element {
  const isFlybyTarget = Boolean(
    targetMove?.isCapture && targetMove.capturedPos && !samePos(targetMove.to, targetMove.capturedPos),
  );
  const isDirectCapture = Boolean(targetMove?.isCapture && !isFlybyTarget);
  const ringBorder = variant === 'owl' ? 'border-[2px]' : 'border-[3.5px]';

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
      {isLastCapturedSpot && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-terracotta/12 ring-1 ring-inset ring-terracotta/45"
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
          className="pointer-events-none absolute inset-0 bg-terracotta/20 ring-[2.5px] ring-inset ring-terracotta"
        />
      )}
      {targetMove && !targetMove.isCapture && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
        >
          <span className="h-[32%] w-[32%] rounded-full bg-olive shadow-[0_2px_6px_rgba(40,56,35,0.45)] ring-1 ring-boardLight/70 transition-transform duration-150 group-hover:scale-125 group-active:scale-110" />
        </span>
      )}
      {isDirectCapture && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-[5%] z-20 rounded-full border-terracotta/85 ring-1 ring-olive/75 transition-transform duration-150 group-hover:scale-105',
            ringBorder,
          )}
        />
      )}
      {isFlybyTarget && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[10%] z-20 flex items-center justify-center rounded-full border-2 border-dashed border-terracotta bg-terracotta/15 transition-transform duration-150 group-hover:scale-110"
        >
          <span className="h-[30%] w-[30%] rounded-full bg-terracotta" />
        </span>
      )}
    </>
  );
}

function SquareEdgeLabels({
  pos,
  boardSize,
  isDark,
  showRankLabel,
  showFileLabel,
}: {
  pos: ChessPos;
  boardSize: number;
  isDark: boolean;
  showRankLabel: boolean;
  showFileLabel: boolean;
}): React.JSX.Element {
  const labelColor = isDark ? 'text-boardLight/85' : 'text-boardDark/90';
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
          {boardSize - pos.row}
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
  boardSize: number;
  variant: ChessVariant;
  piece: ChessPiece | null;
  showRankLabel: boolean;
  showFileLabel: boolean;
  isSelected: boolean;
  isMovable: boolean;
  targetMove: ChessLegalMove | undefined;
  isLastMove: boolean;
  isLastMoveTarget: boolean;
  isLastCapturedSpot: boolean;
  isCheckedKing: boolean;
  canInteract: boolean;
  onTap: (pos: ChessPos) => void;
}

function ChessSquare(props: ChessSquareProps): React.JSX.Element {
  const { pos, boardSize, variant, piece, isSelected, isMovable, targetMove, canInteract, onTap } = props;
  const isDark = (pos.row + pos.col) % 2 === 1;
  const interactive = canInteract && (isMovable || Boolean(targetMove) || isSelected);
  const pieceDesc = piece ? `, ${getChessPieceLabel(piece.type, variant)}` : '';
  const targetDesc = targetMove ? (targetMove.isCapture ? ', взяття' : ', доступний хід') : '';

  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={() => onTap(pos)}
      aria-label={`Клітинка ${getSquareCoordLabel(pos, boardSize, variant)}${pieceDesc}${targetDesc}`}
      className={cn(
        'group relative flex aspect-square w-full items-center justify-center p-0 focus:outline-none focus-visible:z-30 focus-visible:ring-2 focus-visible:ring-terracotta',
        isDark ? 'bg-boardDark' : 'bg-boardLight',
        interactive ? 'cursor-pointer' : 'cursor-default',
      )}
    >
      <SquareOverlays
        isDark={isDark}
        isLastMove={props.isLastMove}
        isLastCapturedSpot={props.isLastCapturedSpot}
        isSelected={isSelected}
        isCheckedKing={props.isCheckedKing}
        targetMove={targetMove}
        variant={variant}
      />
      {variant === 'classic' && (
        <SquareEdgeLabels
          pos={pos}
          boardSize={boardSize}
          isDark={isDark}
          showRankLabel={props.showRankLabel}
          showFileLabel={props.showFileLabel}
        />
      )}
      {piece && (
        <div
          className={cn(
            'relative z-10 flex items-center justify-center transition-transform duration-150',
            variant === 'owl' ? 'h-[92%] w-[92%]' : 'h-[86%] w-[86%]',
            isSelected && 'scale-110',
            props.isLastMoveTarget && 'animate-piece-land',
          )}
        >
          <ChessPieceIcon
            type={piece.type}
            color={piece.color}
            variant={variant}
            sizePx={variant === 'owl' ? 48 : 45}
            sizes={variant === 'owl' ? '(max-width: 640px) 24px, 44px' : undefined}
            className="h-full w-full"
          />
        </div>
      )}
    </button>
  );
}

export function ChessBoard({
  board,
  variant,
  isFlipped,
  selectedPos,
  movableKeys,
  targetMoves,
  lastMove,
  checkedKingKey,
  canInteract,
  onSquareTap,
}: ChessBoardProps): React.JSX.Element {
  const boardSize = board.length;
  const indices = Array.from({ length: boardSize }, (_, idx) => idx);
  const rowOrder = isFlipped ? [...indices].reverse() : indices;
  const colOrder = isFlipped ? [...indices].reverse() : indices;
  const selectedKey = selectedPos ? chessPosKey(selectedPos) : null;
  const lastFromKey = lastMove ? chessPosKey(lastMove.from) : null;
  const lastToKey = lastMove ? chessPosKey(lastMove.to) : null;
  const lastCapKey =
    lastMove?.capturedPos && !samePos(lastMove.capturedPos, lastMove.to)
      ? chessPosKey(lastMove.capturedPos)
      : null;

  const isOwl = variant === 'owl';

  return (
    <div
      className={cn(
        'aspect-square shrink-0 rounded-2xl border border-[#7A5739] bg-[linear-gradient(145deg,#C49C71_0%,#9E7650_48%,#86603F_100%)] shadow-[0_18px_36px_-14px_rgba(58,40,24,0.42),inset_0_1px_1px_rgba(255,244,225,0.45)] dark:border-[#4B3624] dark:bg-[linear-gradient(145deg,#7A583B_0%,#5B4029_48%,#47311E_100%)] dark:shadow-[0_18px_36px_-14px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,236,210,0.18)]',
        isOwl
          ? 'w-[min(98vw,calc(100dvh-170px),700px)] p-1 sm:p-2'
          : 'w-[min(96vw,calc(100dvh-185px),560px)] p-1.5 sm:w-[min(100%,calc(100dvh-210px),600px)] sm:p-3',
      )}
      role="grid"
      aria-label={`Шахова дошка ${boardSize} на ${boardSize}`}
    >
      <div className={cn('flex h-full w-full flex-col', isOwl && 'gap-0.5')}>
        <div className={cn('flex min-h-0 flex-1', isOwl && 'gap-0.5')}>
          {isOwl && (
            <div
              aria-hidden="true"
              className="grid w-3 shrink-0 text-[8px] font-bold leading-none text-[#FFF4E1]/85 sm:w-4 sm:text-[10px]"
              style={{ gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))` }}
            >
              {rowOrder.map((r) => (
                <span key={r} className="flex items-center justify-center">
                  {OWL_HEX_LABELS[r]}
                </span>
              ))}
            </div>
          )}

          <div
            className="grid h-full flex-1 overflow-hidden rounded-[10px] border-2 border-[#5D4029] shadow-[inset_0_2px_8px_rgba(38,24,13,0.38)] dark:border-[#372415]"
            style={{
              gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))`,
            }}
          >
            {rowOrder.map((row, rIdx) =>
              colOrder.map((col, cIdx) => {
                const pos: ChessPos = { row, col };
                const key = chessPosKey(pos);
                return (
                  <ChessSquare
                    key={key}
                    pos={pos}
                    boardSize={boardSize}
                    variant={variant}
                    piece={board[row]?.[col] ?? null}
                    showRankLabel={cIdx === 0}
                    showFileLabel={rIdx === boardSize - 1}
                    isSelected={selectedKey === key}
                    isMovable={movableKeys.has(key)}
                    targetMove={targetMoves.get(key)}
                    isLastMove={lastFromKey === key || lastToKey === key}
                    isLastMoveTarget={lastToKey === key}
                    isLastCapturedSpot={lastCapKey === key}
                    isCheckedKing={checkedKingKey === key}
                    canInteract={canInteract}
                    onTap={onSquareTap}
                  />
                );
              }),
            )}
          </div>
        </div>

        {isOwl && (
          <div className="flex items-center gap-0.5">
            <span aria-hidden="true" className="w-3 shrink-0 sm:w-4" />
            <div
              aria-hidden="true"
              className="grid h-3 flex-1 text-[8px] font-bold leading-none text-[#FFF4E1]/85 sm:h-4 sm:text-[10px]"
              style={{ gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))` }}
            >
              {colOrder.map((c) => (
                <span key={c} className="flex items-center justify-center">
                  {OWL_HEX_LABELS[c]}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
