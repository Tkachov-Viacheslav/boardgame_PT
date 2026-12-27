'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AckResponse, ReversiMove, ReversiView } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playWoodCapture, playWoodMove } from '@/lib/sound';
import { ReversiBoard } from './ReversiBoard';
import { ReversiPlayerBar } from './ReversiPlayerBar';

function isReversiView(value: unknown): value is ReversiView {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<ReversiView>;
  return (
    Array.isArray(candidate.board) &&
    typeof candidate.players === 'object' &&
    candidate.players !== null &&
    Array.isArray(candidate.legalMoves) &&
    (candidate.turnColor === 'black' || candidate.turnColor === 'white')
  );
}

export function ReversiTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const view = isReversiView(roomState.gameView) ? roomState.gameView : null;
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const prevMoveCountRef = useRef<number>(view?.moveCount ?? 0);

  useEffect(() => {
    if (!view) return;
    if (view.moveCount > prevMoveCountRef.current && !isMuted) {
      if ((view.lastMove?.flipped.length ?? 0) >= 3) {
        playWoodCapture();
      } else {
        playWoodMove();
      }
    }
    prevMoveCountRef.current = view.moveCount;
  }, [isMuted, view]);

  useEffect(() => {
    if (!errorUk) return;
    const timer = window.setTimeout(() => setErrorUk(null), 2600);
    return () => window.clearTimeout(timer);
  }, [errorUk]);

  const handleCellClick = useCallback(
    async (row: number, col: number): Promise<void> => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setErrorUk(null);
      try {
        const payload: ReversiMove = { type: 'place', row, col };
        const ack: AckResponse = await onMove(payload);
        if (!ack.ok) {
          setErrorUk(ack.errorUk ?? 'Не вдалося виконати хід');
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
        Підготовка дошки Реверсі…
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

  const myIsWhite = view.myColor === 'white';
  const topPlayer = myIsWhite ? view.players.black : view.players.white;
  const bottomPlayer = myIsWhite ? view.players.white : view.players.black;
  const onlineMap = new Map(roomState.participants.map((p) => [p.id, p.isConnected]));
  const skippedPlayer = view.lastSkippedColor ? view.players[view.lastSkippedColor] : null;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 overflow-hidden px-1.5 py-1 sm:gap-2.5 sm:px-4 sm:py-2">
      <ReversiPlayerBar
        player={topPlayer}
        isActiveTurn={view.result === null && view.activePlayerId === topPlayer.id}
        isOnline={onlineMap.get(topPlayer.id) ?? false}
        isMe={roomState.me.id === topPlayer.id}
        reaction={activeReactions[topPlayer.id]}
      />

      <ReversiBoard
        board={view.board}
        legalMoves={view.legalMoves}
        lastMove={view.lastMove}
        myColor={view.myColor}
        canInteract={canInteract}
        onCellClick={(r, c) => {
          void handleCellClick(r, c);
        }}
      />

      <div className="flex w-full flex-col items-center gap-1 pl-12 sm:w-auto sm:pl-0">
        <ReversiPlayerBar
          player={bottomPlayer}
          isActiveTurn={view.result === null && view.activePlayerId === bottomPlayer.id}
          isOnline={onlineMap.get(bottomPlayer.id) ?? false}
          isMe={roomState.me.id === bottomPlayer.id}
          reaction={activeReactions[bottomPlayer.id]}
        />

        <div className="flex min-h-5 flex-wrap items-center justify-center gap-1.5">
          {view.anti && (
            <span className="inline-flex items-center rounded-full border border-amber-700/25 bg-amber-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 shadow-sm dark:border-amber-400/30 dark:bg-amber-950/60 dark:text-amber-200">
              Антиреверсі — перемагає менше фішок
            </span>
          )}
          {skippedPlayer && view.result === null && (
            <span className="inline-flex items-center rounded-full border border-terracotta/30 bg-terracotta/10 px-2.5 py-0.5 text-[11px] font-semibold text-terracotta">
              У {skippedPlayer.nickname} немає ходів — пропуск
            </span>
          )}
          {errorUk && (
            <span
              role="alert"
              className="inline-flex items-center rounded-full border border-terracotta/40 bg-terracotta/12 px-2.5 py-0.5 text-[11px] font-semibold text-terracotta"
            >
              {errorUk}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
