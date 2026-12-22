'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  canPlaceTetrisPiece,
  findTetrisDropRow,
  getTetrisGravityMs,
  getTetrisSpawnPos,
  TETRIS_MAX_DROP_BONUS,
  tryRotateTetrisSRS,
  type AckResponse,
  type TetrisMove,
  type TetrisPieceType,
  type TetrisPlayerView,
  type TetrisRotation,
} from '@boardgame/shared';
import { playWoodCapture, playWoodMove } from '@/lib/sound';

const LOCK_DELAY_MS = 1000;

export interface ActivePieceState {
  readonly piece: TetrisPieceType;
  readonly rotation: TetrisRotation;
  readonly row: number;
  readonly col: number;
  readonly dropBonus: number;
  readonly pieceIndex: number;
}

export interface UseTetrisEngineOptions {
  player: TetrisPlayerView | null;
  isPaused: boolean;
  isFinished: boolean;
  isMuted: boolean;
  onMove: (move: TetrisMove) => Promise<AckResponse>;
}

export interface TetrisEngineApi {
  active: ActivePieceState | null;
  ghostRow: number | null;
  moveHorizontal: (deltaCol: -1 | 1) => void;
  softDrop: () => void;
  rotate: (direction: 1 | -1) => void;
  hardDrop: () => void;
}

function createSpawnState(
  piece: TetrisPieceType,
  pieceIndex: number,
): ActivePieceState {
  const spawn = getTetrisSpawnPos(piece);
  return {
    piece,
    rotation: 0,
    row: spawn.row,
    col: spawn.col,
    dropBonus: 0,
    pieceIndex,
  };
}

