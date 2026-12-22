import { INITIAL_HAND_SIZE } from './deck';
import {
  evaluateTeamGameResult,
  findNextActiveClockwise,
  findNextDefenderForAttacker,
  getAllowedThrowerIds,
} from './team';
import type {
  DurakBoutOutcome,
  DurakCard,
  DurakLastBout,
  DurakPlayerState,
  DurakState,
  DurakTablePair,
} from './types';

function clonePairs(pairs: readonly DurakTablePair[]): DurakTablePair[] {
  return pairs.map((pair) => ({
    attack: { ...pair.attack },
    defense: pair.defense ? { ...pair.defense } : null,
  }));
}

function cloneLastBout(lastBout: DurakLastBout | null): DurakLastBout | null {
  if (!lastBout) {
    return null;
  }
  return {
    ...lastBout,
    pairs: clonePairs(lastBout.pairs),
  };
}

export function cloneDurakState(state: DurakState): DurakState {
  return {
    ...state,
    players: state.players.map((player) => ({
      ...player,
      hand: player.hand.map((card) => ({ ...card })),
    })),
    deck: state.deck.map((card) => ({ ...card })),
    discard: state.discard.map((card) => ({ ...card })),
    trumpCard: { ...state.trumpCard },
    tablePairs: clonePairs(state.tablePairs),
    tableCheats: state.tableCheats.map((entry) => ({ ...entry })),
    passedPlayerIds: [...state.passedPlayerIds],
    lastBout: cloneLastBout(state.lastBout),
    lastCheatCatch: state.lastCheatCatch
      ? { ...state.lastCheatCatch, card: { ...state.lastCheatCatch.card } }
      : null,
    result: state.result ? { ...state.result } : null,
  };
}

export function isActivePlayer(player: DurakPlayerState): boolean {
  return !player.isOut && !player.isRemoved;
}

export function getPlayerById(state: DurakState, playerId: string): DurakPlayerState | undefined {
  return state.players.find((player) => player.id === playerId);
}

export function getBoutLimit(
  state: Pick<DurakState, 'hasFirstDiscard' | 'defenderCardsAtBoutStart'>,
): number {
  const maxByDiscardRule = state.hasFirstDiscard ? 6 : 5;
  return Math.min(maxByDiscardRule, state.defenderCardsAtBoutStart);
}

export function getNextActivePlayerAfterSeat(
  players: readonly DurakPlayerState[],
  fromSeatIndex: number,
  excludeId?: string,
): DurakPlayerState | null {
  return findNextActiveClockwise(players, fromSeatIndex, excludeId);
}

export function getOrderedEligibleThrowers(state: DurakState): DurakPlayerState[] {
  const total = state.players.length;
  const attackerSeat = getPlayerById(state, state.attackerId)?.seatIndex ?? 0;
  const allowedIds = getAllowedThrowerIds(state);
  const eligible: DurakPlayerState[] = [];

  for (let offset = 0; offset < total; offset += 1) {
    const player = state.players[(attackerSeat + offset) % total];
    if (player && allowedIds.has(player.id)) {
      eligible.push(player);
    }
  }

  return eligible;
}

export function findNextUnpassedThrowerFromSeat(
  state: DurakState,
  fromSeatIndex: number,
  includeFromSeat: boolean,
): DurakPlayerState | null {
  const total = state.players.length;
  const startOffset = includeFromSeat ? 0 : 1;
  const allowedIds = getAllowedThrowerIds(state);

  for (let count = 0; count < total; count += 1) {
    const seat = (fromSeatIndex + startOffset + count) % total;
    const player = state.players[seat];
    if (player && allowedIds.has(player.id) && !state.passedPlayerIds.includes(player.id)) {
      return player;
    }
  }

  return null;
}

export function collectTableCards(tablePairs: readonly DurakTablePair[]): DurakCard[] {
  const cards: DurakCard[] = [];
  for (const pair of tablePairs) {
    cards.push({ ...pair.attack });
    if (pair.defense !== null) {
      cards.push({ ...pair.defense });
    }
  }
  return cards;
}

export function markPlayerOutIfDeckEmpty(state: DurakState, player: DurakPlayerState): void {
  if (
    state.deck.length === 0 &&
    player.hand.length === 0 &&
    !player.isOut &&
    !player.isRemoved
  ) {
    player.isOut = true;
    player.outOrder = state.nextOutOrder;
    state.nextOutOrder += 1;
  }
}

export function drawUpToSix(state: DurakState): void {
  const total = state.players.length;
  const attackerSeat = getPlayerById(state, state.attackerId)?.seatIndex ?? 0;

  for (let offset = 0; offset < total; offset += 1) {
    const player = state.players[(attackerSeat + offset) % total];
    if (player && isActivePlayer(player) && player.id !== state.defenderId) {
      while (player.hand.length < INITIAL_HAND_SIZE && state.deck.length > 0) {
        player.hand.push(state.deck.shift()!);
      }
    }
  }

  const defender = getPlayerById(state, state.defenderId);
  if (defender && isActivePlayer(defender)) {
    while (defender.hand.length < INITIAL_HAND_SIZE && state.deck.length > 0) {
      defender.hand.push(state.deck.shift()!);
    }
  }
}

