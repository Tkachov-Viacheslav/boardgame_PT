import type { PlayerRemovedOutcome } from '../../types';
import {
  cloneDurakState,
  collectTableCards,
  completeTake,
  drawUpToSix,
  findNextUnpassedThrowerFromSeat,
  finishBoutAsBito,
  getNextActivePlayerAfterSeat,
  getPlayerById,
  isActivePlayer,
  settleGameEndOrStartBout,
} from './bout';
import { evaluateTeamGameResult, findNextDefenderForAttacker } from './team';
import type { DurakPlayerState, DurakState } from './types';

function finalizeSingleRemainingPlayerWin(next: DurakState, removedPlayerId: string): void {
  next.discard.push(...collectTableCards(next.tablePairs));
  next.tablePairs = [];
  next.phase = 'finished';
  next.currentThrowerId = null;
  next.passedPlayerIds = [];

  const activePlayers = next.players.filter(isActivePlayer);
  const nonRemovedExited = next.players
    .filter((player) => player.outOrder !== null && !player.isRemoved)
    .sort((a, b) => a.outOrder! - b.outOrder!);

  if (nonRemovedExited.length > 0 && activePlayers.length === 1) {
    const winner = nonRemovedExited[0]!;
    const loser = activePlayers[0]!;
    next.result = {
      status: 'win',
      winnerId: winner.id,
      loserId: loser.id,
      reasonUk: `${winner.nickname} вийшов першим — ${loser.nickname} залишається в дурнях`,
    };
    return;
  }

  const soleSurvivor = activePlayers[0] ?? nonRemovedExited[0];
  next.result = soleSurvivor
    ? {
        status: 'win',
        winnerId: soleSurvivor.id,
        loserId: removedPlayerId,
        reasonUk: 'Перемога: інші гравці залишили гру',
      }
    : { status: 'draw', reasonUk: 'Нічия! Усі гравці залишили гру' };
}

function handleRemovedDefender(next: DurakState, removed: DurakPlayerState): void {
  if (next.tablePairs.length === 0) {
    const attacker = getPlayerById(next, next.attackerId)!;
    const newDefender = findNextDefenderForAttacker(next, attacker)!;
    next.defenderId = newDefender.id;
    next.defenderCardsAtBoutStart = newDefender.hand.length;
    return;
  }

  next.discard.push(...collectTableCards(next.tablePairs));
  next.tablePairs = [];
  drawUpToSix(next);
  settleGameEndOrStartBout(next, removed.seatIndex, false);
}

function advanceThrowerAfterRemoval(next: DurakState, removed: DurakPlayerState): void {
  if (next.phase !== 'throwing' && next.phase !== 'taking') {
    return;
  }

  const currentSeat =
    getPlayerById(next, next.currentThrowerId ?? '')?.seatIndex ?? removed.seatIndex;
  const nextThrower =
    next.currentThrowerId === removed.id
      ? findNextUnpassedThrowerFromSeat(next, removed.seatIndex, false)
      : findNextUnpassedThrowerFromSeat(next, currentSeat, true);

  if (nextThrower) {
    next.currentThrowerId = nextThrower.id;
  } else if (next.phase === 'throwing') {
    finishBoutAsBito(next);
  } else {
    completeTake(next);
  }
}

export function handleDurakPlayerRemoved(
  state: DurakState,
  playerId: string,
): PlayerRemovedOutcome<DurakState> {
  const existing = getPlayerById(state, playerId);
  if (state.phase === 'finished' || !existing || existing.isRemoved) {
    return { nextState: state };
  }

  const next = cloneDurakState(state);
  const removed = getPlayerById(next, playerId)!;
  next.discard.push(...removed.hand);
  removed.hand = [];
  removed.isRemoved = true;
  next.passedPlayerIds = next.passedPlayerIds.filter((id) => id !== playerId);

  const teamResult = evaluateTeamGameResult(next);
  if (teamResult) {
    next.discard.push(...collectTableCards(next.tablePairs));
    next.tablePairs = [];
    next.phase = 'finished';
    next.currentThrowerId = null;
    next.passedPlayerIds = [];
    next.result = teamResult;
    return { nextState: next, noticeUk: `${removed.nickname} залишив партію` };
  }

  const activePlayers = next.players.filter(isActivePlayer);
  if (activePlayers.length <= 1) {
    finalizeSingleRemainingPlayerWin(next, playerId);
    return { nextState: next, noticeUk: `${removed.nickname} залишив партію` };
  }

  if (playerId === next.defenderId) {
    handleRemovedDefender(next, removed);
    return { nextState: next, noticeUk: `${removed.nickname} залишив партію` };
  }

  if (next.phase === 'attacking' && playerId === next.attackerId) {
    const newAttacker = getNextActivePlayerAfterSeat(next.players, removed.seatIndex)!;
    const newDefender = findNextDefenderForAttacker(next, newAttacker)!;
    next.attackerId = newAttacker.id;
    next.defenderId = newDefender.id;
    next.defenderCardsAtBoutStart = newDefender.hand.length;
    return { nextState: next, noticeUk: `${removed.nickname} залишив партію` };
  }

  if (playerId === next.attackerId) {
    next.attackerId = getNextActivePlayerAfterSeat(
      next.players,
      removed.seatIndex,
      next.defenderId,
    )!.id;
  }

  advanceThrowerAfterRemoval(next, removed);
  return { nextState: next, noticeUk: `${removed.nickname} залишив партію` };
}
