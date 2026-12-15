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
  applyDominoTimeoutOrSkip,
  chooseDominoBotTurn,
  observeDominoStateForBot,
} from './bot';
import {
  createFullDominoDeck,
  createSeededRng,
  findStartingPlayerId,
  getActivePlayers,
  getNextActivePlayerId,
  shuffleDominoTiles,
} from './deck';
import { applyDominoMove, validateDominoMove } from './rules';
import {
  DOMINO_HAND_SIZE,
  DOMINO_MAX_PLAYERS,
  DOMINO_MIN_PLAYERS,
  DominoConfigSchema,
  DominoMoveSchema,
  type DominoConfig,
  type DominoMove,
  type DominoPlayerState,
  type DominoState,
  type DominoView,
} from './types';
import { getDominoView } from './view';

export const DOMINO_META: GameMeta = {
  id: 'domino',
  titleUk: 'Доміно',
  descriptionUk: 'Класичне доміно для 2–4 гравців із базаром і підрахунком очок при «рибі»',
  minPlayers: DOMINO_MIN_PLAYERS,
  maxPlayers: DOMINO_MAX_PLAYERS,
};

export function createInitialDominoState(
  players: PlayerInfo[],
  _config: DominoConfig = {},
  rng: RngFn = Math.random,
): DominoState {
  if (players.length < DOMINO_MIN_PLAYERS || players.length > DOMINO_MAX_PLAYERS) {
    throw new Error('Для гри в Доміно потрібно від 2 до 4 гравців');
  }

  const deck = shuffleDominoTiles(createFullDominoDeck(), rng);
  let cursor = 0;
  const playerStates: DominoPlayerState[] = players.map((player, seatIndex) => {
    const hand = deck.slice(cursor, cursor + DOMINO_HAND_SIZE);
    cursor += DOMINO_HAND_SIZE;
    return {
      id: player.id,
      nickname: player.nickname,
      avatarSeed: player.avatarSeed,
      seatIndex,
      hand,
      isRemoved: false,
    };
  });

  const boneyard = deck.slice(cursor);
  const rawSeed = rng();
  const normalized = Number.isFinite(rawSeed) ? Math.abs(rawSeed) : 0.123456;
  const rngSeed = (Math.floor(normalized * 0x7fffffff) >>> 0) || 1;

  return {
    players: playerStates,
    boneyard,
    chain: [],
    leftEnd: null,
    rightEnd: null,
    activePlayerId: findStartingPlayerId(playerStates),
    consecutivePasses: 0,
    lastActionUk: null,
    result: null,
    rngSeed,
  };
}

export function getDominoTimerTargetPlayerId(state: DominoState): string | null {
  return state.result ? null : state.activePlayerId;
}

export function handleDominoPlayerRemoved(
  state: DominoState,
  playerId: string,
): PlayerRemovedOutcome<DominoState> {
  if (state.result !== null) {
    return { nextState: state };
  }
  const target = state.players.find((player) => player.id === playerId);
  if (!target || target.isRemoved) {
    return { nextState: state };
  }

  const seeded = createSeededRng(state.rngSeed);
  const nextBoneyard = shuffleDominoTiles([...state.boneyard, ...target.hand], seeded.rng);
  const nextPlayers = state.players.map((player) =>
    player.id === playerId ? { ...player, hand: [], isRemoved: true } : player,
  );
  const remaining = getActivePlayers(nextPlayers);

  if (remaining.length <= 1) {
    const winner = remaining[0];
    const reasonUk = `Технічна перемога: ${target.nickname} залишив гру`;
    const result: GameResult = winner
      ? { status: 'win', winnerId: winner.id, loserId: playerId, reasonUk }
      : { status: 'draw', reasonUk };
    return {
      nextState: {
        ...state,
        players: nextPlayers,
        boneyard: nextBoneyard,
        lastActionUk: reasonUk,
        result,
        rngSeed: seeded.getSeed(),
      },
      noticeUk: reasonUk,
    };
  }

  const nextActivePlayerId =
    state.activePlayerId === playerId
      ? getNextActivePlayerId(nextPlayers, playerId)
      : state.activePlayerId;
  const noticeUk = `${target.nickname} залишив гру — його кістяшки повернуто в базар`;

  return {
    nextState: {
      ...state,
      players: nextPlayers,
      boneyard: nextBoneyard,
      activePlayerId: nextActivePlayerId,
      consecutivePasses: nextBoneyard.length > 0 ? 0 : state.consecutivePasses,
      lastActionUk: noticeUk,
      rngSeed: seeded.getSeed(),
    },
    noticeUk,
  };
}

function validateMoveWithSchema(
  state: DominoState,
  playerId: string,
  move: DominoMove,
): MoveValidation {
  const parsed = DominoMoveSchema.safeParse(move);
  if (!parsed.success) {
    const reasonUk = parsed.error.issues[0]?.message ?? 'Некоректний формат ходу';
    return { valid: false, reasonUk };
  }
  return validateDominoMove(state, playerId, parsed.data);
}

export const dominoPlugin: GamePlugin<DominoConfig, DominoState, DominoMove, DominoView> = {
  meta: DOMINO_META,
  configSchema: DominoConfigSchema,
  moveSchema: DominoMoveSchema,
  supportsBots: true,
  createInitialState: createInitialDominoState,
  getTimerTargetPlayerId: getDominoTimerTargetPlayerId,
  chooseBotMove: chooseDominoBotTurn,
  observeStateForBot: observeDominoStateForBot,
  validateMove: validateMoveWithSchema,
  applyMove(state, playerId, move) {
    const validMove = DominoMoveSchema.parse(move);
    return applyDominoMove(state, playerId, validMove);
  },
  applyTimeoutOrSkip: applyDominoTimeoutOrSkip,
  handlePlayerRemoved: handleDominoPlayerRemoved,
  getView: getDominoView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './deck';
export * from './rules';
export * from './bot';
export * from './view';
