'use client';

import {
  getTetrisPieceCells,
  TETRIS_HEIGHT,
  TETRIS_WIDTH,
  type TetrisCell,
  type TetrisPieceType,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { TETRIS_PIECE_STYLES } from './tetrisColors';
import type { ActivePieceState } from './useTetrisEngine';

export interface TetrisBoardProps {
  board: readonly (readonly TetrisCell[])[];
  active: ActivePieceState | null;
  ghostRow: number | null;
  isPaused: boolean;
  eliminated: boolean;
  finishedSprint: boolean;
  lastClearLines: number;
  combo: number;
}

export function TetrisBoard({
  board,
  active,
  ghostRow,
  isPaused,
  eliminated,
  finishedSprint,
  lastClearLines,
  combo,
}: TetrisBoardProps): React.JSX.Element {
  const activeCells = new Map<string, TetrisPieceType>();
  const ghostCells = new Map<string, TetrisPieceType>();

  if (active) {
    const shape = getTetrisPieceCells(active.piece, active.rotation);
    if (ghostRow !== null && ghostRow !== active.row) {
      for (const cell of shape) {
        const r = ghostRow + cell.r;
        const c = active.col + cell.c;
        if (r >= 0 && r < TETRIS_HEIGHT && c >= 0 && c < TETRIS_WIDTH) {
          ghostCells.set(`${r}:${c}`, active.piece);
        }
      }
    }
    for (const cell of shape) {
      const r = active.row + cell.r;
      const c = active.col + cell.c;
      if (r >= 0 && r < TETRIS_HEIGHT && c >= 0 && c < TETRIS_WIDTH) {
        activeCells.set(`${r}:${c}`, active.piece);
      }
    }
  }

  return (
    <div className="relative mx-auto w-[min(240px,64vw)] shrink-0 sm:w-[270px] md:w-[min(340px,calc((100dvh-140px)/2))]">
      <div className="relative overflow-hidden rounded-2xl border-2 border-borderWarm bg-[#18161a] p-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.28)] dark:border-borderWarm/90">
        <div
          className="grid gap-[1.5px]"
          style={{ gridTemplateColumns: `repeat(${TETRIS_WIDTH}, minmax(0, 1fr))` }}
        >
          {board.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r}:${c}`;
              const activePiece = activeCells.get(key);
              const ghostPiece = ghostCells.get(key);
              const filledPiece = activePiece ?? cell;

              if (filledPiece) {
                const style = TETRIS_PIECE_STYLES[filledPiece];
                return (
                  <div
                    key={key}
                    className={cn(
                      'aspect-square rounded-[3px] border-2 shadow-inner',
                      style.fill,
                      style.border,
                    )}
                  />
                );
              }

              if (ghostPiece) {
                const style = TETRIS_PIECE_STYLES[ghostPiece];
                return (
                  <div
                    key={key}
                    className={cn(
                      'aspect-square rounded-[3px] border border-dashed',
                      style.ghost,
                    )}
                  />
                );
              }

              return (
                <div
                  key={key}
                  className="aspect-square rounded-[2px] bg-white/[0.045]"
                />
              );
            }),
          )}
        </div>

        {(lastClearLines >= 4 || combo >= 2) && !eliminated && !isPaused && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
            <span className="rounded-full bg-terracotta/90 px-3 py-0.5 text-xs font-bold tracking-wide text-white shadow-md">
              {lastClearLines >= 4
                ? `ТЕТРІС!${combo >= 2 ? ` ×${combo}` : ''}`
                : `Комбо ×${combo}`}
            </span>
          </div>
        )}

        {isPaused && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-[2px]">
            <div className="rounded-xl border border-white/15 bg-black/75 px-4 py-2 text-center text-white">
              <p className="text-sm font-bold uppercase tracking-wider">Пауза</p>
              <p className="mt-0.5 text-xs text-white/75">Очікуємо відновлення гри</p>
            </div>
          </div>
        )}

        {!isPaused && (eliminated || finishedSprint) && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-[1.5px]">
            <div className="rounded-xl border border-white/15 bg-black/80 px-4 py-2.5 text-center text-white">
              <p className="text-sm font-bold">
                {finishedSprint ? 'Спринт завершено!' : 'Поле заповнено'}
              </p>
              <p className="mt-0.5 text-xs text-white/75">
                Очікуємо завершення партії…
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
