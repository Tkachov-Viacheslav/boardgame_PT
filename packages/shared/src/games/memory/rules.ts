import type { GameResult, MoveValidation, RngFn } from '../../types';
import {
  MEMORY_BOARD_LAYOUTS,
  MEMORY_MAX_COMBO_POINTS,
  MEMORY_OWL_NAMES_UK,
  type MemoryBoardSize,
  type MemoryCard,
  type MemoryMove,
  type MemoryPlayerState,
  type MemoryState,
} from './types';

function shuffleNumbers(items: number[], rng: RngFn): number[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999) : 0;
    const j = Math.floor(clamped * (i + 1));
    const temp = items[i];
    items[i] = items[j];
    items[j] = temp;
  }
  return items;
}

export function createShuffledMemoryDeck(
  boardSize: MemoryBoardSize = '4x4',
  rng: RngFn = Math.random,
): MemoryCard[] {
  const { totalPairs } = MEMORY_BOARD_LAYOUTS[boardSize];
  const allOwlIds = Array.from({ length: MEMORY_OWL_NAMES_UK.length }, (_, id) => id);
  const selectedOwlIds = shuffleNumbers(allOwlIds, rng).slice(0, totalPairs);

  const owlIds: number[] = [];
  for (const owlId of selectedOwlIds) {
    owlIds.push(owlId, owlId);
  }
  shuffleNumbers(owlIds, rng);

  return owlIds.map((owlId, index) => ({
    index,
    owlId,
    matchedBy: null,
  }));
}

export function findNextActivePlayerId(
  players: readonly MemoryPlayerState[],
  currentPlayerId: string | null,
): string | null {
  if (players.length === 0) {
    return null;
  }
  const currentIdx = players.findIndex((player) => player.id === currentPlayerId);
  const startIdx = currentIdx === -1 ? 0 : currentIdx;

  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate = players[(startIdx + offset) % players.length];
    if (!candidate.isRemoved) {
      return candidate.id;
    }
  }
  return null;
}

export function getFlippableIndices(state: MemoryState): number[] {
  if (state.result !== null || state.currentFlips.length >= 2) {
    return [];
  }
  const indices: number[] = [];
  for (const card of state.cards) {
    if (card.matchedBy === null && !state.currentFlips.includes(card.index)) {
      indices.push(card.index);
    }
  }
  return indices;
}

export function validateMemoryMove(
  state: MemoryState,
  playerId: string,
  move: MemoryMove,
): MoveValidation {
  if (state.result !== null) {
    return { valid: false, reasonUk: 'Гра вже завершена' };
  }
  if (state.activePlayerId !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }
  const player = state.players.find((item) => item.id === playerId);
  if (!player || player.isRemoved) {
    return { valid: false, reasonUk: 'Гравець не бере участі у партії' };
  }
  if (state.currentFlips.length >= 2) {
    return { valid: false, reasonUk: 'Обидві картки вже відкрито' };
  }
  if (move.index < 0 || move.index >= state.cards.length) {
    return { valid: false, reasonUk: 'Некоректний індекс картки' };
  }
  const card = state.cards[move.index];
  if (card.matchedBy !== null) {
    return { valid: false, reasonUk: 'Цю пару вже знайдено' };
  }
  if (state.currentFlips.includes(move.index)) {
    return { valid: false, reasonUk: 'Ця картка вже відкрита' };
  }
  return { valid: true };
}

