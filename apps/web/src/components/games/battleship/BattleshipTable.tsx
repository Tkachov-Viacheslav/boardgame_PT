'use client';

import type {
  BattleshipBoardView,
  BattleshipLastShot,
  BattleshipMove,
  BattleshipView,
} from '@boardgame/shared';
import { Eye, Crosshair, Shield } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { cn } from '@/lib/cn';
import { playWoodCapture, playWoodMove } from '@/lib/sound';
import { BattleshipGrid } from './BattleshipGrid';
import { FleetHeaderBar } from './FleetHeaderBar';
import { PlacementPanel } from './PlacementPanel';

function isBattleshipView(value: unknown): value is BattleshipView {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<BattleshipView>;
  return (
    typeof candidate.phase === 'string' &&
    Array.isArray(candidate.boards) &&
    candidate.boards.length === 2
  );
}

function useLastShotSound(lastShot: BattleshipLastShot | null, isMuted: boolean): void {
  const prevKeyRef = useRef<string | null>(
    lastShot ? `${lastShot.shooterId}:${lastShot.row},${lastShot.col}:${lastShot.outcome}` : null,
  );

  useEffect(() => {
    const nextKey = lastShot
      ? `${lastShot.shooterId}:${lastShot.row},${lastShot.col}:${lastShot.outcome}`
      : null;
    if (nextKey && nextKey !== prevKeyRef.current && !isMuted) {
      if (lastShot && (lastShot.outcome === 'hit' || lastShot.outcome === 'sunk')) {
        playWoodCapture();
      } else {
        playWoodMove();
      }
    }
    prevKeyRef.current = nextKey;
  }, [lastShot, isMuted]);
}

function shotForBoard(
  lastShot: BattleshipLastShot | null,
  board: BattleshipBoardView,
): BattleshipLastShot | null {
  return lastShot && lastShot.shooterId !== board.playerId ? lastShot : null;
}

interface MobileBoardTabsProps {
  activeTab: 'left' | 'right';
  leftLabel: string;
  rightLabel: string;
  onSelect: (tab: 'left' | 'right') => void;
}

function MobileBoardTabs({
  activeTab,
  leftLabel,
  rightLabel,
  onSelect,
}: MobileBoardTabsProps): React.JSX.Element {
  return (
    <div className="mx-auto grid w-full max-w-[340px] shrink-0 grid-cols-2 gap-1 rounded-full border border-borderWarm bg-table/70 p-1 md:hidden">
      <button
        type="button"
        onClick={() => onSelect('right')}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition',
          activeTab === 'right'
            ? 'bg-surface text-terracotta shadow-sm'
            : 'text-textMuted hover:text-textPrimary',
        )}
      >
        <Crosshair className="h-3.5 w-3.5" />
        <span className="truncate">{rightLabel}</span>
      </button>
      <button
        type="button"
        onClick={() => onSelect('left')}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition',
          activeTab === 'left'
            ? 'bg-surface text-olive shadow-sm'
            : 'text-textMuted hover:text-textPrimary',
        )}
      >
        <Shield className="h-3.5 w-3.5" />
        <span className="truncate">{leftLabel}</span>
      </button>
    </div>
  );
}

interface DualBoardsLayoutProps {
  leftBoard: BattleshipBoardView;
  rightBoard: BattleshipBoardView;
  leftTitle: string;
  rightTitle: string;
  isPlacement: boolean;
  rightInteractive: boolean;
  lastShot: BattleshipLastShot | null;
  mobileTab: 'left' | 'right';
  onMobileTabChange: (tab: 'left' | 'right') => void;
  onShoot?: (row: number, col: number) => void;
}

