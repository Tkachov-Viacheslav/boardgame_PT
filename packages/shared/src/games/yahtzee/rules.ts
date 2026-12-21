import type {
  GameResult,
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
  RngFn,
} from '../../types';
import {
  calculateYahtzeeCategoryScore,
  createEmptyScoreSheet,
  doesRollEarnYahtzeeBonus,
  getAvailableYahtzeeCategories,
  recalculateYahtzeePlayerTotals,
  resolveInitialYahtzeeSeed,
  rollUnheldDice,
} from './scoring';
import {
  YAHTZEE_CATEGORY_LABELS_UK,
  YAHTZEE_EXTRA_BONUS_SCORE,
  YAHTZEE_MAX_ROLLS,
  YAHTZEE_META,
  YAHTZEE_TOTAL_ROUNDS,
  YahtzeeConfigSchema,
  type YahtzeeCategory,
  type YahtzeeConfig,
  type YahtzeeDiceTuple,
  type YahtzeeHeldTuple,
  type YahtzeeMove,
  type YahtzeePlayerState,
  type YahtzeeState,
} from './types';

const EMPTY_HELD: YahtzeeHeldTuple = [false, false, false, false, false];
const INITIAL_DICE: YahtzeeDiceTuple = [1, 2, 3, 4, 5];

function createPlayerState(info: PlayerInfo): YahtzeePlayerState {
  return {
    id: info.id,
    nickname: info.nickname,
    avatarSeed: info.avatarSeed,
    scores: createEmptyScoreSheet(),
    yahtzeeBonusCount: 0,
    upperSubtotal: 0,
    upperBonus: 0,
    lowerSubtotal: 0,
    yahtzeeBonusPoints: 0,
    totalScore: 0,
    filledCount: 0,
    isRemoved: false,
  };
}

export function createInitialYahtzeeState(
  players: PlayerInfo[],
  config: Partial<YahtzeeConfig> = {},
  rng: RngFn = Math.random,
): YahtzeeState {
  if (players.length < YAHTZEE_META.minPlayers || players.length > YAHTZEE_META.maxPlayers) {
    throw new Error(
      `Для гри в Яцзи потрібно від ${YAHTZEE_META.minPlayers} до ${YAHTZEE_META.maxPlayers} гравців`,
    );
  }
  const parsedConfig = YahtzeeConfigSchema.parse(config);
  if (parsedConfig.gameMode !== 'yahtzee') {
    throw new Error('Для режиму Креґу використовуйте його окремі правила');
  }
  const playerStates = players.map(createPlayerState);

  return {
    config: parsedConfig,
    players: playerStates,
    activePlayerId: playerStates[0]?.id ?? null,
    round: 1,
    turnNumber: 1,
    rollsUsed: 0,
    rollSeq: 0,
    rolledMask: EMPTY_HELD,
    dice: INITIAL_DICE,
    held: EMPTY_HELD,
    lastActionUk: null,
    lastScored: null,
    rngSeed: resolveInitialYahtzeeSeed(rng),
    result: null,
  };
}

export function getYahtzeeTimerTargetPlayerId(state: YahtzeeState): string | null {
  return state.result === null ? state.activePlayerId : null;
}

export function shouldPreserveYahtzeeTimer(
  previousState: YahtzeeState,
  nextState: YahtzeeState,
): boolean {
  return (
    nextState.result === null &&
    previousState.activePlayerId === nextState.activePlayerId &&
    previousState.turnNumber === nextState.turnNumber
  );
}

export function buildFinishedYahtzeeResult(
  players: readonly YahtzeePlayerState[],
  totalPlayerCount: number,
): GameResult {
  const active = players.filter((p) => !p.isRemoved);
  if (active.length === 0) {
    return { status: 'draw', reasonUk: 'Усі гравці залишили партію' };
  }

  if (totalPlayerCount <= 1) {
    const solo = active[0]!;
    return {
      status: 'win',
      winnerId: solo.id,
      reasonUk: `Соло-партію завершено: ${solo.totalScore} очок!`,
    };
  }

  const ranked = [...active].sort((a, b) => b.totalScore - a.totalScore);
  const leader = ranked[0]!;
  const tiedLeaders = ranked.filter((p) => p.totalScore === leader.totalScore);

  if (tiedLeaders.length > 1) {
    const names = tiedLeaders.map((p) => p.nickname).join(', ');
    return {
      status: 'draw',
      reasonUk: `Нічия! ${names} набрали по ${leader.totalScore} очок`,
    };
  }

  return {
    status: 'win',
    winnerId: leader.id,
    reasonUk: `${leader.nickname} перемагає з рахунком ${leader.totalScore} очок!`,
  };
}

