'use client';

import {
  findKingPos,
  samePos,
  type AckResponse,
  type ChessLegalMove,
  type ChessMove,
  type ChessPos,
  type ChessPromotionPiece,
  type ChessView,
} from '@boardgame/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playWoodCapture, playWoodMove } from '@/lib/sound';
import { ChessBoard, chessPosKey } from './ChessBoard';
import { ChessPlayerBar } from './ChessPlayerBar';
import { PromotionModal } from './PromotionModal';

function isChessView(value: unknown): value is ChessView {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<ChessView>;
  return (
    Array.isArray(candidate.board) &&
    typeof candidate.players === 'object' &&
    candidate.players !== null &&
    Array.isArray(candidate.legalMoves) &&
    typeof candidate.turnColor === 'string'
  );
}

function useChessMoveMaps(
  view: ChessView | null,
  canInteract: boolean,
  selectedPos: ChessPos | null,
) {
  const movableKeys = useMemo(() => {
    const keys = new Set<string>();
    if (view && canInteract) {
      view.legalMoves.forEach((move) => keys.add(chessPosKey(move.from)));
    }
    return keys;
  }, [view, canInteract]);

  const targetMoves = useMemo(() => {
    const map = new Map<string, ChessLegalMove>();
    if (view && canInteract && selectedPos) {
      view.legalMoves.forEach((move) => {
        if (samePos(move.from, selectedPos)) {
          map.set(chessPosKey(move.to), move);
        }
      });
    }
    return map;
  }, [view, canInteract, selectedPos]);

  return { movableKeys, targetMoves };
}

function useMoveSubmitter(
  onMove: (move: unknown) => Promise<AckResponse>,
  isMuted: boolean,
  onSuccess: () => void,
) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitMove = useCallback(
    async (move: ChessLegalMove, promotion?: ChessPromotionPiece): Promise<void> => {
      setIsSubmitting(true);
      try {
        const payload: ChessMove = promotion
          ? { from: move.from, to: move.to, promotion }
          : { from: move.from, to: move.to };
        const ack = await onMove(payload);
        if (ack.ok && !isMuted) {
          if (move.isCapture) {
            playWoodCapture();
          } else {
            playWoodMove();
          }
        }
        if (ack.ok) {
          onSuccess();
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [onMove, isMuted, onSuccess],
  );

  return { isSubmitting, submitMove };
}

interface UseChessInteractionArgs {
  view: ChessView | null;
  isMyTurn: boolean;
  isPaused: boolean;
  isMuted: boolean;
  onMove: (move: unknown) => Promise<AckResponse>;
}

function useChessInteraction({
  view,
  isMyTurn,
  isPaused,
  isMuted,
  onMove,
}: UseChessInteractionArgs) {
  const [selectedPos, setSelectedPos] = useState<ChessPos | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<ChessLegalMove | null>(null);
  const clearSelection = useCallback(() => {
    setSelectedPos(null);
    setPendingPromotion(null);
  }, []);

  const { isSubmitting, submitMove } = useMoveSubmitter(onMove, isMuted, clearSelection);
  const canInteract =
    view !== null && isMyTurn && !isPaused && view.result === null && !isSubmitting;
  const { movableKeys, targetMoves } = useChessMoveMaps(view, canInteract, selectedPos);

  useEffect(() => {
    if (!view || !isMyTurn || view.result !== null) {
      clearSelection();
      return;
    }
    setSelectedPos((prev) =>
      prev && view.legalMoves.some((m) => samePos(m.from, prev)) ? prev : null,
    );
  }, [view, isMyTurn, clearSelection]);

  const handleSquareTap = useCallback(
    (pos: ChessPos): void => {
      if (!canInteract) return;
      const key = chessPosKey(pos);
      const chosenMove = targetMoves.get(key);
      if (chosenMove) {
        if (chosenMove.requiresPromotion) setPendingPromotion(chosenMove);
        else void submitMove(chosenMove);
        return;
      }
      setSelectedPos((prev) =>
        movableKeys.has(key) ? (prev && samePos(prev, pos) ? null : pos) : null,
      );
    },
    [canInteract, targetMoves, movableKeys, submitMove],
  );

  return {
    selectedPos,
    pendingPromotion,
    canInteract,
    movableKeys,
    targetMoves,
    handleSquareTap,
    handlePromotionSelect: (piece: ChessPromotionPiece) => {
      if (pendingPromotion) void submitMove(pendingPromotion, piece);
    },
    handlePromotionCancel: () => setPendingPromotion(null),
  };
}

export function ChessTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): JSX.Element {
  const view = isChessView(roomState.gameView) ? roomState.gameView : null;
  const isMyTurn =
    view !== null &&
    roomState.me.role === 'player' &&
    roomState.me.id === view.activePlayerId;

  const interaction = useChessInteraction({
    view,
    isMyTurn,
    isPaused: roomState.isPaused,
    isMuted,
    onMove,
  });

  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 text-sm text-textMuted">
        Завантаження шахової дошки...
      </div>
    );
  }

  const isFlipped =
    roomState.me.role === 'player' && roomState.me.id === view.players.black.id;
  const topPlayer = isFlipped ? view.players.white : view.players.black;
  const bottomPlayer = isFlipped ? view.players.black : view.players.white;
  const onlineMap = new Map(roomState.participants.map((p) => [p.id, p.isConnected]));
  const checkedKingPos = view.inCheckColor ? findKingPos(view.board, view.inCheckColor) : null;
  const checkedKingKey = checkedKingPos ? chessPosKey(checkedKingPos) : null;
  const showCheckBadge = view.inCheckColor !== null && view.result === null;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 overflow-hidden px-1 py-1 sm:gap-2.5 sm:px-4 sm:py-2">
      <ChessPlayerBar
        player={topPlayer}
        isActiveTurn={view.activePlayerId === topPlayer.id}
        isOnline={onlineMap.get(topPlayer.id) ?? false}
        isMe={roomState.me.id === topPlayer.id}
        position="top"
        reaction={activeReactions[topPlayer.id]}
      />
      <ChessBoard
        board={view.board}
        isFlipped={isFlipped}
        selectedPos={interaction.selectedPos}
        movableKeys={interaction.movableKeys}
        targetMoves={interaction.targetMoves}
        lastMove={view.lastMove}
        checkedKingKey={checkedKingKey}
        canInteract={interaction.canInteract}
        onSquareTap={interaction.handleSquareTap}
      />
      <div className="flex w-full flex-col items-center gap-1 pl-12 sm:w-auto sm:pl-0">
        <ChessPlayerBar
          player={bottomPlayer}
          isActiveTurn={view.activePlayerId === bottomPlayer.id}
          isOnline={onlineMap.get(bottomPlayer.id) ?? false}
          isMe={roomState.me.id === bottomPlayer.id}
          position="bottom"
          reaction={activeReactions[bottomPlayer.id]}
        />
        <div className="flex h-5 items-center justify-center">
          {showCheckBadge && (
            <span className="inline-flex items-center rounded-full border border-[#C83E2B]/40 bg-[#C83E2B]/12 px-3 py-0.5 text-xs font-bold text-[#B33120]">
              Шах!
            </span>
          )}
        </div>
      </div>
      <PromotionModal
        isOpen={interaction.pendingPromotion !== null}
        color={view.turnColor}
        onSelect={interaction.handlePromotionSelect}
        onCancel={interaction.handlePromotionCancel}
      />
    </div>
  );
}
