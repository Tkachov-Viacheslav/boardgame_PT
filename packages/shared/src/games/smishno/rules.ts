import type { MoveValidation, PlayerInfo, RngFn } from '../../types';
import {
  applyClassicMove,
  resolveDiceRollRound,
  resolveVotingIfComplete,
  transitionSubmissionsToRevealing,
  validateClassicMove,
} from './classic-rules';
import { getActiveSmishnoDeck, type SmishnoDeck } from './deck';
import { applyFortuneMove, validateFortuneMove } from './fortune-rules';
import {
  buildClassicResult,
  getActivePlayers,
  getNextActivePlayerId,
  refillHandsToSize,
} from './helpers';
import { createInitialSeed, shuffleWithSeed } from './rng';
import {
  SMISHNO_HAND_SIZE,
  SmishnoConfigSchema,
  type SmishnoCard,
  type SmishnoConfig,
  type SmishnoDicePair,
  type SmishnoMove,
  type SmishnoPlayerState,
  type SmishnoState,
} from './types';

export function getSmishnoMinPlayers(config: Partial<SmishnoConfig>): number {
  const parsed = SmishnoConfigSchema.safeParse(config);
  const mode = parsed.success ? parsed.data.mode : 'classic';
  return mode === 'fortune' ? 1 : 3;
}

function toCardList(texts: readonly string[], prefix: string): SmishnoCard[] {
  return texts.map((text, idx) => ({ id: `${prefix}-${idx + 1}`, text }));
}

export function createInitialSmishnoState(
  players: PlayerInfo[],
  rawConfig: Partial<SmishnoConfig> = {},
  rng?: RngFn,
  customDeck?: SmishnoDeck,
): SmishnoState {
  const config = SmishnoConfigSchema.parse(rawConfig);
  const deck = customDeck ?? getActiveSmishnoDeck();
  const initialSeed = createInitialSeed(rng);
  const blackShuffle = shuffleWithSeed(toCardList(deck.black, 'b'), initialSeed);
  const whiteShuffle = shuffleWithSeed(toCardList(deck.white, 'w'), blackShuffle.nextSeed);
  const blackDeck =
    config.mode === 'classic' && config.endMode === 'black_limit'
      ? blackShuffle.items.slice(0, config.blackCardLimit)
      : blackShuffle.items;

  const playerStates: SmishnoPlayerState[] = players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    avatarSeed: p.avatarSeed,
    hand: [],
    score: 0,
    wonBlackCards: [],
    removed: false,
  }));

  const diceRolls: Record<string, SmishnoDicePair | null> = {};
  for (const player of players) {
    diceRolls[player.id] = null;
  }

  const baseState: SmishnoState = {
    rngSeed: whiteShuffle.nextSeed,
    config,
    phase: config.mode === 'fortune' ? 'fortune_ask' : 'dice_roll',
    roundNumber: 0,
    players: playerStates,
    hostPlayerId: null,
    blackDeck,
    whiteDeck: whiteShuffle.items,
    whiteDiscard: [],
    currentBlackCard: null,
    diceRound: 1,
    diceContenders: players.map((p) => p.id),
    diceRolls,
    previousDiceRolls: null,
    diceNoticeUk: null,
    submittingPlayerIds: [],
    submissions: {},
    tableEntries: [],
    focusedEntryId: null,
    voteRound: 1,
    votingCandidates: [],
    votes: {},
    previousVoteCounts: null,
    voteNoticeUk: null,
    lastRoundSummary: null,
    fortunePlayerId: config.mode === 'fortune' ? (players[0]?.id ?? null) : null,
    fortuneQuestion: null,
    fortuneDrawnCards: [],
    fortuneHistory: [],
    result: null,
  };

  return config.mode === 'fortune'
    ? baseState
    : refillHandsToSize(baseState, SMISHNO_HAND_SIZE);
}

export function validateSmishnoMove(
  state: SmishnoState,
  playerId: string,
  move: SmishnoMove,
): MoveValidation {
  if (state.result !== null || state.phase === 'finished') {
    return { valid: false, reasonUk: 'Партію вже завершено' };
  }
  return state.config.mode === 'fortune'
    ? validateFortuneMove(state, playerId, move)
    : validateClassicMove(state, playerId, move);
}

export function applySmishnoMove(
  state: SmishnoState,
  playerId: string,
  move: SmishnoMove,
): SmishnoState {
  return state.config.mode === 'fortune'
    ? applyFortuneMove(state, playerId, move)
    : applyClassicMove(state, playerId, move);
}

function handleFortunePlayerRemoved(state: SmishnoState, playerId: string): SmishnoState {
  const active = getActivePlayers(state.players);
  if (active.length === 0) {
    return {
      ...state,
      phase: 'finished',
      fortunePlayerId: null,
      result: { status: 'draw', reasonUk: 'Усі гравці залишили сесію гадання' },
    };
  }
  if (state.fortunePlayerId !== playerId) {
    return state;
  }
  const nextPlayerId = getNextActivePlayerId(state.players, playerId);
  return {
    ...state,
    phase: 'fortune_ask',
    fortunePlayerId: nextPlayerId,
    fortuneQuestion: null,
    fortuneDrawnCards: [],
    whiteDiscard: [...state.whiteDiscard, ...state.fortuneDrawnCards],
  };
}

