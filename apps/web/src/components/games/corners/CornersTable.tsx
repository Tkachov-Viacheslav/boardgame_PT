'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AckResponse, CornersCoord, CornersMove, CornersView } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playWoodCapture, playWoodMove } from '@/lib/sound';
import { CornersBoard } from './CornersBoard';
import { CornersPlayerBar } from './CornersPlayerBar';

function isCornersView(value: unknown): value is CornersView {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<CornersView>;
  return (
    Array.isArray(candidate.board) &&
    typeof candidate.players === 'object' &&
    candidate.players !== null &&
    Array.isArray(candidate.legalMoves) &&
    (candidate.turnColor === 'white' || candidate.turnColor === 'black')
  );
}

export function CornersTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const view = isCornersView(roomState.gameView) ? roomState.gameView : null;
  const [selectedCoord, setSelectedCoord] = useState<CornersCoord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const prevMoveCountRef = useRef<number>(view?.moveCount ?? 0);

  useEffect(() => {
    if (!view) return;
    if (view.moveCount > prevMoveCountRef.current && !isMuted) {
      if (view.lastMove?.isJump) {
        playWoodCapture();
      } else {
        playWoodMove();
      }
    }
    prevMoveCountRef.current = view.moveCount;
    setSelectedCoord(null);
  }, [isMuted, view]);

  useEffect(() => {
    if (!errorUk) return;
    const timer = window.setTimeout(() => setErrorUk(null), 2600);
    return () => window.clearTimeout(timer);
  }, [errorUk]);

  const submitMove = useCallback(
    async (from: CornersCoord, to: CornersCoord): Promise<void> => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setErrorUk(null);
      try {
        const payload: CornersMove = { type: 'move', from, to };
        const ack: AckResponse = await onMove(payload);
        if (!ack.ok) {
          setErrorUk(ack.errorUk ?? 'Не вдалося виконати хід');
        } else {
          setSelectedCoord(null);
        }
      } catch {
        setErrorUk('Помилка зʼєднання при надсиланні ходу');
      } finally {
        setIsSubmitting(false);
      }
    },
    [isSubmitting, onMove],
  );

  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 text-sm text-textMuted">
        Підготовка дошки Куточків…
      </div>
    );
  }

  const isMyTurn =
    roomState.me.role === 'player' && roomState.me.id === view.activePlayerId;
  const canInteract =
    isMyTurn &&
    !roomState.isPaused &&
    roomState.status === 'playing' &&
    view.result === null &&
    !isSubmitting;

  const handleCellClick = (row: number, col: number): void => {
    if (!canInteract) return;

    // Якщо вже вибрано фішку і клікнули на цільову клітинку — ходимо
    if (selectedCoord) {
      const matching = view.legalMoves.find(
        (m) =>
          m.from.row === selectedCoord.row &&
          m.from.col === selectedCoord.col &&
          m.to.row === row &&
          m.to.col === col,
      );
      if (matching) {
        void submitMove(matching.from, matching.to);
        return;
      }
      if (selectedCoord.row === row && selectedCoord.col === col) {
        setSelectedCoord(null);
        return;
      }
    }

    // Інакше вибираємо свою фішку, яка має ходи
    const hasMovesFrom = view.legalMoves.some(
      (m) => m.from.row === row && m.from.col === col,
    );
    if (hasMovesFrom) {
      setSelectedCoord({ row, col });
    } else {
      setSelectedCoord(null);
    }
  };

  const myIsBlack = view.myColor === 'black';
  const topPlayer = myIsBlack ? view.players.white : view.players.black;
  const bottomPlayer = myIsBlack ? view.players.black : view.players.white;
  const onlineMap = new Map(roomState.participants.map((p) => [p.id, p.isConnected]));

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 overflow-hidden px-1.5 py-1 sm:gap-2.5 sm:px-4 sm:py-2">
      <CornersPlayerBar
        player={topPlayer}
        isActiveTurn={view.result === null && view.activePlayerId === topPlayer.id}
        isOnline={onlineMap.get(topPlayer.id) ?? false}
        isMe={roomState.me.id === topPlayer.id}
        reaction={activeReactions[topPlayer.id]}
      />

      <CornersBoard
        board={view.board}
        legalMoves={view.legalMoves}
        lastMove={view.lastMove}
        selectedCoord={selectedCoord}
        myColor={view.myColor}
        canInteract={canInteract}
        onCellClick={handleCellClick}
      />

      <div className="flex w-full flex-col items-center gap-1 pl-12 sm:w-auto sm:pl-0">
        <CornersPlayerBar
          player={bottomPlayer}
          isActiveTurn={view.result === null && view.activePlayerId === bottomPlayer.id}
          isOnline={onlineMap.get(bottomPlayer.id) ?? false}
          isMe={roomState.me.id === bottomPlayer.id}
          reaction={activeReactions[bottomPlayer.id]}
        />

        {view.whitePendingEqualizer && (
          <p className="rounded-full bg-amber-500/15 px-3 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            Білі в куті! Останній хід чорних за нічию
          </p>
        )}

        {errorUk && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{errorUk}</p>
        )}
      </div>
    </div>
  );
}
