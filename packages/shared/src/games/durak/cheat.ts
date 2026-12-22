import type { MoveValidation } from '../../types';
import {
  collectTableCards,
  drawUpToSix,
  finishBoutAsBito,
  getBoutLimit,
  getOrderedEligibleThrowers,
  getPlayerById,
  isActivePlayer,
  settleGameEndOrStartBout,
} from './bout';
import type { DurakPlayerState, DurakState, DurakTableCheat } from './types';

function findCatchableCheat(
  state: DurakState,
  catcherId: string,
  pairIndex: number,
  slot: 'attack' | 'defense',
): DurakTableCheat | undefined {
  return state.tableCheats.find(
    (entry) =>
      entry.pairIndex === pairIndex && entry.slot === slot && entry.cheaterId !== catcherId,
  );
}

function restorePlayerIfOut(player: DurakPlayerState): void {
  if (player.isOut && !player.isRemoved) {
    player.isOut = false;
    player.outOrder = null;
  }
}

export function validateCatchCheatMove(
  state: DurakState,
  playerId: string,
  pairIndex: number,
  slot: 'attack' | 'defense',
): MoveValidation {
  if (!state.cheatMode) {
    return { valid: false, reasonUk: 'Режим гри з хитрощами вимкнено' };
  }
  const pair = state.tablePairs[pairIndex];
  if (!pair || (slot === 'defense' && pair.defense === null)) {
    return { valid: false, reasonUk: 'Обраної карти немає на столі' };
  }
  const cheat = findCatchableCheat(state, playerId, pairIndex, slot);
  if (!cheat) {
    return { valid: false, reasonUk: 'Ця карта покладена за правилами' };
  }
  return { valid: true };
}

function applyReturnPenalty(
  next: DurakState,
  cheater: DurakPlayerState,
  pairIndex: number,
  slot: 'attack' | 'defense',
): void {
  const pair = next.tablePairs[pairIndex]!;
  if (slot === 'defense') {
    const returned = pair.defense!;
    pair.defense = null;
    cheater.hand.push(returned);
    next.tableCheats = next.tableCheats.filter(
      (c) => !(c.pairIndex === pairIndex && c.slot === 'defense'),
    );
    next.phase = 'defending';
    next.passedPlayerIds = [];
    next.currentThrowerId = null;
    return;
  }

  next.tablePairs.splice(pairIndex, 1);
  next.tableCheats = next.tableCheats
    .filter((c) => c.pairIndex !== pairIndex)
    .map((c) => (c.pairIndex > pairIndex ? { ...c, pairIndex: c.pairIndex - 1 } : c));

  cheater.hand.push(pair.attack);
  if (pair.defense) {
    const defender = getPlayerById(next, next.defenderId);
    if (defender) {
      restorePlayerIfOut(defender);
      defender.hand.push(pair.defense);
    }
  }

  if (next.tablePairs.length === 0) {
    next.phase = 'attacking';
    next.passedPlayerIds = [];
    next.currentThrowerId = null;
    return;
  }

  if (next.phase === 'defending' && !next.tablePairs.some((p) => p.defense === null)) {
    const eligible = getOrderedEligibleThrowers(next);
    const defender = getPlayerById(next, next.defenderId);
    if (
      next.tablePairs.length >= getBoutLimit(next) ||
      !defender ||
      defender.hand.length === 0 ||
      eligible.length === 0
    ) {
      finishBoutAsBito(next);
      return;
    }
    next.phase = 'throwing';
    next.passedPlayerIds = [];
    next.currentThrowerId = eligible[0]!.id;
  }
}

export function applyCatchCheatMove(
  next: DurakState,
  catcherId: string,
  pairIndex: number,
  slot: 'attack' | 'defense',
): void {
  const cheat = findCatchableCheat(next, catcherId, pairIndex, slot)!;
  const pair = next.tablePairs[pairIndex]!;
  const caughtCard = slot === 'defense' ? pair.defense! : pair.attack;
  const cheater = getPlayerById(next, cheat.cheaterId)!;
  const catcher = getPlayerById(next, catcherId)!;

  restorePlayerIfOut(cheater);

  next.lastCheatCatch = {
    id: (next.lastCheatCatch?.id ?? 0) + 1,
    cheaterId: cheater.id,
    cheaterNickname: cheater.nickname,
    catcherId: catcher.id,
    catcherNickname: catcher.nickname,
    card: { ...caughtCard },
    slot,
    penalty: next.cheatPenalty,
  };

  if (next.cheatPenalty === 'take_table') {
    const defenderSeat = getPlayerById(next, next.defenderId)?.seatIndex ?? 0;
    const cheaterIsDefender = cheater.id === next.defenderId;
    cheater.hand.push(...collectTableCards(next.tablePairs));
    next.tablePairs = [];
    next.tableCheats = [];
    drawUpToSix(next);
    if (cheaterIsDefender) {
      settleGameEndOrStartBout(next, cheater.seatIndex, false);
    } else {
      settleGameEndOrStartBout(next, defenderSeat, true);
    }
    return;
  }

  applyReturnPenalty(next, cheater, pairIndex, slot);
}

export function getCatchableCheatsForPlayer(
  state: DurakState,
  playerId: string,
): DurakTableCheat[] {
  if (!state.cheatMode || state.phase === 'finished') {
    return [];
  }
  const player = getPlayerById(state, playerId);
  if (!player || !isActivePlayer(player)) {
    return [];
  }
  return state.tableCheats.filter((entry) => entry.cheaterId !== playerId);
}