function findNextPlayablePlayerId(
  players: readonly YahtzeePlayerState[],
  currentPlayerId: string,
): string | null {
  const total = players.length;
  if (total === 0) return null;
  const startIdx = Math.max(
    0,
    players.findIndex((p) => p.id === currentPlayerId),
  );
  for (let offset = 1; offset <= total; offset += 1) {
    const candidate = players[(startIdx + offset) % total]!;
    if (!candidate.isRemoved && candidate.filledCount < YAHTZEE_TOTAL_ROUNDS) {
      return candidate.id;
    }
  }
  return null;
}

function computeNextRoundNumber(players: readonly YahtzeePlayerState[]): number {
  const active = players.filter((p) => !p.isRemoved);
  if (active.length === 0) return YAHTZEE_TOTAL_ROUNDS;
  const minFilled = Math.min(...active.map((p) => p.filledCount));
  return Math.min(YAHTZEE_TOTAL_ROUNDS, minFilled + 1);
}

export function validateYahtzeeMove(
  state: YahtzeeState,
  playerId: string,
  move: YahtzeeMove,
): MoveValidation {
  if (state.result !== null) {
    return { valid: false, reasonUk: 'Партію вже завершено' };
  }
  if (state.activePlayerId !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }
  const player = state.players.find((p) => p.id === playerId && !p.isRemoved);
  if (!player) {
    return { valid: false, reasonUk: 'Гравця не знайдено за столом' };
  }

  if (move.type === 'roll') {
    if (state.rollsUsed >= YAHTZEE_MAX_ROLLS) {
      return { valid: false, reasonUk: 'Ви вже використали всі 3 кидки — оберіть комбінацію' };
    }
    if (state.rollsUsed > 0) {
      const effectiveHeld = move.held ?? state.held;
      if (effectiveHeld.every(Boolean)) {
        return {
          valid: false,
          reasonUk: 'Зніміть фіксацію хоча б з одного кубика для перекидання',
        };
      }
    }
    return { valid: true };
  }

  if (move.type === 'toggleHold' || move.type === 'setHeld') {
    if (state.rollsUsed === 0) {
      return { valid: false, reasonUk: 'Спочатку зробіть перший кидок кубиків' };
    }
    if (state.rollsUsed >= YAHTZEE_MAX_ROLLS) {
      return { valid: false, reasonUk: 'Кидків більше немає — оберіть комбінацію в таблиці' };
    }
    return { valid: true };
  }

  if (state.rollsUsed === 0) {
    return { valid: false, reasonUk: 'Спочатку киньте кубики' };
  }
  if (player.scores[move.category] !== null) {
    return { valid: false, reasonUk: 'Ця комбінація вже заповнена' };
  }
  const allowed = getAvailableYahtzeeCategories(player.scores, state.config);
  if (!allowed.includes(move.category)) {
    return {
      valid: false,
      reasonUk: 'У режимі «По порядку» заповнюйте поточну підсвічену комбінацію',
    };
  }
  return { valid: true };
}

function applyScoreCategoryMove(
  state: YahtzeeState,
  player: YahtzeePlayerState,
  category: YahtzeeCategory,
): YahtzeeState {
  const points = calculateYahtzeeCategoryScore(category, state.dice, player.scores, state.config);
  const bonusAwarded = doesRollEarnYahtzeeBonus(state.dice, player.scores, state.config);
  const nextScores = { ...player.scores, [category]: points };
  const nextBonusCount = player.yahtzeeBonusCount + (bonusAwarded ? 1 : 0);
  const updatedPlayer = recalculateYahtzeePlayerTotals(player, nextScores, nextBonusCount);

  const nextPlayers = state.players.map((p) => (p.id === player.id ? updatedPlayer : p));
  const categoryLabel = YAHTZEE_CATEGORY_LABELS_UK[category];
  const bonusSuffix = bonusAwarded ? ` (+${YAHTZEE_EXTRA_BONUS_SCORE} бонус Яцзи!)` : '';
  const lastActionUk = `${player.nickname}: «${categoryLabel}» — ${points} очок${bonusSuffix}`;
  const lastScored = {
    playerId: player.id,
    nickname: player.nickname,
    category,
    points,
    bonusAwarded,
  };

  const nextActiveId = findNextPlayablePlayerId(nextPlayers, player.id);
  if (nextActiveId === null) {
    return {
      ...state,
      players: nextPlayers,
      activePlayerId: null,
      rollsUsed: 0,
      rolledMask: EMPTY_HELD,
      held: EMPTY_HELD,
      lastActionUk,
      lastScored,
      result: buildFinishedYahtzeeResult(nextPlayers, nextPlayers.length),
    };
  }

  return {
    ...state,
    players: nextPlayers,
    activePlayerId: nextActiveId,
    round: computeNextRoundNumber(nextPlayers),
    turnNumber: state.turnNumber + 1,
    rollsUsed: 0,
    rolledMask: EMPTY_HELD,
    held: EMPTY_HELD,
    lastActionUk,
    lastScored,
  };
}

