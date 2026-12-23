import type {
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
  ParticipantRole,
  RngFn,
  TimeoutOrSkipOutcome,
} from '../../types';
import { nextYahtzeeDie, resolveInitialYahtzeeSeed } from './scoring';
import type {
  KregCombination,
  KregConfig,
  KregDiceTuple,
  KregHeldTuple,
  KregMove,
  KregPlayerState,
  KregState,
  KregView,
} from './types';

export const KREG_COMBINATION_LABELS_UK: Readonly<Record<KregCombination, string>> = {
  kreg: 'Креґ · пара + сума 13',
  thirteen: 'Тринадцять · сума 13',
  straight: 'Стріт',
  threeOfAKind: 'Трійка',
  pair: 'Пара',
  none: 'Без комбінації',
};
const EMPTY_HELD: KregHeldTuple = [false, false, false];
const INITIAL_DICE: KregDiceTuple = [1, 1, 1];

export function scoreKregDice(dice: KregDiceTuple): {
  combination: KregCombination;
  points: number;
} {
  const sorted = [...dice].sort((a, b) => a - b);
  const [a, b, c] = sorted;
  const total = dice[0] + dice[1] + dice[2];
  if (total === 13 && (a === b || b === c)) return { combination: 'kreg', points: 50 };
  if (total === 13) return { combination: 'thirteen', points: 27 };
  if ([[1, 2, 3], [4, 5, 6], [1, 3, 5], [2, 4, 6]].some((line) =>
    line.every((face, index) => sorted[index] === face),
  )) return { combination: 'straight', points: 25 };
  if (a === c) return { combination: 'threeOfAKind', points: 20 };
  if (a === b || b === c) return { combination: 'pair', points: 10 };
  return { combination: 'none', points: 0 };
}

export function createInitialKregState(
  players: PlayerInfo[],
  config: KregConfig,
  rng: RngFn = Math.random,
): KregState {
  if (players.length < 1 || players.length > 6) {
    throw new Error('Для Креґу потрібно від 1 до 6 гравців');
  }
  return {
    config,
    players: players.map((player) => ({
      ...player,
      roundScores: [],
      totalScore: 0,
      isRemoved: false,
    })),
    activePlayerId: players[0]?.id ?? null,
    round: 1,
    turnNumber: 1,
    rollsUsed: 0,
    rollSeq: 0,
    rolledMask: EMPTY_HELD,
    dice: INITIAL_DICE,
    held: EMPTY_HELD,
    rngSeed: resolveInitialYahtzeeSeed(rng),
    lastActionUk: null,
    lastScored: null,
    result: null,
  };
}

export function validateKregMove(
  state: KregState,
  playerId: string,
  move: KregMove,
): MoveValidation {
  if (state.result) return { valid: false, reasonUk: 'Партію вже завершено' };
  if (state.activePlayerId !== playerId) return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  if (!state.players.some((player) => player.id === playerId && !player.isRemoved)) {
    return { valid: false, reasonUk: 'Гравця не знайдено за столом' };
  }
  if (move.type === 'kregRoll') {
    if (state.rollsUsed >= 2) return { valid: false, reasonUk: 'У Креґу доступно лише два кидки' };
    if (state.rollsUsed === 1 && (move.held ?? state.held).every(Boolean)) {
      return { valid: false, reasonUk: 'Зніміть фіксацію хоча б з одного кубика' };
    }
    return { valid: true };
  }
  if (move.type === 'kregSetHeld') {
    return state.rollsUsed === 1
      ? { valid: true }
      : { valid: false, reasonUk: 'Кубики можна фіксувати лише після першого кидка' };
  }
  return state.rollsUsed > 0
    ? { valid: true }
    : { valid: false, reasonUk: 'Спочатку киньте кубики' };
}