function DualBoardsLayout({
  leftBoard,
  rightBoard,
  leftTitle,
  rightTitle,
  isPlacement,
  rightInteractive,
  lastShot,
  mobileTab,
  onMobileTabChange,
  onShoot,
}: DualBoardsLayoutProps): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2">
      <MobileBoardTabs
        activeTab={mobileTab}
        leftLabel={leftTitle}
        rightLabel={rightTitle}
        onSelect={onMobileTabChange}
      />

      <div className="mx-auto flex w-full max-w-4xl items-center justify-center gap-4 md:grid md:grid-cols-2">
        <div
          className={cn(
            'w-full max-w-[min(360px,54dvh)] justify-self-center md:block md:max-w-[min(410px,62dvh)]',
            mobileTab === 'left' ? 'block' : 'hidden',
          )}
        >
          <BattleshipGrid
            cells={leftBoard.cells}
            title={leftTitle}
            subtitle={
              isPlacement
                ? leftBoard.ready
                  ? 'Флот готовий'
                  : 'Розстановка…'
                : `Кораблів: ${leftBoard.shipsRemaining}/10`
            }
            lastShot={shotForBoard(lastShot, leftBoard)}
            compact
          />
        </div>

        <div
          className={cn(
            'w-full max-w-[min(360px,54dvh)] justify-self-center md:block md:max-w-[min(410px,62dvh)]',
            mobileTab === 'right' ? 'block' : 'hidden',
          )}
        >
          <BattleshipGrid
            cells={rightBoard.cells}
            title={rightTitle}
            subtitle={
              isPlacement
                ? rightBoard.ready
                  ? 'Флот готовий'
                  : 'Розстановка…'
                : rightInteractive
                  ? 'Ваш постріл'
                  : `Кораблів: ${rightBoard.shipsRemaining}/10`
            }
            interactive={rightInteractive}
            lastShot={shotForBoard(lastShot, rightBoard)}
            compact
            onCellClick={onShoot}
          />
        </div>
      </div>
    </div>
  );
}

export function BattleshipTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const view = isBattleshipView(roomState.gameView) ? roomState.gameView : null;
  const [mobileTab, setMobileTab] = useState<'left' | 'right'>('right');
  const [isShooting, setIsShooting] = useState(false);

  const isPlayer = roomState.me.role === 'player' && view?.myBoard !== null;
  const isMyTurn =
    view !== null &&
    isPlayer &&
    view.phase === 'playing' &&
    view.activePlayerId === roomState.me.id;

  useLastShotSound(view?.lastShot ?? null, isMuted);

  useEffect(() => {
    if (isMyTurn) {
      setMobileTab('right');
    }
  }, [isMyTurn]);

  const onlineMap = useMemo(
    () => new Map(roomState.participants.map((p) => [p.id, p.isConnected])),
    [roomState.participants],
  );

  const handleShoot = useCallback(
    async (row: number, col: number): Promise<void> => {
      if (!isMyTurn || roomState.isPaused || isShooting) return;
      setIsShooting(true);
      try {
        const move: BattleshipMove = { type: 'shoot', row, col };
        await onMove(move);
      } finally {
        setIsShooting(false);
      }
    },
    [isMyTurn, isShooting, onMove, roomState.isPaused],
  );

  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 text-sm text-textMuted">
        Завантаження поля морського бою...
      </div>
    );
  }

  const isPlacement = view.phase === 'placement';
  const canShootEnemy = isMyTurn && !roomState.isPaused && !isShooting;
  const leftBoard = isPlayer && view.myBoard ? view.myBoard : view.boards[0];
  const rightBoard = isPlayer && view.enemyBoard ? view.enemyBoard : view.boards[1];

  return (
    <div className="flex h-full w-full flex-col gap-2 overflow-hidden px-3 py-2 sm:px-5 sm:py-2.5">
      <FleetHeaderBar
        boards={view.boards}
        activePlayerId={view.activePlayerId}
        myPlayerId={roomState.me.id}
        onlineMap={onlineMap}
        activeReactions={activeReactions}
        isPlacementPhase={isPlacement}
      />

      {isPlacement && isPlayer && view.myBoard ? (
        <PlacementPanel
          myBoard={view.myBoard}
          serverShips={view.myShips ?? []}
          isPaused={roomState.isPaused}
          isMuted={isMuted}
          onMove={onMove}
        />
      ) : (
        <DualBoardsLayout
          leftBoard={leftBoard}
          rightBoard={rightBoard}
          leftTitle={isPlayer ? 'Ваш флот' : leftBoard.nickname}
          rightTitle={isPlayer ? 'Поле суперника' : rightBoard.nickname}
          isPlacement={isPlacement}
          rightInteractive={!isPlacement && canShootEnemy}
          lastShot={view.lastShot}
          mobileTab={mobileTab}
          onMobileTabChange={setMobileTab}
          onShoot={(row, col) => void handleShoot(row, col)}
        />
      )}

      {!isPlayer && (
        <div className="flex shrink-0 items-center justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-borderWarm bg-surface/90 px-3 py-1 text-xs font-medium text-textMuted">
            <Eye className="h-3.5 w-3.5 text-olive" />
            {isPlacement
              ? 'Гравці розставляють флоти...'
              : view.phase === 'finished'
                ? 'Режим глядача — усі кораблі відкрито'
                : 'Режим глядача — непідбиті кораблі приховані'}
          </span>
        </div>
      )}
    </div>
  );
}
