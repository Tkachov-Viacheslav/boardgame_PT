'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AckResponse,
  DominoMove,
  DominoSide,
  DominoTile as DominoTileModel,
  DominoView,
  ParticipantView,
} from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playWoodMove } from '@/lib/sound';
import { DominoChainArea } from './DominoChainArea';
import { DominoHandBar } from './DominoHandBar';
import { DominoOpponentStrip } from './DominoOpponentStrip';
import {
  getDominoStatusText,
  isDominoView,
  orderDominoOpponents,
} from './dominoMeta';

function useDominoMoveSubmit(
  onMove: (move: unknown) => Promise<AckResponse>,
  isMuted: boolean,
) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  useEffect(() => {
    if (!errorUk) {
      return;
    }
    const timer = window.setTimeout(() => setErrorUk(null), 3200);
    return () => window.clearTimeout(timer);
  }, [errorUk]);

  const submitMove = useCallback(
    async (move: DominoMove, withWoodSound: boolean): Promise<void> => {
      if (isSubmitting) {
        return;
      }
      setIsSubmitting(true);
      setErrorUk(null);
      if (withWoodSound && !isMuted) {
        playWoodMove();
      }
      try {
        const ack = await onMove(move);
        if (!ack.ok) {
          setErrorUk(ack.errorUk ?? 'Не вдалося виконати хід');
        }
      } catch {
        setErrorUk('Помилка зʼєднання при надсиланні ходу');
      } finally {
        setIsSubmitting(false);
      }
    },
    [isMuted, isSubmitting, onMove],
  );

  return { isSubmitting, errorUk, submitMove };
}

function useParticipantsMap(
  participants: readonly ParticipantView[],
): Record<string, ParticipantView> {
  return useMemo(() => {
    const map: Record<string, ParticipantView> = {};
    participants.forEach((participant) => {
      map[participant.id] = participant;
    });
    return map;
  }, [participants]);
}

function DominoTableContent({
  view,
  roomState,
  activeReactions,
  isMuted,
  onMove,
}: GameTableSlotProps & { view: DominoView }): React.JSX.Element {
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const { isSubmitting, errorUk, submitMove } = useDominoMoveSubmit(onMove, isMuted);
  const participantsById = useParticipantsMap(roomState.participants);
  const isSpectator = roomState.me.role === 'spectator';

  useEffect(() => {
    setSelectedTileId(null);
  }, [view.activePlayerId, view.chain.length, view.myHand.length]);

  const isMyTurn = !isSpectator && view.activePlayerId === roomState.me.id;
  const isDisabled =
    isSpectator || roomState.isPaused || roomState.status !== 'playing' || Boolean(view.result) || isSubmitting;
  const isChoosingSide = Boolean(selectedTileId && !isDisabled && isMyTurn);
  const playableTileIds = useMemo(
    () => new Set(view.legalActions.playableMoves.map((move) => move.tileId)),
    [view.legalActions.playableMoves],
  );

  function handleTileTap(tile: DominoTileModel): void {
    if (isDisabled || !isMyTurn) {
      return;
    }
    const playable = view.legalActions.playableMoves.find((move) => move.tileId === tile.id);
    const firstSide = playable?.sides[0];
    if (!playable || !firstSide) {
      return;
    }
    if (view.chain.length === 0 || playable.sides.length === 1) {
      setSelectedTileId(null);
      void submitMove({ type: 'play', tileId: tile.id, side: firstSide }, true);
      return;
    }
    setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
  }

  function handleChooseSide(side: DominoSide): void {
    if (!selectedTileId || isDisabled) {
      setSelectedTileId(null);
      return;
    }
    const tileId = selectedTileId;
    setSelectedTileId(null);
    void submitMove({ type: 'play', tileId, side }, true);
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-table px-2 pb-1.5 pt-1 sm:px-5 sm:pb-3 sm:pt-2">
      <div data-felt-table="true" className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border-[4px] border-borderWarm bg-gradient-to-b from-[#EFE6D5] to-[#E5DAC6] shadow-[inset_0_2px_16px_rgba(58,44,32,0.09)] dark:from-[#26201B] dark:to-[#1F1A15] dark:shadow-[inset_0_2px_16px_rgba(0,0,0,0.45)] sm:rounded-[44px] sm:border-[5px]">
        <DominoOpponentStrip
          opponents={orderDominoOpponents(view.players, roomState.me.id)}
          participantsById={participantsById}
          activeReactions={activeReactions}
        />
        <DominoChainArea
          chain={view.chain}
          leftEnd={view.leftEnd}
          rightEnd={view.rightEnd}
          boneyardCount={view.boneyardCount}
          statusText={getDominoStatusText(view, roomState.me.id, isSpectator, roomState.isPaused)}
          isMyTurn={isMyTurn}
          isChoosingSide={isChoosingSide}
          onChooseSide={handleChooseSide}
          onCancelSelection={() => setSelectedTileId(null)}
        />
        {errorUk && (
          <div
            role="alert"
            className="pointer-events-none absolute bottom-2 left-1/2 z-30 -translate-x-1/2 rounded-full border border-terracotta/40 bg-surface px-3.5 py-1 text-xs font-semibold text-terracotta shadow-md"
          >
            {errorUk}
          </div>
        )}
      </div>
      <DominoHandBar
        isSpectator={isSpectator}
        tiles={view.myHand}
        playableTileIds={playableTileIds}
        selectedTileId={selectedTileId}
        isMyTurn={isMyTurn}
        isInteractive={!isDisabled}
        canDraw={!isDisabled && view.legalActions.canDraw}
        canPass={!isDisabled && view.legalActions.canPass}
        onTileTap={handleTileTap}
        onDraw={() => void submitMove({ type: 'draw' }, true)}
        onPass={() => void submitMove({ type: 'pass' }, false)}
      />
    </div>
  );
}

export function DominoTable(props: GameTableSlotProps): React.JSX.Element {
  const view = isDominoView(props.roomState.gameView) ? props.roomState.gameView : null;
  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-table p-4 text-sm font-medium text-textMuted">
        Завантаження столу «Доміно»…
      </div>
    );
  }
  return <DominoTableContent {...props} view={view} />;
}
