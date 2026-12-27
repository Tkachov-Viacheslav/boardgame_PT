'use client';

import {
  coordKey,
  type BattleshipCellView,
  type BattleshipCoord,
  type BattleshipLastShot,
} from '@boardgame/shared';
import { Crosshair, Flame, Skull } from 'lucide-react';
import { cn } from '@/lib/cn';

const COL_LABELS = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Є', 'Ж', 'З', 'І'] as const;
const ROW_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const;

export interface BattleshipGridProps {
  cells: BattleshipCellView[][];
  title?: string;
  subtitle?: string;
  interactive?: boolean;
  mode?: 'battle' | 'placement';
  lastShot?: BattleshipLastShot | null;
  previewKeys?: ReadonlySet<string>;
  previewValid?: boolean;
  compact?: boolean;
  onCellClick?: (row: number, col: number) => void;
  onCellHover?: (coord: BattleshipCoord | null) => void;
}

function getCellSurfaceClass(
  cell: BattleshipCellView,
  isAlternate: boolean,
  isPreview: boolean,
  previewValid: boolean,
  canClick: boolean,
  mode: 'battle' | 'placement',
): string {
  if (isPreview) {
    return previewValid
      ? 'bg-olive/55 ring-1 ring-inset ring-olive'
      : 'bg-terracotta/45 ring-1 ring-inset ring-terracotta';
  }
  if (cell === 'sunk') {
    return 'bg-[#3A2C20] border-[#261C14] dark:bg-[#16110D] dark:border-[#493A2E]';
  }
  if (cell === 'hit') {
    return 'bg-terracotta border-[#A3472C] dark:border-[#8E3C24]';
  }
  if (cell === 'ship') {
    return cn(
      'bg-olive border-[#43593D] dark:border-[#4A6343]',
      mode === 'placement' && canClick && 'hover:bg-[#66845E] dark:hover:bg-[#789B6D] cursor-pointer',
    );
  }
  const baseSea = isAlternate
    ? 'bg-[#DCE6E8] dark:bg-[#1A2A33]'
    : 'bg-[#EBF1F2] dark:bg-[#20333E]';
  if (canClick && cell === 'empty') {
    return cn(baseSea, 'hover:bg-[#C8D9DC] dark:hover:bg-[#2A4250] cursor-crosshair');
  }
  return baseSea;
}

function CellGlyph({
  cell,
  isLastShot,
}: {
  cell: BattleshipCellView;
  isLastShot: boolean;
}): React.JSX.Element | null {
  if (cell === 'miss') {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'h-2 w-2 rounded-full bg-[#7A6A58]/70 dark:bg-[#8DA4B0]/80 sm:h-2.5 sm:w-2.5',
          isLastShot && 'ring-2 ring-terracotta/70',
        )}
      />
    );
  }
  if (cell === 'hit') {
    return (
      <Flame
        aria-hidden="true"
        className="h-3.5 w-3.5 text-onAccent drop-shadow-sm sm:h-4 sm:w-4"
      />
    );
  }
  if (cell === 'sunk') {
    return (
      <Skull
        aria-hidden="true"
        className="h-3 w-3 text-[#EAE0CE] sm:h-3.5 sm:w-3.5"
      />
    );
  }
  return null;
}

function GridHeader({ title, subtitle }: { title?: string; subtitle?: string }): React.JSX.Element | null {
  if (!title && !subtitle) {
    return null;
  }
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
      {title && (
        <h3 className="font-serif text-sm font-semibold text-textPrimary sm:text-[15px]">
          {title}
        </h3>
      )}
      {subtitle && (
        <span className="truncate text-[11px] font-medium text-textMuted">{subtitle}</span>
      )}
    </div>
  );
}

export function BattleshipGrid({
  cells,
  title,
  subtitle,
  interactive = false,
  mode = 'battle',
  lastShot = null,
  previewKeys,
  previewValid = false,
  compact = false,
  onCellClick,
  onCellHover,
}: BattleshipGridProps): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex flex-col rounded-2xl border border-borderWarm bg-surface/95 shadow-[0_10px_24px_-14px_rgba(58,44,32,0.28)] dark:shadow-[0_10px_24px_-14px_rgba(0,0,0,0.65)]',
        compact ? 'p-2 sm:p-2.5' : 'p-2.5 sm:p-3',
      )}
    >
      <GridHeader title={title} subtitle={subtitle} />

      <div
        className="w-full select-none rounded-xl border border-borderWarm bg-table p-1.5 sm:p-2"
        onMouseLeave={() => onCellHover?.(null)}
      >
        <div className="grid grid-cols-[18px_repeat(10,minmax(0,1fr))] gap-[2px] sm:grid-cols-[20px_repeat(10,minmax(0,1fr))]">
          <div aria-hidden="true" />
          {COL_LABELS.map((label) => (
            <div
              key={label}
              className="flex items-center justify-center text-[10px] font-bold text-textMuted sm:text-[11px]"
            >
              {label}
            </div>
          ))}

          {ROW_LABELS.map((rowLabel, rowIdx) => (
            <div key={rowLabel} className="contents">
              <div className="flex items-center justify-center text-[10px] font-bold text-textMuted sm:text-[11px]">
                {rowLabel}
              </div>

              {COL_LABELS.map((colLabel, colIdx) => {
                const cell = cells[rowIdx]?.[colIdx] ?? 'empty';
                const key = coordKey(rowIdx, colIdx);
                const isLastShot =
                  lastShot !== null && lastShot.row === rowIdx && lastShot.col === colIdx;
                const isPreview = previewKeys?.has(key) ?? false;
                const canClick =
                  interactive &&
                  (mode === 'placement' ? cell === 'empty' || cell === 'ship' : cell === 'empty');

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!canClick}
                    aria-label={`${colLabel}${rowLabel}`}
                    onClick={() => canClick && onCellClick?.(rowIdx, colIdx)}
                    onMouseEnter={() => onCellHover?.({ row: rowIdx, col: colIdx })}
                    className={cn(
                      'group relative flex aspect-square w-full items-center justify-center rounded-[4px] border border-[#C6D5D8] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta dark:border-[#2C424E]',
                      getCellSurfaceClass(
                        cell,
                        (rowIdx + colIdx) % 2 === 1,
                        isPreview,
                        previewValid,
                        canClick,
                        mode,
                      ),
                      isLastShot && 'ring-2 ring-terracotta ring-offset-1 ring-offset-table',
                      isLastShot && (cell === 'hit' || cell === 'sunk') && 'animate-shot-hit',
                      isLastShot && cell === 'miss' && 'animate-shot-miss',
                    )}
                  >
                    {isLastShot && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 animate-pulse rounded-[4px] bg-terracotta/20"
                      />
                    )}
                    <CellGlyph cell={cell} isLastShot={isLastShot} />
                    {canClick && mode === 'battle' && cell === 'empty' && (
                      <Crosshair
                        aria-hidden="true"
                        className="h-3 w-3 text-terracotta/70 opacity-0 transition-opacity group-hover:opacity-100"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