export function applyYahtzeeMove(
  state: YahtzeeState,
  playerId: string,
  move: YahtzeeMove,
): YahtzeeState {
  const validation = validateYahtzeeMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }
  const player = state.players.find((p) => p.id === playerId)!;

  if (move.type === 'roll') {
    const heldToUse: YahtzeeHeldTuple =
      state.rollsUsed === 0 ? EMPTY_HELD : move.held ? [...move.held] : state.held;
    const rolled = rollUnheldDice(state.dice, heldToUse, state.rngSeed);
    const nextRollsUsed = state.rollsUsed + 1;
    return {
      ...state,
      rollsUsed: nextRollsUsed,
      rollSeq: state.rollSeq + 1,
      rolledMask: rolled.rolledMask,
      dice: rolled.dice,
      held: heldToUse,
      rngSeed: rolled.nextSeed,
      lastActionUk: `${player.nickname} кидає кубики (${nextRollsUsed}/${YAHTZEE_MAX_ROLLS})`,
    };
  }

  if (move.type === 'toggleHold') {
    const nextHeld: [boolean, boolean, boolean, boolean, boolean] = [...state.held];
    nextHeld[move.index] = !nextHeld[move.index];
    return {
      ...state,
      held: nextHeld,
      rolledMask: EMPTY_HELD,
    };
  }

  if (move.type === 'setHeld') {
    return {
      ...state,
      held: [...move.held],
      rolledMask: EMPTY_HELD,
    };
  }

  return applyScoreCategoryMove(state, player, move.category);
}

export function handleYahtzeePlayerRemoved(
  state: YahtzeeState,
  playerId: string,
): PlayerRemovedOutcome<YahtzeeState> {
  if (state.result !== null) {
    return { nextState: state };
  }
  const target = state.players.find((p) => p.id === playerId && !p.isRemoved);
  if (!target) {
    return { nextState: state };
  }

  const nextPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, isRemoved: true } : p,
  );
  const active = nextPlayers.filter((p) => !p.isRemoved);

  if (active.length === 0) {
    return {
      nextState: {
        ...state,
        players: nextPlayers,
        activePlayerId: null,
        result: { status: 'draw', reasonUk: 'Усі гравці залишили партію' },
      },
      noticeUk: `${target.nickname} залишив гру — партію завершено`,
    };
  }

  if (state.players.length > 1 && active.length === 1) {
    const winner = active[0]!;
    return {
      nextState: {
        ...state,
        players: nextPlayers,
        activePlayerId: null,
        result: {
          status: 'win',
          winnerId: winner.id,
          loserId: playerId,
          reasonUk: `${winner.nickname} перемагає — суперники залишили гру`,
        },
      },
      noticeUk: `${target.nickname} залишив гру`,
    };
  }

  if (state.activePlayerId !== playerId) {
    return {
      nextState: {
        ...state,
        players: nextPlayers,
        round: computeNextRoundNumber(nextPlayers),
      },
      noticeUk: `${target.nickname} залишив гру`,
    };
  }

  const nextActiveId = findNextPlayablePlayerId(nextPlayers, playerId);
  if (nextActiveId === null) {
    return {
      nextState: {
        ...state,
        players: nextPlayers,
        activePlayerId: null,
        rollsUsed: 0,
        rolledMask: EMPTY_HELD,
        held: EMPTY_HELD,
        result: buildFinishedYahtzeeResult(nextPlayers, nextPlayers.length),
      },
      noticeUk: `${target.nickname} залишив гру — партію завершено`,
    };
  }

  return {
    nextState: {
      ...state,
      players: nextPlayers,
      activePlayerId: nextActiveId,
      round: computeNextRoundNumber(nextPlayers),
      turnNumber: state.turnNumber + 1,
      rollsUsed: 0,
      rolledMask: EMPTY_HELD,
      held: EMPTY_HELD,
    },
    noticeUk: `${target.nickname} залишив гру`,
  };
}
