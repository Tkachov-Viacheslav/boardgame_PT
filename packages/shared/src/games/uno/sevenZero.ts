import type { MoveValidation } from '../../types';
import { getActiveUnoPlayers } from './deck';
import type { UnoPlayerState, UnoState } from './types';

export function validateSwapTarget(
  state: UnoState,
  playerId: string,
  swapTargetId: string | undefined,
): MoveValidation {
  if (swapTargetId === undefined) {
    return { valid: true };
  }
  if (swapTargetId === playerId) {
    return { valid: false, reasonUk: 'Не можна обмінятися картами із самим собою' };
  }
  const target = state.players.find((item) => item.id === swapTargetId);
  if (!target || target.isRemoved) {
    return { valid: false, reasonUk: 'Оберіть активного суперника для обміну картами' };
  }
  return { valid: true };
}

export function rotateHandsInDirection(state: UnoState): void {
  const active = getActiveUnoPlayers(state);
  if (active.length < 2) {
    return;
  }

  const handsSnapshot = active.map((player) => player.hand);
  const count = active.length;

  for (let i = 0; i < count; i += 1) {
    const targetIdx = (i + state.direction + count) % count;
    const recipient = active[targetIdx];
    recipient.hand = handsSnapshot[i];
    if (recipient.hand.length > 1) {
      recipient.calledUno = false;
    }
  }
}

function pickDefaultSwapTarget(state: UnoState, playerId: string): UnoPlayerState | null {
  const opponents = getActiveUnoPlayers(state).filter((item) => item.id !== playerId);
  if (opponents.length === 0) {
    return null;
  }
  return opponents.reduce((best, candidate) =>
    candidate.hand.length < best.hand.length ? candidate : best,
  );
}

export function applySevenSwap(
  state: UnoState,
  player: UnoPlayerState,
  swapTargetId: string | undefined,
): UnoPlayerState | null {
  const target = swapTargetId
    ? state.players.find((item) => item.id === swapTargetId && !item.isRemoved) ?? null
    : pickDefaultSwapTarget(state, player.id);

  if (!target || target.id === player.id) {
    return null;
  }

  const tempHand = player.hand;
  player.hand = target.hand;
  target.hand = tempHand;

  if (player.hand.length > 1) {
    player.calledUno = false;
  }
  if (target.hand.length > 1) {
    target.calledUno = false;
  }

  return target;
}
