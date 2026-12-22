import type { MoveValidation, PlayerInfo, RngFn } from '../../types';
import {
  cloneDurakState,
  completeTake,
  findNextUnpassedThrowerFromSeat,
  finishBoutAsBito,
  getBoutLimit,
  getOrderedEligibleThrowers,
  getPlayerById,
  isActivePlayer,
  markPlayerOutIfDeckEmpty,
} from './bout';
import {
  canBeatCard,
  createDurakDeck,
  dealInitialCards,
  findLowestTrumpPlayerSeat,
  hasMatchingRankOnTable,
  shuffleDeck,
} from './deck';
import { applyCatchCheatMove, validateCatchCheatMove } from './cheat';
import { applyTransferMove, validateTransferMove } from './transfer';
import {
  DURAK_META,
  type DurakConfig,
  type DurakDeckSize,
  type DurakMove,
  type DurakPlayerState,
  type DurakState,
} from './types';

export { handleDurakPlayerRemoved } from './removal';

export function createInitialDurakState(
  players: PlayerInfo[],
  config: DurakConfig,
  rng?: RngFn,
): DurakState {
  if (players.length < DURAK_META.minPlayers || players.length > DURAK_META.maxPlayers) {
    throw new Error(
      `Гра «Дурень» підтримує від ${DURAK_META.minPlayers} до ${DURAK_META.maxPlayers} гравців`,
    );
  }

  const deckSize: DurakDeckSize = config?.deckSize === 52 ? 52 : 36;
  const jokers = deckSize === 52 && Boolean(config?.jokers);
  const teamMode = Boolean(config?.teamMode) && players.length === 4;
  const neighborsOnly = Boolean(config?.neighborsOnly);
  const cheatMode = Boolean(config?.cheatMode);
  const cheatPenalty = cheatMode ? (config?.cheatPenalty ?? 'return') : 'return';
  const dealt = dealInitialCards(
    shuffleDeck(createDurakDeck(deckSize, jokers), rng),
    players.length,
  );
  const playerStates: DurakPlayerState[] = players.map((info, seatIndex) => ({
    id: info.id,
    nickname: info.nickname,
    avatarSeed: info.avatarSeed,
    seatIndex,
    teamIndex: teamMode ? ((seatIndex % 2) as 0 | 1) : null,
    hand: dealt.hands[seatIndex]!,
    isOut: false,
    outOrder: null,
    isRemoved: false,
  }));

  const attackerSeat = findLowestTrumpPlayerSeat(playerStates, dealt.trumpSuit);
  const attacker = playerStates[attackerSeat]!;
  const defender = playerStates[(attackerSeat + 1) % playerStates.length]!;

  return {
    transferable: Boolean(config?.transferable),
    deckSize,
    teamMode,
    neighborsOnly,
    jokers,
    cheatMode,
    cheatPenalty,
    players: playerStates,
    deck: dealt.deck,
    discard: [],
    trumpSuit: dealt.trumpSuit,
    trumpCard: dealt.trumpCard,
    tablePairs: [],
    tableCheats: [],
    phase: 'attacking',
    attackerId: attacker.id,
    defenderId: defender.id,
    currentThrowerId: null,
    passedPlayerIds: [],
    hasFirstDiscard: false,
    defenderCardsAtBoutStart: defender.hand.length,
    nextOutOrder: 1,
    lastBout: null,
    lastCheatCatch: null,
    result: null,
  };
}

export function getDurakTimerTargetPlayerId(state: DurakState): string | null {
  switch (state.phase) {
    case 'attacking':
      return state.attackerId;
    case 'defending':
      return state.defenderId;
    case 'throwing':
    case 'taking':
      return state.currentThrowerId;
    case 'finished':
      return null;
  }
}

function resolveDefendPairIndex(state: DurakState, pairIndex?: number): number {
  if (pairIndex !== undefined) {
    return pairIndex;
  }
  return state.tablePairs.findIndex((pair) => pair.defense === null);
}

function validateAttackMove(
  state: DurakState,
  player: DurakPlayerState,
  cardId: string,
): MoveValidation {
  if (state.phase !== 'attacking' && state.phase !== 'throwing' && state.phase !== 'taking') {
    return { valid: false, reasonUk: 'Зараз не можна атакувати' };
  }
  if (state.tablePairs.length >= getBoutLimit(state)) {
    return { valid: false, reasonUk: 'Досягнуто ліміт карт для цього кону' };
  }
  const card = player.hand.find((item) => item.id === cardId);
  if (!card) {
    return { valid: false, reasonUk: 'Обраної карти немає у вашій руці' };
  }
  if (
    !state.cheatMode &&
    state.tablePairs.length > 0 &&
    !hasMatchingRankOnTable(state.tablePairs, card.rank)
  ) {
    return { valid: false, reasonUk: 'Підкидати можна лише карти такого ж номіналу, як на столі' };
  }
  return { valid: true };
}

function validateDefendMove(
  state: DurakState,
  player: DurakPlayerState,
  cardId: string,
  pairIndex?: number,
): MoveValidation {
  if (state.phase !== 'defending') {
    return { valid: false, reasonUk: 'Зараз не фаза захисту' };
  }
  const card = player.hand.find((item) => item.id === cardId);
  if (!card) {
    return { valid: false, reasonUk: 'Обраної карти немає у вашій руці' };
  }
  const pair = state.tablePairs[resolveDefendPairIndex(state, pairIndex)];
  if (!pair || pair.defense !== null) {
    return { valid: false, reasonUk: 'Обрана пара карт на столі недоступна для захисту' };
  }
  if (!state.cheatMode && !canBeatCard(pair.attack, card, state.trumpSuit)) {
    return { valid: false, reasonUk: 'Ця карта не бʼє атакуючу карту' };
  }
  return { valid: true };
}

