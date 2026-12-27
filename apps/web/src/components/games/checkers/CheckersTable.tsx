'use client';

import {
  posEquals,
  type AckResponse,
  type CheckersMove,
  type CheckersPos,
  type CheckersView,
} from '@boardgame/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playWoodCapture, playWoodMove } from '@/lib/sound';
import { CheckersBoard, posKey } from './CheckersBoard';
import { CheckersPlayerBar } from './CheckersPlayerBar';

function isCheckersView(value: unknown): value is CheckersView {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<CheckersView>;
  return (
    Array.isArray(candidate.board) &&
    typeof candidate.players === 'object' &&
    candidate.players !== null &&
    Array.isArray(candidate.legalMoves) &&
    Array.isArray(candidate.pendingCaptured)
  );
}

function getStatusHint(
  isMyTurn: boolean,
  hasResult: boolean,
  mustContinueFrom: CheckersPos | null,
  hasMandatoryCapture: boolean,
): string | null {
  if (!isMyTurn || hasResult) {
    return null;
  }
  if (mustContinueFrom) {
    return 'Продовжуйте серію биття';
  }
  return hasMandatoryCapture ? 'Обовʼязкове биття' : null;
}

interface UseCheckersInteractionArgs {
  view: CheckersView | null;
  isMyTurn: boolean;
  isPaused: boolean;
  isMuted: boolean;
  onMove: (move: unknown) => Promise<AckResponse>;
}

function useCheckersInteraction({
  view,
  isMyTurn,
  isPaused,
  isMuted,
  onMove,
}: UseCheckersInteractionArgs) {
  const [selectedPos, setSelectedPos] = useState<CheckersPos | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const mustContinueFrom = view?.mustContinueFrom ?? null;
  const canInteract =
    view !== null && isMyTurn && !isPaused && view.result === null && !isSubmitting;

  useEffect(() => {
    if (!view || !isMyTurn || view.result !== null) {
      setSelectedPos(null);
      return;
    }
    if (mustContinueFrom) {
      setSelectedPos(mustContinueFrom);
      return;
    }
    setSelectedPos((prev) =>
      prev && view.legalMoves.some((m) => posEquals(m.from, prev)) ? prev : null,
    );
  }, [view, isMyTurn, mustContinueFrom]);

  const movableKeys = useMemo(() => {
    const keys = new Set<string>();
    if (view && canInteract) {
      view.legalMoves.forEach((m) => keys.add(posKey(m.from)));
    }
    return keys;
  }, [view, canInteract]);

  const targetKeys = useMemo(() => {
    const keys = new Set<string>();
    if (view && canInteract && selectedPos) {
      view.legalMoves.forEach((m) => {
        if (posEquals(m.from, selectedPos)) {
          keys.add(posKey(m.to));
        }
      });
    }
    return keys;
  }, [view, canInteract, selectedPos]);

  const handleSquareTap = useCallback(
    async (pos: CheckersPos): Promise<void> => {
      if (!view || !canInteract) {
        return;
      }
      const chosenMove = selectedPos
        ? view.legalMoves.find(
            (m) => posEquals(m.from, selectedPos) && posEquals(m.to, pos),
          )
        : undefined;

      if (chosenMove) {
        setIsSubmitting(true);
        try {
          const payload: CheckersMove = { from: chosenMove.from, to: chosenMove.to };
          const ack = await onMove(payload);
          if (ack.ok && !isMuted) {
            if (chosenMove.isCapture) {
              playWoodCapture();
            } else {
              playWoodMove();
            }
          }
          if (ack.ok && !mustContinueFrom) {
            setSelectedPos(null);
          }
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      if (mustContinueFrom) {
        setSelectedPos(mustContinueFrom);
        return;
      }
      if (movableKeys.has(posKey(pos))) {
        setSelectedPos((prev) => (prev && posEquals(prev, pos) ? null : pos));
      } else {
        setSelectedPos(null);
      }
    },
    [view, canInteract, selectedPos, onMove, isMuted, mustContinueFrom, movableKeys],
  );

  return { selectedPos, canInteract, movableKeys, targetKeys, handleSquareTap };
}

export function CheckersTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const view = isCheckersView(roomState.gameView) ? roomState.gameView : null;
  const isMyTurn =
    view !== null &&
    roomState.me.role === 'player' &&
    roomState.me.id === view.activePlayerId;

  const { selectedPos, canInteract, movableKeys, targetKeys, handleSquareTap } =
    useCheckersInteraction({
      view,
      isMyTurn,
      isPaused: roomState.isPaused,
      isMuted,
      onMove,
    });

  const pendingCapturedKeys = useMemo(() => {
    const keys = new Set<string>();
    view?.pendingCaptured.forEach((pos) => keys.add(posKey(pos)));
    return keys;
  }, [view]);

  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 text-sm text-textMuted">
        Завантаження шашкової дошки...
      </div>
    );
  }

  const isFlipped =
    roomState.me.role === 'player' && roomState.me.id === view.players.black.id;
  const topPlayer = isFlipped ? view.players.white : view.players.black;
  const bottomPlayer = isFlipped ? view.players.black : view.players.white;
  const onlineMap = new Map(roomState.participants.map((p) => [p.id, p.isConnected]));
  const hasMandatoryCapture = isMyTurn && view.legalMoves.some((m) => m.isCapture);
  const statusHint = getStatusHint(
    isMyTurn,
    view.result !== null,
    view.mustContinueFrom,
    hasMandatoryCapture,
  );

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 overflow-hidden px-1 py-1 sm:gap-2.5 sm:px-4 sm:py-2">
      <CheckersPlayerBar
        player={topPlayer}
        isActiveTurn={view.activePlayerId === topPlayer.id}
        isOnline={onlineMap.get(topPlayer.id) ?? false}
        isMe={roomState.me.id === topPlayer.id}
        position="top"
        reaction={activeReactions[topPlayer.id]}
      />

      <CheckersBoard
        board={view.board}
        isFlipped={isFlipped}
        selectedPos={selectedPos}
        movableKeys={movableKeys}
        targetKeys={targetKeys}
        pendingCapturedKeys={pendingCapturedKeys}
        lastMove={view.lastMove}
        hasMandatoryCapture={hasMandatoryCapture}
        canInteract={canInteract}
        onSquareTap={(pos) => {
          void handleSquareTap(pos);
        }}
      />

      <div className="flex w-full flex-col items-center gap-1 pl-12 sm:w-auto sm:pl-0">
        <CheckersPlayerBar
          player={bottomPlayer}
          isActiveTurn={view.activePlayerId === bottomPlayer.id}
          isOnline={onlineMap.get(bottomPlayer.id) ?? false}
          isMe={roomState.me.id === bottomPlayer.id}
          position="bottom"
          reaction={activeReactions[bottomPlayer.id]}
        />
        <div className="flex min-h-5 flex-wrap items-center justify-center gap-1.5">
          {view.giveaway && (
            <span className="inline-flex items-center rounded-full border border-amber-700/25 bg-amber-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 shadow-sm dark:border-amber-400/30 dark:bg-amber-950/60 dark:text-amber-200">
              Піддавки — першим позбудьтеся шашок
            </span>
          )}
          {statusHint && (
            <span className="inline-flex items-center rounded-full border border-terracotta/30 bg-terracotta/10 px-3 py-0.5 text-xs font-semibold text-terracotta">
              {statusHint}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
