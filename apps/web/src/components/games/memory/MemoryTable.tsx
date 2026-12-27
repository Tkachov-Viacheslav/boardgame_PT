'use client';

import { useMemo } from 'react';
import {
  MEMORY_OWL_NAMES_UK,
  type MemoryBoardSize,
  type MemoryCardView,
  type MemoryLastMatch,
  type ParticipantView,
} from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { cn } from '@/lib/cn';
import { MemoryCardTile } from './MemoryCardTile';
import { MemoryScoreStrip } from './MemoryScoreStrip';
import {
  getMemoryStatusText,
  isMemoryView,
  useMatchSound,
  useMemoryFlip,
  useMismatchPeek,
} from './useMemoryTable';

function getGridClasses(boardSize: MemoryBoardSize): string {
  if (boardSize === '6x6') {
    return 'aspect-square w-[min(100%,calc(100dvh-205px),580px)] grid-cols-6 grid-rows-6 gap-1 sm:gap-2';
  }
  if (boardSize === '4x5') {
    return 'w-[min(100%,calc((100dvh-210px)*0.8),460px)] sm:w-[min(100%,calc((100dvh-210px)*1.25),640px)] grid-cols-4 sm:grid-cols-5 gap-1.5 sm:gap-2.5';
  }
  return 'aspect-square w-[min(100%,calc(100dvh-210px),540px)] grid-cols-4 grid-rows-4 gap-2 sm:gap-3';
}

function MemoryCardGrid({
  boardSize,
  cards,
  peekMap,
  canFlipSet,
  lastMatchedSet,
  onFlip,
}: {
  boardSize: MemoryBoardSize;
  cards: readonly MemoryCardView[];
  peekMap: Map<number, number>;
  canFlipSet: Set<number>;
  lastMatchedSet: Set<number>;
  onFlip: (index: number) => void;
}): React.JSX.Element {
  const compact = boardSize === '6x6';
  return (
    <div className="flex min-h-0 w-full flex-1 items-center justify-center px-2.5 py-1.5 sm:px-6 sm:py-2">
      <div
        role="grid"
        aria-label={`Поле Меморі із совами ${boardSize}`}
        className={cn('grid', getGridClasses(boardSize))}
      >
        {cards.map((card) => {
          const peekOwlId = !card.isRevealed ? (peekMap.get(card.index) ?? null) : null;
          const isMismatchPeek = peekOwlId !== null;
          return (
            <MemoryCardTile
              key={card.index}
              card={card}
              displayOwlId={card.owlId ?? peekOwlId}
              isFaceUp={card.isRevealed || card.isMatched || isMismatchPeek}
              isMismatchPeek={isMismatchPeek}
              isLastMatched={card.isMatched && lastMatchedSet.has(card.index)}
              canFlip={canFlipSet.has(card.index)}
              compact={compact}
              onFlip={onFlip}
            />
          );
        })}
      </div>
    </div>
  );
}

function MemoryStatusBar({
  statusText,
  matchedPairs,
  totalPairs,
  lastMatch,
  comboBonus,
}: {
  statusText: string;
  matchedPairs: number;
  totalPairs: number;
  lastMatch: MemoryLastMatch | null;
  comboBonus: boolean;
}): React.JSX.Element {
  const lastOwlName = lastMatch ? (MEMORY_OWL_NAMES_UK[lastMatch.owlId] ?? null) : null;

  return (
    <div className="flex w-full shrink-0 flex-wrap items-center justify-center gap-1.5 pl-14 pr-3 pb-2 pt-1 sm:gap-2 sm:px-3 sm:pb-3">
      <span className="rounded-full border border-borderWarm bg-surface/90 px-3 py-1 text-xs font-semibold text-textPrimary shadow-sm sm:text-sm">
        {statusText}
      </span>
      <span className="rounded-full bg-olive/15 px-2.5 py-1 text-xs font-bold text-[#3A4D35] dark:bg-olive/25 dark:text-[#B9D8AF] sm:text-sm">
        Пар: {matchedPairs} / {totalPairs}
      </span>
      {lastMatch && lastOwlName && (
        <span className="hidden rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-900 dark:text-amber-200 sm:inline-flex sm:items-center sm:gap-1">
          {lastOwlName}
          {comboBonus && lastMatch.streak >= 2 && (
            <span>• Серія {lastMatch.streak} (+{lastMatch.pointsEarned})</span>
          )}
        </span>
      )}
    </div>
  );
}

export function MemoryTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const view = isMemoryView(roomState.gameView) ? roomState.gameView : null;
  const isSpectator = roomState.me.role === 'spectator';
  const { peekMap, clearPeek } = useMismatchPeek(view);
  const { isSubmitting, errorUk, submitFlip } = useMemoryFlip(onMove, isMuted, clearPeek);
  useMatchSound(view?.matchedPairs ?? null, isMuted);

  const participantsById = useMemo(() => {
    const map: Record<string, ParticipantView> = {};
    roomState.participants.forEach((p) => { map[p.id] = p; });
    return map;
  }, [roomState.participants]);

  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-table p-4 text-sm font-medium text-textMuted">
        Завантаження столу «Меморі із совами»…
      </div>
    );
  }

  const isDisabled =
    isSpectator || roomState.isPaused || roomState.status !== 'playing' || Boolean(view.result) || isSubmitting;
  const canFlipSet = new Set<number>(isDisabled ? [] : view.canFlipIndices);
  const lastMatchedSet = new Set<number>(view.lastMatch?.indices ?? []);
  const statusText = getMemoryStatusText(view, roomState.me.id, isSpectator, roomState.isPaused);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-table px-2 pb-2 pt-1 sm:px-5 sm:pb-3 sm:pt-2">
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-between overflow-hidden rounded-[28px] border-[4px] border-borderWarm bg-felt shadow-[inset_0_2px_16px_rgba(58,44,32,0.08)] dark:shadow-[inset_0_2px_16px_rgba(0,0,0,0.45)] sm:rounded-[44px] sm:border-[5px]">
        <MemoryScoreStrip
          players={view.players}
          comboBonus={view.comboBonus}
          selfPlayerId={roomState.me.id}
          participantsById={participantsById}
          activeReactions={activeReactions}
        />
        <MemoryCardGrid
          boardSize={view.boardSize}
          cards={view.cards}
          peekMap={peekMap}
          canFlipSet={canFlipSet}
          lastMatchedSet={lastMatchedSet}
          onFlip={(idx) => { if (!isDisabled && canFlipSet.has(idx)) void submitFlip(idx); }}
        />
        <MemoryStatusBar
          statusText={statusText}
          matchedPairs={view.matchedPairs}
          totalPairs={view.totalPairs}
          lastMatch={view.lastMatch}
          comboBonus={view.comboBonus}
        />
        {errorUk && (
          <div
            role="alert"
            className="pointer-events-none absolute bottom-11 left-1/2 z-30 -translate-x-1/2 rounded-full border border-terracotta/40 bg-surface px-3.5 py-1 text-xs font-semibold text-terracotta shadow-md"
          >
            {errorUk}
          </div>
        )}
      </div>
    </div>
  );
}