export function useTetrisEngine({
  player,
  isPaused,
  isFinished,
  isMuted,
  onMove,
}: UseTetrisEngineOptions): TetrisEngineApi {
  const [active, setActive] = useState<ActivePieceState | null>(null);
  const activeRef = useRef<ActivePieceState | null>(null);
  const playerRef = useRef<TetrisPlayerView | null>(player);
  const lockedIndexRef = useRef<number | null>(null);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  playerRef.current = player;

  const clearLockTimer = useCallback(() => {
    if (lockTimerRef.current !== null) {
      clearTimeout(lockTimerRef.current);
      lockTimerRef.current = null;
    }
  }, []);

  const updateActive = useCallback((next: ActivePieceState | null) => {
    activeRef.current = next;
    setActive(next);
  }, []);

  const commitLock = useCallback(
    (stateToLock: ActivePieceState) => {
      const p = playerRef.current;
      if (!p || p.eliminated || p.finishedSprint) return;
      if (lockedIndexRef.current === stateToLock.pieceIndex) return;

      clearLockTimer();
      const landedRow =
        findTetrisDropRow(
          p.board,
          stateToLock.piece,
          stateToLock.rotation,
          stateToLock.col,
          stateToLock.row,
        ) ?? stateToLock.row;

      lockedIndexRef.current = stateToLock.pieceIndex;
      if (!isMuted) {
        playWoodMove();
      }
      void onMove({
        type: 'place',
        pieceIndex: stateToLock.pieceIndex,
        useHold: false,
        rotation: stateToLock.rotation,
        row: landedRow,
        col: stateToLock.col,
        dropBonus: Math.min(TETRIS_MAX_DROP_BONUS, stateToLock.dropBonus),
      }).then((res) => {
        if (!res.ok) {
          lockedIndexRef.current = null;
        }
      });
    },
    [clearLockTimer, isMuted, onMove],
  );

  const syncLockTimer = useCallback(
    (candidate: ActivePieceState) => {
      const p = playerRef.current;
      if (!p) return;
      const grounded = !canPlaceTetrisPiece(
        p.board,
        candidate.piece,
        candidate.rotation,
        candidate.row + 1,
        candidate.col,
      );
      if (!grounded) {
        clearLockTimer();
        return;
      }
      // Рівно 1 секунда з моменту торкання без скидання таймера при рухах
      if (lockTimerRef.current !== null) {
        return;
      }
      lockTimerRef.current = setTimeout(() => {
        lockTimerRef.current = null;
        const latest = activeRef.current;
        if (latest && latest.pieceIndex === candidate.pieceIndex) {
          commitLock(latest);
        }
      }, LOCK_DELAY_MS);
    },
    [clearLockTimer, commitLock],
  );

  // Синхронізація при появі нової фігури з сервера
  useEffect(() => {
    clearLockTimer();
    if (!player || player.eliminated || player.finishedSprint || isFinished) {
      lockedIndexRef.current = null;
      updateActive(null);
      return;
    }

    lockedIndexRef.current = null;
    const spawned = createSpawnState(player.currentPiece, player.pieceIndex);

    if (
      !canPlaceTetrisPiece(
        player.board,
        spawned.piece,
        spawned.rotation,
        spawned.row,
        spawned.col,
      )
    ) {
      updateActive(null);
      lockedIndexRef.current = player.pieceIndex;
      void onMove({ type: 'topOut', pieceIndex: player.pieceIndex });
      return;
    }

    updateActive(spawned);
  }, [
    player?.pieceIndex,
    player?.eliminated,
    player?.finishedSprint,
    isFinished,
    clearLockTimer,
    onMove,
    updateActive,
  ]);

  // Звук очищення ліній при відповіді сервера
  const prevLinesRef = useRef<number>(player?.lines ?? 0);
  useEffect(() => {
    if (!player) return;
    if (player.lines > prevLinesRef.current && !isMuted) {
      playWoodCapture();
    }
    prevLinesRef.current = player.lines;
  }, [player?.lines, isMuted]);

  const canInteract = useCallback((): boolean => {
    const p = playerRef.current;
    const cur = activeRef.current;
    return Boolean(
      p &&
        cur &&
        !isPaused &&
        !isFinished &&
        !p.eliminated &&
        !p.finishedSprint &&
        lockedIndexRef.current !== cur.pieceIndex,
    );
  }, [isPaused, isFinished]);

  const moveHorizontal = useCallback(
    (deltaCol: -1 | 1) => {
      if (!canInteract()) return;
      const p = playerRef.current!;
      const cur = activeRef.current!;
      if (!canPlaceTetrisPiece(p.board, cur.piece, cur.rotation, cur.row, cur.col + deltaCol)) {
        return;
      }
      const next: ActivePieceState = { ...cur, col: cur.col + deltaCol };
      updateActive(next);
      syncLockTimer(next);
    },
    [canInteract, syncLockTimer, updateActive],
  );

  const softDrop = useCallback(() => {
    if (!canInteract()) return;
    const p = playerRef.current!;
    const cur = activeRef.current!;
    if (canPlaceTetrisPiece(p.board, cur.piece, cur.rotation, cur.row + 1, cur.col)) {
      const next: ActivePieceState = {
        ...cur,
        row: cur.row + 1,
        dropBonus: Math.min(TETRIS_MAX_DROP_BONUS, cur.dropBonus + 1),
      };
      updateActive(next);
      syncLockTimer(next);
    } else {
      syncLockTimer(cur);
    }
  }, [canInteract, syncLockTimer, updateActive]);

  const rotate = useCallback(
    (direction: 1 | -1) => {
      if (!canInteract()) return;
      const p = playerRef.current!;
      const cur = activeRef.current!;
      const rotated = tryRotateTetrisSRS(
        p.board,
        cur.piece,
        cur.rotation,
        cur.row,
        cur.col,
        direction,
      );
      if (!rotated) return;
      const next: ActivePieceState = {
        ...cur,
        rotation: rotated.rotation,
        row: rotated.row,
        col: rotated.col,
      };
      updateActive(next);
      syncLockTimer(next);
    },
    [canInteract, syncLockTimer, updateActive],
  );

  const hardDrop = useCallback(() => {
    if (!canInteract()) return;
    const p = playerRef.current!;
    const cur = activeRef.current!;
    const dropRow = findTetrisDropRow(p.board, cur.piece, cur.rotation, cur.col, cur.row);
    if (dropRow === null) return;
    const distance = Math.max(0, dropRow - cur.row);
    const landed: ActivePieceState = {
      ...cur,
      row: dropRow,
      dropBonus: Math.min(TETRIS_MAX_DROP_BONUS, cur.dropBonus + distance * 2),
    };
    updateActive(landed);
    commitLock(landed);
  }, [canInteract, commitLock, updateActive]);

  // Гравітація за рівнем (із фіксованою 1 с затримкою фіксації при торканні)
  useEffect(() => {
    if (!player || player.eliminated || player.finishedSprint || isPaused || isFinished) {
      clearLockTimer();
      return;
    }
    const intervalMs = getTetrisGravityMs(player.level);
    const id = setInterval(() => {
      if (!canInteract()) return;
      const p = playerRef.current!;
      const cur = activeRef.current!;
      if (canPlaceTetrisPiece(p.board, cur.piece, cur.rotation, cur.row + 1, cur.col)) {
        const next: ActivePieceState = { ...cur, row: cur.row + 1 };
        updateActive(next);
        syncLockTimer(next);
      } else {
        syncLockTimer(cur);
      }
    }, intervalMs);

    return () => {
      clearInterval(id);
    };
  }, [
    player?.level,
    player?.eliminated,
    player?.finishedSprint,
    isPaused,
    isFinished,
    canInteract,
    clearLockTimer,
    syncLockTimer,
    updateActive,
  ]);

  // Клавіатурне керування
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!canInteract()) return;

      switch (event.code) {
        case 'ArrowLeft':
        case 'KeyA':
          event.preventDefault();
          moveHorizontal(-1);
          break;
        case 'ArrowRight':
        case 'KeyD':
          event.preventDefault();
          moveHorizontal(1);
          break;
        case 'ArrowDown':
        case 'KeyS':
          event.preventDefault();
          softDrop();
          break;
        case 'ArrowUp':
        case 'KeyX':
          event.preventDefault();
          rotate(1);
          break;
        case 'KeyZ':
          event.preventDefault();
          rotate(-1);
          break;
        case 'Space':
          event.preventDefault();
          if (!event.repeat) hardDrop();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [canInteract, hardDrop, moveHorizontal, rotate, softDrop]);

  useEffect(() => clearLockTimer, [clearLockTimer]);

  const ghostRow =
    active && player
      ? findTetrisDropRow(player.board, active.piece, active.rotation, active.col, active.row)
      : null;

  return {
    active,
    ghostRow,
    moveHorizontal,
    softDrop,
    rotate,
    hardDrop,
  };
}