function getNextPlayer(players: readonly KregPlayerState[], currentId: string, totalRounds: number): KregPlayerState | undefined {
  const currentIndex = players.findIndex((player) => player.id === currentId);
  for (let offset = 1; offset <= players.length; offset += 1) {
    const player = players[(Math.max(currentIndex, 0) + offset) % players.length];
    if (player && !player.isRemoved && player.roundScores.length < totalRounds) return player;
  }
  return undefined;
}

function finishKreg(
  state: KregState,
  players: readonly KregPlayerState[],
  overrides: Partial<Pick<KregState, 'lastActionUk' | 'lastScored'>> = {},
): KregState {
  const active = players.filter((player) => !player.isRemoved);
  const topScore = Math.max(...active.map((player) => player.totalScore));
  const leaders = active.filter((player) => player.totalScore === topScore);
  const result = leaders.length === 1
    ? { status: 'win' as const, winnerId: leaders[0]!.id, reasonUk: `${leaders[0]!.nickname} перемагає з рахунком ${topScore} очок!` }
    : { status: 'draw' as const, reasonUk: `Нічия! Гравці набрали по ${topScore} очок` };
  return {
    ...state,
    players,
    activePlayerId: null,
    round: state.config.rounds,
    rollsUsed: 0,
    rolledMask: EMPTY_HELD,
    held: EMPTY_HELD,
    ...overrides,
    result,
  };
}

function scoreKregTurn(state: KregState, playerId: string): KregState {
  const scored = scoreKregDice(state.dice);
  const current = state.players.find((player) => player.id === playerId)!;
  const updated: KregPlayerState = {
    ...current,
    roundScores: [...current.roundScores, scored.points],
    totalScore: current.totalScore + scored.points,
  };
  const players = state.players.map((player) => player.id === playerId ? updated : player);
  const lastActionUk = `${current.nickname}: ${KREG_COMBINATION_LABELS_UK[scored.combination]} — ${scored.points} очок`;
  const lastScored = { playerId, nickname: current.nickname, ...scored };
  const nextPlayer = getNextPlayer(players, playerId, state.config.rounds);
  if (!nextPlayer) return finishKreg(state, players, { lastActionUk, lastScored });
  const active = players.filter((player) => !player.isRemoved);
  const round = Math.min(state.config.rounds, 1 + Math.min(...active.map((player) => player.roundScores.length)));
  return {
    ...state,
    players,
    activePlayerId: nextPlayer.id,
    round,
    turnNumber: state.turnNumber + 1,
    rollsUsed: 0,
    rolledMask: EMPTY_HELD,
    held: EMPTY_HELD,
    lastActionUk,
    lastScored,
  };
}

export function applyKregMove(state: KregState, playerId: string, move: KregMove): KregState {
  const validation = validateKregMove(state, playerId, move);
  if (!validation.valid) throw new Error(validation.reasonUk);
  if (move.type === 'kregSetHeld') return { ...state, held: [...move.held] };
  if (move.type === 'kregScore') return scoreKregTurn(state, playerId);

  const held = state.rollsUsed === 0 ? EMPTY_HELD : move.held ?? state.held;
  const dice: [number, number, number] = [...state.dice];
  const rolledMask: [boolean, boolean, boolean] = [false, false, false];
  let rngSeed = state.rngSeed;
  for (let index = 0; index < 3; index += 1) {
    if (held[index]) continue;
    const roll = nextYahtzeeDie(rngSeed);
    dice[index] = roll.die;
    rngSeed = roll.nextSeed;
    rolledMask[index] = true;
  }
  return {
    ...state,
    dice,
    held: [...held],
    rolledMask,
    rollsUsed: state.rollsUsed + 1,
    rollSeq: state.rollSeq + 1,
    rngSeed,
    lastActionUk: `${state.players.find((player) => player.id === playerId)?.nickname ?? 'Гравець'} кидає кубики (${state.rollsUsed + 1}/2)`,
  };
}

export function getKregTimerTargetPlayerId(state: KregState): string | null {
  return state.result ? null : state.activePlayerId;
}

