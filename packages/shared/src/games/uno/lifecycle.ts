import type { PlayerInfo, PlayerRemovedOutcome, RngFn } from '../../types';
import {
  UNO_INITIAL_HAND_SIZE,
  cloneUnoState,
  createUnoDeck,
  getActiveUnoPlayers,
  getNextActiveUnoPlayerId,
  isWildUnoCard,
  shuffleUnoCards,
} from './deck';
import {
  UNO_META,
  type UnoCard,
  type UnoColor,
  type UnoConfig,
  type UnoPlayerState,
  type UnoState,
} from './types';

function drawOpeningCard(
  drawPile: UnoCard[],
  rng: RngFn,
): { topCard: UnoCard; drawPile: UnoCard[] } {
  const skippedWilds: UnoCard[] = [];
  let topCard: UnoCard | undefined;

  while (drawPile.length > 0) {
    const candidate = drawPile.pop();
    if (!candidate) {
      break;
    }
    if (isWildUnoCard(candidate)) {
      skippedWilds.push(candidate);
      continue;
    }
    topCard = candidate;
    break;
  }

  if (!topCard) {
    throw new Error('Не вдалося обрати початкову кольорову карту UNO');
  }

  const nextPile =
    skippedWilds.length > 0 ? shuffleUnoCards([...drawPile, ...skippedWilds], rng) : drawPile;
  return { topCard, drawPile: nextPile };
}

export function createInitialUnoState(
  players: PlayerInfo[],
  config: UnoConfig,
  rng: RngFn = Math.random,
): UnoState {
  if (players.length < UNO_META.minPlayers || players.length > UNO_META.maxPlayers) {
    throw new Error(`UNO підтримує від ${UNO_META.minPlayers} до ${UNO_META.maxPlayers} гравців`);
  }

  const deck = shuffleUnoCards(createUnoDeck(), rng);
  const playerStates: UnoPlayerState[] = players.map((player, seatIndex) => ({
    id: player.id,
    nickname: player.nickname,
    avatarSeed: player.avatarSeed,
    seatIndex,
    hand: deck.splice(deck.length - UNO_INITIAL_HAND_SIZE, UNO_INITIAL_HAND_SIZE),
    calledUno: false,
    isRemoved: false,
  }));

  const { topCard, drawPile } = drawOpeningCard(deck, rng);

  return {
    stacking: config.stacking,
    sevenZero: config.sevenZero ?? false,
    drawUntilPlayable: config.drawUntilPlayable ?? false,
    jumpIn: config.jumpIn ?? false,
    players: playerStates,
    drawPile,
    discardPile: [topCard],
    activeColor: topCard.color as UnoColor,
    direction: 1,
    activePlayerId: playerStates[0].id,
    pendingDrawCount: 0,
    drawnPlayableCardId: null,
    lastActionUk: null,
    result: null,
  };
}

export function handleUnoPlayerRemoved(
  state: UnoState,
  playerId: string,
): PlayerRemovedOutcome<UnoState> {
  if (state.result) {
    return { nextState: state };
  }

  const existing = state.players.find((item) => item.id === playerId);
  if (!existing || existing.isRemoved) {
    return { nextState: state };
  }

  const next = cloneUnoState(state);
  const removed = next.players.find((item) => item.id === playerId)!;
  if (removed.hand.length > 0) {
    next.drawPile = shuffleUnoCards([...next.drawPile, ...removed.hand]);
    removed.hand = [];
  }
  removed.calledUno = false;
  removed.isRemoved = true;

  const remaining = getActiveUnoPlayers(next);
  if (remaining.length === 1) {
    next.pendingDrawCount = 0;
    next.drawnPlayableCardId = null;
    next.result = {
      status: 'win',
      winnerId: remaining[0].id,
      reasonUk: 'Перемога: інші гравці залишили гру',
    };
    next.lastActionUk = `${removed.nickname} залишив гру — переміг ${remaining[0].nickname}`;
    return { nextState: next, noticeUk: `${removed.nickname} залишив гру` };
  }

  if (remaining.length === 0) {
    next.result = { status: 'draw', reasonUk: 'Усі гравці залишили гру' };
    return { nextState: next, noticeUk: `${removed.nickname} залишив гру` };
  }

  if (next.activePlayerId === playerId) {
    next.drawnPlayableCardId = null;
    next.activePlayerId = getNextActiveUnoPlayerId(next, playerId, 1);
  }
  next.lastActionUk = `${removed.nickname} залишив гру (карти повернуто в колоду)`;
  return { nextState: next, noticeUk: `${removed.nickname} залишив гру` };
}
