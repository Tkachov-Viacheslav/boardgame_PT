'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AckResponse, TicTacToeMark, TicTacToeView } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { cn } from '@/lib/cn';
import { playWoodCapture, playWoodMove } from '@/lib/sound';
import { TicTacToeBoard } from './TicTacToeBoard';

function isTicTacToeView(value: unknown): value is TicTacToeView {
  return (
    value !== null &&
    typeof value === 'object' &&
    'board' in value &&
    'turnMark' in value &&
    'boardSize' in value
  );
}

function PlayerPill({
  mark,
  nickname,
  isActive,
  isMe,
}: {
  mark: TicTacToeMark;
  nickname: string;
  isActive: boolean;
  isMe: boolean;
}): React.JSX.Element {
  const isX = mark === 'X';
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-2xl border px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:py-2 sm:text-sm',
        isActive
          ? isX
            ? 'border-terracotta bg-terracotta/12 text-textPrimary shadow-sm'
            : 'border-olive bg-olive/12 text-textPrimary shadow-sm'
          : 'border-borderWarm bg-surface/85 text-textMuted',
      )}
    >
      <span
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-lg font-extrabold',
          isX ? 'bg-terracotta text-onAccent' : 'bg-olive text-onAccent',
        )}
      >
        {mark}
      </span>
      <span className="max-w-[120px] truncate">{nickname}</span>
      {isMe && (
        <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-textMuted">
          Ви
        </span>
      )}
    </div>
  );
}

export function TicTacToeTable({
  roomState,
  isMuted,
  onMove,
}: GameTableSlotProps): React.JSX.Element {
  const view = isTicTacToeView(roomState.gameView) ? roomState.gameView : null;
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const prevMoveCountRef = useRef<number>(view?.moveCount ?? 0);

  useEffect(() => {
    if (!view) return;
    if (view.moveCount > prevMoveCountRef.current && !isMuted) {
      if (view.winningLine.length > 0) {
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
        const ack: AckResponse = await onMove({ type: 'place', row, col });
        if (!ack.ok) {
          setErrorUk(ack.errorUk ?? 'Не вдалося зробити хід');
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
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-textMuted">
        Підготовка поля…
      </div>
    );
  }

  const isSpectator = roomState.me.role === 'spectator';
  const isMyTurn = !isSpectator && view.myMark === view.turnMark;
  const canInteract =
    isMyTurn &&
    !roomState.isPaused &&
    roomState.status === 'playing' &&
    view.result === null &&
    !isSubmitting;

  const activePlayer = view.players[view.turnMark];
  const statusText = view.result
    ? view.result.reasonUk
    : isMyTurn
      ? `Ваш хід (${view.myMark === 'X' ? 'Хрестики' : 'Нулики'})`
      : `Хід гравця ${activePlayer.nickname} (${view.turnMark})`;

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-3 py-3 pb-16 sm:gap-4 sm:px-5 sm:pb-6">
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        <PlayerPill
          mark="X"
          nickname={view.players.X.nickname}
          isActive={view.result === null && view.turnMark === 'X'}
          isMe={view.myMark === 'X'}
        />
        <span className="text-xs font-bold uppercase tracking-wider text-textMuted">vs</span>
        <PlayerPill
          mark="O"
          nickname={view.players.O.nickname}
          isActive={view.result === null && view.turnMark === 'O'}
          isMe={view.myMark === 'O'}
        />
      </div>

      <p
        className={cn(
          'rounded-xl border px-3.5 py-1.5 text-center text-xs font-semibold sm:text-sm',
          isMyTurn && view.result === null
            ? 'border-terracotta/40 bg-terracotta/10 text-terracotta'
            : 'border-borderWarm bg-surface/80 text-textMuted',
        )}
      >
        {statusText}
      </p>

      <TicTacToeBoard
        board={view.board}
        boardSize={view.boardSize}
        lastMove={view.lastMove}
        winningLine={view.winningLine}
        canInteract={canInteract}
        myMark={view.myMark}
        onCellClick={(r, c) => void handleCellClick(r, c)}
      />

      {errorUk && (
        <p role="alert" className="rounded-xl border border-terracotta/35 bg-terracotta/10 px-3 py-1.5 text-xs font-semibold text-terracotta">
          {errorUk}
        </p>
      )}
    </div>
  );
}