function markRemainingEmptyHandsOut(state: DurakState): void {
  if (state.deck.length > 0) {
    return;
  }
  const total = state.players.length;
  const attackerSeat = getPlayerById(state, state.attackerId)?.seatIndex ?? 0;

  for (let offset = 0; offset < total; offset += 1) {
    const player = state.players[(attackerSeat + offset) % total];
    if (player && player.id !== state.defenderId) {
      markPlayerOutIfDeckEmpty(state, player);
    }
  }

  const defender = getPlayerById(state, state.defenderId);
  if (defender) {
    markPlayerOutIfDeckEmpty(state, defender);
  }
}

function findFirstExitedPlayer(state: DurakState): DurakPlayerState | undefined {
  const nonRemovedExited = state.players
    .filter((player) => player.outOrder !== null && !player.isRemoved)
    .sort((a, b) => a.outOrder! - b.outOrder!);
  if (nonRemovedExited.length > 0) {
    return nonRemovedExited[0];
  }
  return state.players
    .filter((player) => player.outOrder !== null)
    .sort((a, b) => a.outOrder! - b.outOrder!)[0];
}

export function settleGameEndOrStartBout(
  state: DurakState,
  anchorSeat: number,
  preferAnchorPlayerIfActive: boolean,
): void {
  markRemainingEmptyHandsOut(state);

  const teamResult = evaluateTeamGameResult(state);
  if (teamResult) {
    state.phase = 'finished';
    state.currentThrowerId = null;
    state.passedPlayerIds = [];
    state.result = teamResult;
    return;
  }

  const activePlayers = state.players.filter(isActivePlayer);

  if (activePlayers.length === 0) {
    state.phase = 'finished';
    state.currentThrowerId = null;
    state.passedPlayerIds = [];
    state.result = {
      status: 'draw',
      reasonUk: 'Нічия! Обидва гравці вийшли одночасно',
    };
    return;
  }

  if (activePlayers.length === 1) {
    const loser = activePlayers[0]!;
    const winner = findFirstExitedPlayer(state);
    state.phase = 'finished';
    state.currentThrowerId = null;
    state.passedPlayerIds = [];
    state.result = {
      status: 'win',
      winnerId: winner?.id,
      loserId: loser.id,
      reasonUk: winner
        ? `${winner.nickname} вийшов першим — ${loser.nickname} залишається в дурнях`
        : `${loser.nickname} залишається в дурнях`,
    };
    return;
  }

  const anchorPlayer = state.players[anchorSeat];
  const nextAttacker =
    preferAnchorPlayerIfActive && anchorPlayer && isActivePlayer(anchorPlayer)
      ? anchorPlayer
      : getNextActivePlayerAfterSeat(state.players, anchorSeat)!;
  const nextDefender = findNextDefenderForAttacker(state, nextAttacker)!;

  state.attackerId = nextAttacker.id;
  state.defenderId = nextDefender.id;
  state.defenderCardsAtBoutStart = nextDefender.hand.length;
  state.phase = 'attacking';
  state.currentThrowerId = null;
  state.passedPlayerIds = [];
}

function recordLastBout(state: DurakState, outcome: DurakBoutOutcome): void {
  if (state.tablePairs.length === 0) {
    return;
  }
  const defender = getPlayerById(state, state.defenderId);
  state.lastBout = {
    id: (state.lastBout?.id ?? 0) + 1,
    outcome,
    pairs: clonePairs(state.tablePairs),
    defenderId: state.defenderId,
    defenderNickname: defender?.nickname ?? 'Захисник',
  };
}

export function finishBoutAsBito(state: DurakState): void {
  recordLastBout(state, 'bito');
  const defenderSeat = getPlayerById(state, state.defenderId)?.seatIndex ?? 0;
  state.discard.push(...collectTableCards(state.tablePairs));
  state.tablePairs = [];
  state.tableCheats = [];
  state.hasFirstDiscard = true;
  drawUpToSix(state);
  settleGameEndOrStartBout(state, defenderSeat, true);
}

export function completeTake(state: DurakState): void {
  recordLastBout(state, 'take');
  const defender = getPlayerById(state, state.defenderId);
  const defenderSeat = defender?.seatIndex ?? 0;
  if (defender) {
    defender.hand.push(...collectTableCards(state.tablePairs));
  }
  state.tablePairs = [];
  state.tableCheats = [];
  drawUpToSix(state);
  settleGameEndOrStartBout(state, defenderSeat, false);
}