function handleClassicPlayerRemoved(state: SmishnoState, playerId: string): SmishnoState {
  const active = getActivePlayers(state.players);
  if (active.length < 3) {
    return {
      ...state,
      phase: 'finished',
      result: buildClassicResult(state.players, 'Недостатньо гравців для продовження'),
    };
  }

  let nextState: SmishnoState = state;
  if (nextState.hostPlayerId === playerId) {
    nextState = {
      ...nextState,
      hostPlayerId: getNextActivePlayerId(nextState.players, playerId),
    };
  }

  if (nextState.phase === 'dice_roll') {
    const remaining = nextState.diceContenders.filter((id) => id !== playerId);
    const nextRolls = { ...nextState.diceRolls };
    delete nextRolls[playerId];
    if (remaining.length === 1) {
      const winnerId = remaining[0]!;
      return {
        ...nextState,
        phase: 'draw_black',
        hostPlayerId: winnerId,
        diceContenders: remaining,
        diceRolls: nextRolls,
        diceNoticeUk: 'Суперник залишив гру — ведучий визначений автоматично.',
      };
    }
    return resolveDiceRollRound({ ...nextState, diceContenders: remaining, diceRolls: nextRolls });
  }

  if (nextState.phase === 'submitting') {
    const nextSubmitting = nextState.submittingPlayerIds.filter((id) => id !== playerId);
    const nextSubmissions = { ...nextState.submissions };
    const returnedCard = nextSubmissions[playerId];
    delete nextSubmissions[playerId];
    return transitionSubmissionsToRevealing({
      ...nextState,
      submittingPlayerIds: nextSubmitting,
      submissions: nextSubmissions,
      whiteDiscard: returnedCard ? [...nextState.whiteDiscard, returnedCard] : nextState.whiteDiscard,
    });
  }

  if (nextState.phase === 'voting') {
    const nextVotes = { ...nextState.votes };
    delete nextVotes[playerId];
    return resolveVotingIfComplete({ ...nextState, votes: nextVotes });
  }

  return nextState;
}

export function handleSmishnoPlayerRemoved(
  state: SmishnoState,
  playerId: string,
): { nextState: SmishnoState; noticeUk: string } {
  const leaving = state.players.find((p) => p.id === playerId);
  if (!leaving || leaving.removed || state.result !== null) {
    return { nextState: state, noticeUk: 'Гравець залишив стіл' };
  }

  const nextPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, removed: true, hand: [] } : p,
  );
  const withClearedHand: SmishnoState = {
    ...state,
    players: nextPlayers,
    whiteDiscard: [...state.whiteDiscard, ...leaving.hand],
  };

  const nextState =
    state.config.mode === 'fortune'
      ? handleFortunePlayerRemoved(withClearedHand, playerId)
      : handleClassicPlayerRemoved(withClearedHand, playerId);

  return {
    nextState,
    noticeUk: nextState.result
      ? `${leaving.nickname} залишив(ла) стіл — гру завершено`
      : `${leaving.nickname} залишив(ла) стіл`,
  };
}

function addClassicPlayerToPhase(state: SmishnoState, playerId: string): SmishnoState {
  if (state.phase === 'dice_roll' && state.diceRound === 1) {
    if (state.diceContenders.includes(playerId)) return state;
    return {
      ...state,
      diceContenders: [...state.diceContenders, playerId],
      diceRolls: { ...state.diceRolls, [playerId]: null },
    };
  }
  if (state.phase === 'submitting') {
    if (state.submittingPlayerIds.includes(playerId)) return state;
    return {
      ...state,
      submittingPlayerIds: [...state.submittingPlayerIds, playerId],
    };
  }
  return state;
}

export function handleSmishnoPlayerAdded(
  state: SmishnoState,
  player: PlayerInfo,
): { nextState: SmishnoState; noticeUk: string } {
  if (state.result !== null || state.phase === 'finished') {
    return { nextState: state, noticeUk: 'Партію вже завершено' };
  }

  const existing = state.players.find((p) => p.id === player.id);
  if (existing && !existing.removed) {
    return { nextState: state, noticeUk: `${player.nickname} уже за столом` };
  }

  const nextPlayers: SmishnoPlayerState[] = existing
    ? state.players.map((p) =>
        p.id === player.id
          ? { ...p, nickname: player.nickname, avatarSeed: player.avatarSeed, removed: false }
          : p,
      )
    : [
        ...state.players,
        {
          id: player.id,
          nickname: player.nickname,
          avatarSeed: player.avatarSeed,
          hand: [],
          score: 0,
          wonBlackCards: [],
          removed: false,
        },
      ];

  const withPlayer: SmishnoState = { ...state, players: nextPlayers };

  if (state.config.mode === 'fortune') {
    return {
      nextState: {
        ...withPlayer,
        fortunePlayerId: withPlayer.fortunePlayerId ?? player.id,
      },
      noticeUk: `${player.nickname} приєднався(лась) до гадання`,
    };
  }

  const refilled = refillHandsToSize(withPlayer, SMISHNO_HAND_SIZE);
  return {
    nextState: addClassicPlayerToPhase(refilled, player.id),
    noticeUk: `${player.nickname} вступив(ла) у гру`,
  };
}
