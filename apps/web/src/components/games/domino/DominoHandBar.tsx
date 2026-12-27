'use client';

import { useMemo } from 'react';
import type { DominoTile as DominoTileModel } from '@boardgame/shared';
import { motion } from 'framer-motion';
import { Eye } from 'lucide-react';
import { cn } from '@/lib/cn';
import { DominoTile } from './DominoTile';
import { formatDominoAriaLabel } from './dominoMeta';

export interface DominoHandBarProps {
  isSpectator: boolean;
  tiles: readonly DominoTileModel[];
  playableTileIds: ReadonlySet<string>;
  selectedTileId: string | null;
  isMyTurn: boolean;
  isInteractive: boolean;
  canDraw: boolean;
  canPass: boolean;
  onTileTap: (tile: DominoTileModel) => void;
  onDraw: () => void;
  onPass: () => void;
}

interface ActionConfig {
  label: string;
  enabled: boolean;
  tone: 'olive' | 'terracotta';
  onClick: () => void;
}

function resolveAction(
  canDraw: boolean,
  canPass: boolean,
  isMyTurn: boolean,
  onDraw: () => void,
  onPass: () => void,
): ActionConfig {
  if (canDraw) {
    return { label: 'Взяти з базару', enabled: true, tone: 'olive', onClick: onDraw };
  }
  if (canPass) {
    return { label: 'Пас', enabled: true, tone: 'terracotta', onClick: onPass };
  }
  return { label: isMyTurn ? 'Ваш хід' : 'Очікування', enabled: false, tone: 'olive', onClick: onPass };
}

function ActionButton({
  action,
  fullWidth,
}: {
  action: ActionConfig;
  fullWidth?: boolean;
}): React.JSX.Element {
  const toneClass =
    action.tone === 'terracotta'
      ? action.enabled
        ? 'bg-terracotta hover:bg-terracottaHover'
        : 'cursor-not-allowed bg-terracotta opacity-40'
      : action.enabled
        ? 'bg-olive hover:bg-oliveHover'
        : 'cursor-not-allowed bg-olive opacity-40';

  return (
    <button
      type="button"
      disabled={!action.enabled}
      onClick={action.onClick}
      className={cn(
        'min-h-[44px] shrink-0 rounded-xl px-4 py-2 text-sm font-bold text-onAccent shadow-sm transition active:scale-[0.98] sm:min-w-[164px] sm:px-5 sm:text-base',
        toneClass,
        fullWidth && 'w-full',
      )}
    >
      {action.label}
    </button>
  );
}

function HandTileButton({
  tile,
  canSelect,
  isPlayable,
  isSelected,
  onTap,
}: {
  tile: DominoTileModel;
  canSelect: boolean;
  isPlayable: boolean;
  isSelected: boolean;
  onTap: (tile: DominoTileModel) => void;
}): React.JSX.Element {
  return (
    <motion.button
      type="button"
      disabled={!canSelect}
      onClick={() => onTap(tile)}
      aria-label={formatDominoAriaLabel(tile.a, tile.b)}
      aria-pressed={isSelected}
      initial={false}
      animate={{ y: isSelected ? -12 : 0 }}
      whileHover={canSelect ? { y: -10 } : undefined}
      whileTap={canSelect ? { scale: 0.96 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={cn(
        'relative shrink-0 rounded-[9px] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
        canSelect ? 'cursor-pointer' : 'cursor-default',
      )}
    >
      <DominoTile
        first={tile.a}
        second={tile.b}
        orientation="vertical"
        size="lg"
        isPlayable={isPlayable}
        isSelected={isSelected}
      />
    </motion.button>
  );
}

function HandTilesRow({
  tiles,
  playableTileIds,
  selectedTileId,
  isMyTurn,
  isInteractive,
  onTileTap,
}: Pick<
  DominoHandBarProps,
  'tiles' | 'playableTileIds' | 'selectedTileId' | 'isMyTurn' | 'isInteractive' | 'onTileTap'
>): React.JSX.Element {
  const sortedTiles = useMemo(
    () => [...tiles].sort((left, right) => left.a - right.a || left.b - right.b),
    [tiles],
  );

  if (sortedTiles.length === 0) {
    return (
      <div className="flex h-[84px] items-center justify-center text-xs font-medium text-textMuted sm:h-[100px] sm:text-sm">
        У вас не залишилося кістяшок
      </div>
    );
  }

  const canSelect = isInteractive && isMyTurn;

  return (
    <div
      aria-label="Ваші кістяшки"
      className="flex w-full items-end overflow-x-auto px-2 pb-1 pt-3 sm:px-3 sm:pt-4"
    >
      <div className="mx-auto flex items-end justify-center gap-1.5 sm:gap-2">
        {sortedTiles.map((tile) => (
          <HandTileButton
            key={tile.id}
            tile={tile}
            canSelect={canSelect}
            isPlayable={canSelect && playableTileIds.has(tile.id)}
            isSelected={canSelect && selectedTileId === tile.id}
            onTap={onTileTap}
          />
        ))}
      </div>
    </div>
  );
}

export function DominoHandBar(props: DominoHandBarProps): React.JSX.Element {
  if (props.isSpectator) {
    return (
      <div className="mt-1.5 flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-borderWarm bg-surface/90 px-4 py-2.5 text-xs font-semibold text-textMuted sm:mt-2.5 sm:text-sm">
        <Eye className="h-4 w-4 text-olive" />
        <span>Режим глядача — кістяшки гравців приховані</span>
      </div>
    );
  }

  const action = resolveAction(props.canDraw, props.canPass, props.isMyTurn, props.onDraw, props.onPass);

  return (
    <div className="flex shrink-0 flex-col pt-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:px-3">
      <div className="hidden shrink-0 lg:block lg:w-[240px]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <HandTilesRow
          tiles={props.tiles}
          playableTileIds={props.playableTileIds}
          selectedTileId={props.selectedTileId}
          isMyTurn={props.isMyTurn}
          isInteractive={props.isInteractive}
          onTileTap={props.onTileTap}
        />
      </div>
      <div className="hidden shrink-0 pb-1.5 sm:block">
        <ActionButton action={action} />
      </div>
      <div className="flex w-full pl-14 pr-1 pb-0.5 pt-1 sm:hidden">
        <ActionButton action={action} fullWidth />
      </div>
    </div>
  );
}
