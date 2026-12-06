'use client';

import {
  validateFleetPlacement,
  type AckResponse,
  type BattleshipCoord,
  type BattleshipMove,
  type BattleshipOrientation,
  type BattleshipShipPlacement,
} from '@boardgame/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playWoodMove } from '@/lib/sound';
import {
  buildDraftCells,
  buildPreviewMap,
  canPlaceDraftShip,
  findShipAtCell,
  getRemainingCounts,
  pickNextAvailableSize,
  serializeFleet,
  type ShipSize,
} from './fleetHelpers';

interface UsePlacementDraftArgs {
  serverShips: readonly BattleshipShipPlacement[];
  isReady: boolean;
  isPaused: boolean;
  isMuted: boolean;
  onMove: (move: unknown) => Promise<AckResponse>;
}

export function usePlacementDraft({
  serverShips,
  isReady,
  isPaused,
  isMuted,
  onMove,
}: UsePlacementDraftArgs) {
  const [draftShips, setDraftShips] = useState<BattleshipShipPlacement[]>(() => [...serverShips]);
  const [selectedSize, setSelectedSize] = useState<ShipSize | null>(() =>
    pickNextAvailableSize(serverShips, 4),
  );
  const [orientation, setOrientation] = useState<BattleshipOrientation>('horizontal');
  const [hoverCell, setHoverCell] = useState<BattleshipCoord | null>(null);
  const [hintText, setHintText] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const serverSig = useMemo(() => serializeFleet(serverShips), [serverShips]);
  const prevServerSigRef = useRef(serverSig);

  useEffect(() => {
    if (prevServerSigRef.current !== serverSig) {
      prevServerSigRef.current = serverSig;
      setDraftShips([...serverShips]);
      setSelectedSize(pickNextAvailableSize(serverShips, 4));
      setHintText(null);
    }
  }, [serverSig, serverShips]);

  const remaining = useMemo(() => getRemainingCounts(draftShips), [draftShips]);
  const draftCells = useMemo(() => buildDraftCells(draftShips), [draftShips]);
  const isFleetValid = useMemo(() => validateFleetPlacement(draftShips).valid, [draftShips]);
  const preview = useMemo(
    () => buildPreviewMap(draftShips, hoverCell, selectedSize, orientation),
    [draftShips, hoverCell, selectedSize, orientation],
  );

  const handleCellClick = useCallback(
    (row: number, col: number): void => {
      if (isReady || isPaused || isBusy) return;
      const existingIdx = findShipAtCell(draftShips, row, col);
      if (existingIdx !== -1) {
        const removed = draftShips[existingIdx];
        setDraftShips((prev) => prev.filter((_, idx) => idx !== existingIdx));
        setSelectedSize(removed.size as ShipSize);
        setHintText(null);
        if (!isMuted) playWoodMove();
        return;
      }
      if (selectedSize === null) return;
      const candidate: BattleshipShipPlacement = {
        id: `draft-${Date.now()}-${row}-${col}`,
        row,
        col,
        size: selectedSize,
        orientation,
      };
      const check = canPlaceDraftShip(draftShips, candidate);
      if (!check.ok) {
        setHintText(check.reason ?? 'Неможливо поставити корабель тут');
        return;
      }
      const nextShips = [...draftShips, candidate];
      setDraftShips(nextShips);
      setSelectedSize(pickNextAvailableSize(nextShips, selectedSize));
      setHintText(null);
      if (!isMuted) playWoodMove();
    },
    [draftShips, isBusy, isMuted, isPaused, isReady, orientation, selectedSize],
  );

  const handleRandom = useCallback(async (): Promise<void> => {
    if (isBusy || isPaused) return;
    setIsBusy(true);
    setHintText(null);
    try {
      const move: BattleshipMove = { type: 'random_fleet' };
      const ack = await onMove(move);
      if (!ack.ok) setHintText(ack.errorUk ?? 'Не вдалося згенерувати флот');
      else if (!isMuted) playWoodMove();
    } finally {
      setIsBusy(false);
    }
  }, [isBusy, isMuted, isPaused, onMove]);

  const handleClear = useCallback((): void => {
    setDraftShips([]);
    setSelectedSize(4);
    setHintText(null);
  }, []);

  const handleConfirmReady = useCallback(async (): Promise<void> => {
    if (isBusy || isPaused || !isFleetValid) return;
    setIsBusy(true);
    setHintText(null);
    try {
      if (serializeFleet(draftShips) !== serverSig) {
        const placeMove: BattleshipMove = { type: 'place_fleet', ships: draftShips };
        const placeAck = await onMove(placeMove);
        if (!placeAck.ok) {
          setHintText(placeAck.errorUk ?? 'Помилка збереження флоту');
          return;
        }
      }
      const readyMove: BattleshipMove = { type: 'ready' };
      const readyAck = await onMove(readyMove);
      if (!readyAck.ok) setHintText(readyAck.errorUk ?? 'Не вдалося підтвердити готовність');
      else if (!isMuted) playWoodMove();
    } finally {
      setIsBusy(false);
    }
  }, [draftShips, isBusy, isFleetValid, isMuted, isPaused, onMove, serverSig]);

  const toggleOrientation = useCallback(() => {
    setOrientation((prev) => (prev === 'horizontal' ? 'vertical' : 'horizontal'));
  }, []);

  return {
    draftShips,
    draftCells,
    remaining,
    selectedSize,
    orientation,
    preview,
    hintText,
    isBusy,
    isFleetValid,
    setSelectedSize,
    setHoverCell,
    toggleOrientation,
    handleCellClick,
    handleRandom,
    handleClear,
    handleConfirmReady,
  };
}