export function validateDurakMove(
  state: DurakState,
  playerId: string,
  move: DurakMove,
): MoveValidation {
  if (state.phase === 'finished') {
    return { valid: false, reasonUk: 'Партію вже завершено' };
  }
  const player = getPlayerById(state, playerId);
  if (!player || !isActivePlayer(player)) {
    return { valid: false, reasonUk: 'Гравець не бере активної участі у партії' };
  }
  if (move.type === 'catch_cheat') {
    return validateCatchCheatMove(state, playerId, move.pairIndex, move.slot);
  }
  if (playerId !== getDurakTimerTargetPlayerId(state)) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }

  switch (move.type) {
    case 'attack':
      return validateAttackMove(state, player, move.cardId);
    case 'defend':
      return validateDefendMove(state, player, move.cardId, move.pairIndex);
    case 'transfer':
      return validateTransferMove(state, player, move.cardId);
    case 'take':
      return state.phase === 'defending'
        ? { valid: true }
        : { valid: false, reasonUk: 'Взяти карти може лише захисник під час захисту' };
    case 'pass':
      return state.phase === 'throwing' || state.phase === 'taking'
        ? { valid: true }
        : { valid: false, reasonUk: 'Зараз не можна оголосити «Бито / Пас»' };
  }
}

function applyAttackMove(next: DurakState, playerId: string, cardId: string): void {
  const player = getPlayerById(next, playerId)!;
  const [card] = player.hand.splice(
    player.hand.findIndex((item) => item.id === cardId),
    1,
  );
  const isCheat =
    next.cheatMode &&
    next.tablePairs.length > 0 &&
    !hasMatchingRankOnTable(next.tablePairs, card!.rank);
  markPlayerOutIfDeckEmpty(next, player);

  const pairIndex = next.tablePairs.length;
  next.tablePairs.push({ attack: card!, defense: null });
  if (isCheat) {
    next.tableCheats.push({
      pairIndex,
      slot: 'attack',
      cheaterId: playerId,
      cardId: card!.id,
    });
  }

  if (next.phase !== 'taking') {
    next.passedPlayerIds = [];
    next.phase = 'defending';
    next.currentThrowerId = null;
    return;
  }

  if (next.tablePairs.length >= getBoutLimit(next) || getOrderedEligibleThrowers(next).length === 0) {
    completeTake(next);
    return;
  }
  const nextThrower = findNextUnpassedThrowerFromSeat(next, player.seatIndex, true);
  if (!nextThrower) {
    completeTake(next);
    return;
  }
  next.currentThrowerId = nextThrower.id;
}

function applyDefendMove(
  next: DurakState,
  playerId: string,
  cardId: string,
  pairIndex?: number,
): void {
  const defender = getPlayerById(next, playerId)!;
  const targetIdx = resolveDefendPairIndex(next, pairIndex);
  const [card] = defender.hand.splice(
    defender.hand.findIndex((item) => item.id === cardId),
    1,
  );
  const attackCard = next.tablePairs[targetIdx]!.attack;
  const isCheat = next.cheatMode && !canBeatCard(attackCard, card!, next.trumpSuit);
  markPlayerOutIfDeckEmpty(next, defender);
  next.tablePairs[targetIdx] = { attack: attackCard, defense: card! };
  if (isCheat) {
    next.tableCheats.push({
      pairIndex: targetIdx,
      slot: 'defense',
      cheaterId: playerId,
      cardId: card!.id,
    });
  }

  if (next.tablePairs.some((pair) => pair.defense === null)) {
    return;
  }

  const eligibleThrowers = getOrderedEligibleThrowers(next);
  const hasUncaughtCheat = next.cheatMode && next.tableCheats.length > 0;
  if (
    eligibleThrowers.length === 0 ||
    (!hasUncaughtCheat &&
      (next.tablePairs.length >= getBoutLimit(next) || defender.hand.length === 0))
  ) {
    finishBoutAsBito(next);
    return;
  }

  next.phase = 'throwing';
  next.passedPlayerIds = [];
  next.currentThrowerId = eligibleThrowers[0]!.id;
}

export function applyDurakMove(state: DurakState, playerId: string, move: DurakMove): DurakState {
  const check = validateDurakMove(state, playerId, move);
  if (!check.valid) {
    throw new Error(check.reasonUk);
  }

  const next = cloneDurakState(state);
  if (move.type === 'catch_cheat') {
    applyCatchCheatMove(next, playerId, move.pairIndex, move.slot);
    return next;
  }
  if (move.type === 'attack') {
    applyAttackMove(next, playerId, move.cardId);
    return next;
  }
  if (move.type === 'defend') {
    applyDefendMove(next, playerId, move.cardId, move.pairIndex);
    return next;
  }
  if (move.type === 'transfer') {
    applyTransferMove(next, playerId, move.cardId);
    return next;
  }
  if (move.type === 'take') {
    const eligible = getOrderedEligibleThrowers(next);
    if (next.tablePairs.length >= getBoutLimit(next) || eligible.length === 0) {
      completeTake(next);
      return next;
    }
    next.phase = 'taking';
    next.passedPlayerIds = [];
    next.currentThrowerId = eligible[0]!.id;
    return next;
  }

  const passer = getPlayerById(next, playerId)!;
  if (!next.passedPlayerIds.includes(playerId)) {
    next.passedPlayerIds.push(playerId);
  }
  const nextThrower = findNextUnpassedThrowerFromSeat(next, passer.seatIndex, false);
  if (nextThrower) {
    next.currentThrowerId = nextThrower.id;
  } else if (next.phase === 'throwing') {
    finishBoutAsBito(next);
  } else {
    completeTake(next);
  }
  return next;
}
