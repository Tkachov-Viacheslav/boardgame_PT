'use client';

import type {
  AckResponse,
  BattleshipBoardView,
  BattleshipOrientation,
  BattleshipShipPlacement,
} from '@boardgame/shared';
import { Check, RotateCw, Shuffle, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { BattleshipGrid } from './BattleshipGrid';
import { SHIP_SIZES, TOTAL_FLEET_SHIPS, type ShipSize } from './fleetHelpers';
import { usePlacementDraft } from './usePlacementDraft';

export interface PlacementPanelProps {
  myBoard: BattleshipBoardView;
  serverShips: readonly BattleshipShipPlacement[];
  isPaused: boolean;
  isMuted: boolean;
  onMove: (move: unknown) => Promise<AckResponse>;
}

interface ShipDockProps {
  remaining: Record<ShipSize, number>;
  selectedSize: ShipSize | null;
  onSelectSize: (size: ShipSize) => void;
}

function ShipDock({ remaining, selectedSize, onSelectSize }: ShipDockProps): React.JSX.Element {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {SHIP_SIZES.map((size) => {
        const count = remaining[size];
        const isSelected = selectedSize === size && count > 0;
        return (
          <button
            key={size}
            type="button"
            disabled={count === 0}
            onClick={() => onSelectSize(size)}
            className={cn(
              'flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-semibold transition-all',
              isSelected
                ? 'border-terracotta bg-terracotta/10 text-terracotta ring-1 ring-terracotta/30'
                : count > 0
                  ? 'border-borderWarm bg-surface text-textPrimary hover:bg-table/60'
                  : 'border-borderWarm/60 bg-table/40 text-textMuted/60 opacity-60',
            )}
          >
            <div className="flex items-center gap-0.5">
              {Array.from({ length: size }, (_, idx) => (
                <span
                  key={idx}
                  className={cn(
                    'h-2 w-2 rounded-[2px]',
                    isSelected ? 'bg-terracotta' : count > 0 ? 'bg-olive' : 'bg-textMuted/40',
                  )}
                />
              ))}
            </div>
            <span className="text-[11px] leading-none">×{count}</span>
          </button>
        );
      })}
    </div>
  );
}

interface PlacementActionsProps {
  orientation: BattleshipOrientation;
  canReady: boolean;
  isBusy: boolean;
  hasShips: boolean;
  onToggleOrientation: () => void;
  onRandom: () => void;
  onClear: () => void;
  onConfirmReady: () => void;
}

function PlacementActions({
  orientation,
  canReady,
  isBusy,
  hasShips,
  onToggleOrientation,
  onRandom,
  onClear,
  onConfirmReady,
}: PlacementActionsProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={onToggleOrientation}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-borderWarm bg-surface px-2 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table/70 disabled:opacity-50"
        >
          <RotateCw className="h-3.5 w-3.5 text-terracotta" />
          <span className="truncate">
            {orientation === 'horizontal' ? 'Горизонтально ⇄' : 'Вертикально ⇅'}
          </span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onRandom}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-borderWarm bg-surface px-2 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table/70 disabled:opacity-50"
        >
          <Shuffle className="h-3.5 w-3.5 text-olive" />
          <span>Випадково</span>
        </button>

        <button
          type="button"
          disabled={isBusy || !hasShips}
          onClick={onClear}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-borderWarm bg-surface px-2 py-1.5 text-xs font-semibold text-textMuted transition hover:bg-table/70 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Очистити</span>
        </button>
      </div>

      <button
        type="button"
        disabled={isBusy || !canReady}
        onClick={onConfirmReady}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-olive px-4 py-2 text-sm font-semibold text-onAccent shadow-sm transition hover:bg-oliveHover disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Check className="h-4 w-4" />
        <span>Готово до бою</span>
      </button>
    </div>
  );
}

export function PlacementPanel({
  myBoard,
  serverShips,
  isPaused,
  isMuted,
  onMove,
}: PlacementPanelProps): React.JSX.Element {
  const draft = usePlacementDraft({
    serverShips,
    isReady: myBoard.ready,
    isPaused,
    isMuted,
    onMove,
  });

  if (myBoard.ready) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2.5">
        <div className="w-full max-w-[min(360px,54dvh)] sm:max-w-[min(400px,58dvh)]">
          <BattleshipGrid cells={myBoard.cells} title="Ваш флот" subtitle="Зафіксовано" compact />
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-olive/35 bg-olive/10 px-4 py-1.5 text-xs font-semibold text-olive sm:text-sm">
          <span className="h-2 w-2 animate-pulse rounded-full bg-olive" />
          Очікуємо готовності суперника...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-center gap-2 pb-12 md:flex-row md:gap-5 md:pb-0">
      <div className="w-full max-w-[min(320px,46dvh)] shrink-0 sm:max-w-[min(370px,54dvh)] md:max-w-[min(400px,62dvh)]">
        <BattleshipGrid
          cells={draft.draftCells}
          title="Розстановка флоту"
          subtitle={`${draft.draftShips.length}/${TOTAL_FLEET_SHIPS} кораблів`}
          interactive={!isPaused && !draft.isBusy}
          mode="placement"
          previewKeys={draft.preview.keys}
          previewValid={draft.preview.valid}
          compact
          onCellClick={draft.handleCellClick}
          onCellHover={draft.setHoverCell}
        />
      </div>

      <div className="flex w-full max-w-[350px] shrink-0 flex-col gap-2 rounded-2xl border border-borderWarm bg-surface/95 p-2.5 shadow-[0_8px_20px_-12px_rgba(58,44,32,0.22)] dark:shadow-[0_8px_20px_-12px_rgba(0,0,0,0.6)] sm:p-3.5">
        <p className="text-center text-[11px] font-medium text-textMuted md:text-left">
          Торкніться клітинки, щоб поставити корабель, або корабля — щоб зняти його.
        </p>
        <ShipDock
          remaining={draft.remaining}
          selectedSize={draft.selectedSize}
          onSelectSize={draft.setSelectedSize}
        />
        <PlacementActions
          orientation={draft.orientation}
          canReady={draft.isFleetValid && !isPaused}
          isBusy={draft.isBusy}
          hasShips={draft.draftShips.length > 0}
          onToggleOrientation={draft.toggleOrientation}
          onRandom={() => void draft.handleRandom()}
          onClear={draft.handleClear}
          onConfirmReady={() => void draft.handleConfirmReady()}
        />
        {draft.hintText && (
          <p className="rounded-lg bg-terracotta/10 px-2.5 py-1 text-center text-[11px] font-semibold text-terracotta">
            {draft.hintText}
          </p>
        )}
      </div>
    </div>
  );
}
