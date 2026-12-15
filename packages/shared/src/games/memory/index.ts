import type {
  GameMeta,
  GamePlugin,
  GameResult,
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
  RngFn,
} from '../../types';
import {
  DEFAULT_MEMORY_CONFIG,
  MEMORY_BOARD_LAYOUTS,
  MemoryConfigSchema,
  MemoryMoveSchema,
  type MemoryConfig,
  type MemoryMove,
  type MemoryPlayerState,
  type MemoryState,
  type MemoryView,
} from './types';
import {
  applyMemoryMove,
  createShuffledMemoryDeck,
  findNextActivePlayerId,
  validateMemoryMove,
} from './rules';
import {
  applyMemoryTimeoutOrSkip,
  chooseMemoryBotTurn,
  observeMemoryStateForBot,
} from './bot';
import { getMemoryView } from './view';

export const MEMORY_META: GameMeta = {
  id: 'memory',
  titleUk: 'Меморі із совами',
  descriptionUk: 'Знайди пари різнокольорових піксельних сов на памʼять для 2–4 гравців',
  minPlayers: 2,
  maxPlayers: 4,
};

export function createInitialMemoryState(
  players: PlayerInfo[],
  rawConfig: Partial<MemoryConfig> = DEFAULT_MEMORY_CONFIG,
  rng: RngFn = Math.random,
): MemoryState {
  if (players.length < MEMORY_META.minPlayers || players.length > MEMORY_META.maxPlayers) {
    throw new Error('Для гри в Меморі із совами потрібно від 2 до 4 гравців');
  }

  const config = MemoryConfigSchema.parse(rawConfig);
  const layout = MEMORY_BOARD_LAYOUTS[config.boardSize];

  const playerStates: MemoryPlayerState[] = players.map((player, seatIndex) => ({
    id: player.id,
    nickname: player.nickname,
    avatarSeed: player.avatarSeed,
    seatIndex,
    score: 0,
    pairsFound: 0,
    streak: 0,
    bestStreak: 0,
    isRemoved: false,
  }));

  return {
    config,
    totalPairs: layout.totalPairs,
    cards: createShuffledMemoryDeck(config.boardSize, rng),
    players: playerStates,
    activePlayerId: playerStates[0].id,
    currentFlips: [],
    matchedPairs: 0,
    turnSeq: 0,
    lastMismatch: null,
    lastMatch: null,
    result: null,
  };
}

export function getMemoryTimerTargetPlayerId(state: MemoryState): string | null {
  return state.result ? null : state.activePlayerId;
}

function buildTechnicalWinOutcome(
  state: MemoryState,
  nextPlayers: readonly MemoryPlayerState[],
  removedPlayerId: string,
  winner: MemoryPlayerState | undefined,
): PlayerRemovedOutcome<MemoryState> {
  const reasonUk = winner
    ? 'Технічна перемога: інші гравці залишили гру'
    : 'Гру завершено: усі гравці залишили партію';
  const result: GameResult = winner
    ? { status: 'win', winnerId: winner.id, loserId: removedPlayerId, reasonUk }
    : { status: 'draw', reasonUk };

  return {
    nextState: {
      ...state,
      players: nextPlayers,
      activePlayerId: null,
      currentFlips: [],
      result,
    },
    noticeUk: reasonUk,
  };
}

export function handleMemoryPlayerRemoved(
  state: MemoryState,
  playerId: string,
): PlayerRemovedOutcome<MemoryState> {
  if (state.result !== null) {
    return { nextState: state };
  }

  const target = state.players.find((player) => player.id === playerId);
  if (!target || target.isRemoved) {
    return { nextState: state };
  }

  const nextPlayers = state.players.map((player) =>
    player.id === playerId ? { ...player, isRemoved: true } : player,
  );
  const remaining = nextPlayers.filter((player) => !player.isRemoved);

  if (remaining.length <= 1) {
    return buildTechnicalWinOutcome(state, nextPlayers, playerId, remaining[0]);
  }

  const wasActive = state.activePlayerId === playerId;
  const nextActivePlayerId = wasActive
    ? findNextActivePlayerId(nextPlayers, playerId)
    : state.activePlayerId;

  return {
    nextState: {
      ...state,
      players: nextPlayers,
      activePlayerId: nextActivePlayerId,
      currentFlips: wasActive ? [] : state.currentFlips,
    },
    noticeUk: wasActive
      ? `${target.nickname} залишив гру — хід переходить далі`
      : `${target.nickname} залишив гру`,
  };
}

function validateMoveWithSchema(
  state: MemoryState,
  playerId: string,
  move: MemoryMove,
): MoveValidation {
  const parsed = MemoryMoveSchema.safeParse(move);
  if (!parsed.success) {
    const reasonUk = parsed.error.issues[0]?.message ?? 'Некоректний формат ходу';
    return { valid: false, reasonUk };
  }
  return validateMemoryMove(state, playerId, parsed.data);
}

export const memoryPlugin: GamePlugin<MemoryConfig, MemoryState, MemoryMove, MemoryView> = {
  meta: MEMORY_META,
  configSchema: MemoryConfigSchema,
  moveSchema: MemoryMoveSchema,
  supportsBots: true,
  createInitialState: createInitialMemoryState,
  getTimerTargetPlayerId: getMemoryTimerTargetPlayerId,
  chooseBotMove: chooseMemoryBotTurn,
  observeStateForBot: observeMemoryStateForBot,
  validateMove: validateMoveWithSchema,
  applyMove(state, playerId, move) {
    const validMove = MemoryMoveSchema.parse(move);
    return applyMemoryMove(state, playerId, validMove);
  },
  applyTimeoutOrSkip: applyMemoryTimeoutOrSkip,
  handlePlayerRemoved: handleMemoryPlayerRemoved,
  getView: getMemoryView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './rules';
export * from './bot';
export * from './view';