export function shouldPreserveKregTimer(previous: KregState, next: KregState): boolean {
  return next.result === null && previous.activePlayerId === next.activePlayerId && previous.turnNumber === next.turnNumber;
}

export function getKregView(state: KregState, viewerId: string, role: ParticipantRole): KregView {
  const scoring = state.rollsUsed > 0 ? scoreKregDice(state.dice) : null;
  return {
    ...state,
    players: state.players.map((player) => ({ ...player, roundScores: [...player.roundScores] })),
    totalRounds: state.config.rounds,
    rollsLeft: Math.max(0, 2 - state.rollsUsed),
    canRoll: state.result === null && role === 'player' && state.activePlayerId === viewerId && state.rollsUsed < 2,
    canToggleHold: state.result === null && role === 'player' && state.activePlayerId === viewerId && state.rollsUsed === 1,
    canScore: state.result === null && role === 'player' && state.activePlayerId === viewerId && state.rollsUsed > 0,
    currentCombination: scoring?.combination ?? null,
    currentPoints: scoring?.points ?? 0,
  };
}

export function chooseKregBotMove(state: KregState, botId: string): KregMove | null {
  if (state.result || state.activePlayerId !== botId) return null;
  if (state.rollsUsed === 0) return { type: 'kregRoll' };
  if (state.rollsUsed === 2 || scoreKregDice(state.dice).points >= 25) return { type: 'kregScore' };
  const counts = new Map<number, number>();
  for (const die of state.dice) counts.set(die, (counts.get(die) ?? 0) + 1);
  const pairFace = [...counts].find(([, count]) => count >= 2)?.[0];
  const held: KregHeldTuple = pairFace === undefined
    ? [false, false, false]
    : [state.dice[0] === pairFace, state.dice[1] === pairFace, state.dice[2] === pairFace];
  return { type: 'kregRoll', held };
}

export function applyKregTimeoutOrSkip(state: KregState, targetPlayerId: string): TimeoutOrSkipOutcome<KregState> {
  if (state.activePlayerId !== targetPlayerId || state.result) {
    return { nextState: state, noticeUk: 'Хід уже завершено' };
  }
  const rolled = state.rollsUsed === 0 ? applyKregMove(state, targetPlayerId, { type: 'kregRoll' }) : state;
  return {
    nextState: applyKregMove(rolled, targetPlayerId, { type: 'kregScore' }),
    noticeUk: 'Час вичерпано: результат Креґу зараховано автоматично',
  };
}

export function handleKregPlayerRemoved(state: KregState, playerId: string): PlayerRemovedOutcome<KregState> {
  if (state.result) return { nextState: state };
  const target = state.players.find((player) => player.id === playerId && !player.isRemoved);
  if (!target) return { nextState: state };
  const players = state.players.map((player) => player.id === playerId ? { ...player, isRemoved: true } : player);
  const active = players.filter((player) => !player.isRemoved);
  if (!active.length) {
    return { nextState: { ...state, players, activePlayerId: null, result: { status: 'draw', reasonUk: 'Усі гравці залишили партію' } } };
  }
  if (state.players.length > 1 && active.length === 1) {
    return { nextState: { ...state, players, activePlayerId: null, result: { status: 'win', winnerId: active[0]!.id, loserId: playerId, reasonUk: `${active[0]!.nickname} перемагає — суперники залишили гру` } } };
  }
  if (state.activePlayerId !== playerId) return { nextState: { ...state, players } };
  const nextPlayer = getNextPlayer(players, playerId, state.config.rounds);
  if (!nextPlayer) return { nextState: finishKreg(state, players) };
  const round = Math.min(state.config.rounds, 1 + Math.min(...active.map((player) => player.roundScores.length)));
  return {
    nextState: {
      ...state,
      players,
      activePlayerId: nextPlayer.id,
      round,
      turnNumber: state.turnNumber + 1,
      rollsUsed: 0,
      held: EMPTY_HELD,
      rolledMask: EMPTY_HELD,
    },
    noticeUk: `${target.nickname} залишив гру`,
  };
}
