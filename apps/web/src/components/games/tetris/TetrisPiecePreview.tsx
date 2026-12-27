'use client';

import {
  getTetrisPieceCells,
  type TetrisPieceType,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { TETRIS_PIECE_STYLES } from './tetrisColors';

export interface TetrisPiecePreviewProps {
  piece: TetrisPieceType | null;
  size?: 'sm' | 'md';
  dimmed?: boolean;
}

export function TetrisPiecePreview({
  piece,
  size = 'md',
  dimmed = false,
}: TetrisPiecePreviewProps): React.JSX.Element {
  const cellSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4 sm:h-5 sm:w-5';

  if (!piece) {
    return (
      <div className="flex h-12 items-center justify-center text-[11px] font-medium text-textMuted/60">
        —
      </div>
    );
  }

  const cells = getTetrisPieceCells(piece, 0);
  const minR = Math.min(...cells.map((c) => c.r));
  const maxR = Math.max(...cells.map((c) => c.r));
  const minC = Math.min(...cells.map((c) => c.c));
  const maxC = Math.max(...cells.map((c) => c.c));
  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  const occupied = new Set(cells.map((c) => `${c.r - minR}:${c.c - minC}`));
  const style = TETRIS_PIECE_STYLES[piece];

  return (
    <div
      className={cn(
        'flex items-center justify-center py-1 transition-opacity',
        dimmed && 'opacity-40',
      )}
    >
      <div
        className="grid gap-[1.5px]"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: rows * cols }, (_, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const active = occupied.has(`${r}:${c}`);
          return (
            <div
              key={`${r}-${c}`}
              className={cn(
                cellSize,
                'rounded-[2px]',
                active ? cn('border', style.fill, style.border) : 'bg-transparent',
              )}
            />
          );
        })}
      </div>
    </div>
  );
}