function pluralUk(n: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(n) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

function buildFinalResult(
  players: readonly MemoryPlayerState[],
  comboBonus: boolean,
): GameResult {
  const contenders = players.filter((player) => !player.isRemoved);
  const pool = contenders.length > 0 ? contenders : players;
  const maxScore = Math.max(...pool.map((player) => player.score));
  const leaders = pool.filter((player) => player.score === maxScore);
  const unitUk = comboBonus
    ? pluralUk(maxScore, 'балу', 'бали', 'балів')
    : pluralUk(maxScore, 'парі', 'пари', 'пар');

  if (leaders.length > 1) {
    return {
      status: 'draw',
      reasonUk: `Нічия! Кілька гравців набрали по ${maxScore} ${unitUk}`,
    };
  }

  const winner = leaders[0];
  const loserId = pool.length === 2 ? pool.find((p) => p.id !== winner.id)?.id : undefined;
  const pointsLabel = pluralUk(winner.score, 'бал', 'бали', 'балів');
  const pairsLabel = pluralUk(winner.pairsFound, 'пара', 'пари', 'пар');
  const pairsAccusativeLabel = pluralUk(winner.score, 'пару', 'пари', 'пар');
  const reasonUk = comboBonus
    ? `Переміг ${winner.nickname} — ${winner.score} ${pointsLabel} (${winner.pairsFound} ${pairsLabel})`
    : `Переміг ${winner.nickname}, зібравши ${winner.score} ${pairsAccusativeLabel} сов`;

  return {
    status: 'win',
    winnerId: winner.id,
    ...(loserId ? { loserId } : {}),
    reasonUk,
  };
}

function resolveMatch(
  state: MemoryState,
  playerId: string,
  firstIdx: number,
  secondIdx: number,
): MemoryState {
  const owlId = state.cards[firstIdx].owlId;
  const nextCards = state.cards.map((card) =>
    card.index === firstIdx || card.index === secondIdx
      ? { ...card, matchedBy: playerId }
      : card,
  );

  let earnedPoints = 1;
  let achievedStreak = 1;

  const nextPlayers = state.players.map((player) => {
    if (player.id !== playerId) {
      return player;
    }
    const nextStreak = player.streak + 1;
    const points = state.config.comboBonus
      ? Math.min(nextStreak, MEMORY_MAX_COMBO_POINTS)
      : 1;
    earnedPoints = points;
    achievedStreak = nextStreak;
    return {
      ...player,
      score: player.score + points,
      pairsFound: player.pairsFound + 1,
      streak: nextStreak,
      bestStreak: Math.max(player.bestStreak, nextStreak),
    };
  });

  const nextMatchedPairs = state.matchedPairs + 1;
  const isFinished = nextMatchedPairs >= state.totalPairs;
  const result = isFinished ? buildFinalResult(nextPlayers, state.config.comboBonus) : null;

  return {
    ...state,
    cards: nextCards,
    players: nextPlayers,
    activePlayerId: isFinished ? null : playerId,
    currentFlips: [],
    matchedPairs: nextMatchedPairs,
    turnSeq: state.turnSeq + 1,
    lastMismatch: null,
    lastMatch: {
      playerId,
      owlId,
      indices: [firstIdx, secondIdx],
      pointsEarned: earnedPoints,
      streak: achievedStreak,
    },
    result,
  };
}

function resolveMismatch(
  state: MemoryState,
  playerId: string,
  firstIdx: number,
  secondIdx: number,
): MemoryState {
  const nextTurnSeq = state.turnSeq + 1;
  const nextActivePlayerId = findNextActivePlayerId(state.players, playerId);
  const nextPlayers = state.players.map((player) =>
    player.id === playerId && player.streak > 0 ? { ...player, streak: 0 } : player,
  );

  return {
    ...state,
    players: nextPlayers,
    activePlayerId: nextActivePlayerId,
    currentFlips: [],
    turnSeq: nextTurnSeq,
    lastMismatch: {
      playerId,
      cards: [
        { index: firstIdx, owlId: state.cards[firstIdx].owlId },
        { index: secondIdx, owlId: state.cards[secondIdx].owlId },
      ],
      turnSeq: nextTurnSeq,
    },
  };
}

export function applyMemoryMove(
  state: MemoryState,
  playerId: string,
  move: MemoryMove,
): MemoryState {
  const validation = validateMemoryMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }

  if (state.currentFlips.length === 0) {
    return {
      ...state,
      currentFlips: [move.index],
      lastMismatch: null,
    };
  }

  const firstIdx = state.currentFlips[0];
  const secondIdx = move.index;

  if (state.cards[firstIdx].owlId === state.cards[secondIdx].owlId) {
    return resolveMatch(state, playerId, firstIdx, secondIdx);
  }

  return resolveMismatch(state, playerId, firstIdx, secondIdx);
}
