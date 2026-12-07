import type { GameResult, MoveValidation, PlayerInfo, PlayerRemovedOutcome, RngFn } from '../../types';
import { createInitialPoints, getOpponentColor, nextDiceRoll } from './board';
import { applySingleCheckerMove, getLegalBackgammonMoves } from './moves';
import {
  BackgammonConfigSchema,
  CHECKERS_PER_PLAYER,
  type BackgammonColor,
  type BackgammonConfig,
  type BackgammonMove,
  type BackgammonState,
} from './types';

function resolveInitialSeed(rng: RngFn): number {
  const raw = rng();
  const normalized = Number.isFinite(raw) ? Math.abs(raw) : 0.314159;
  return (Math.floor(normalized * 0x7fffffff) >>> 0) || 1;
}

export function createInitialBackgammonState(
  players: PlayerInfo[],
  config: Partial<BackgammonConfig> = {},
  rng: RngFn = Math.random,
): BackgammonState {
  if (players.length !== 2) {
    throw new Error('Для гри в нарди потрібні рівно 2 гравці');
  }
  const [whitePlayer, blackPlayer] = players;
  const parsedConfig = BackgammonConfigSchema.parse(config);

  return {
    variant: parsedConfig.variant,
    points: createInitialPoints(parsedConfig.variant),
    bar: { white: 0, black: 0 },
    borneOff: { white: 0, black: 0 },
    players: {
      white: { ...whitePlayer!, color: 'white' },
      black: { ...blackPlayer!, color: 'black' },
    },
    turnColor: 'white',
    phase: 'roll',
    dice: null,
    remainingDice: [],
    turnCount: { white: 0, black: 0 },
    headMovesThisTurn: 0,
    rngSeed: resolveInitialSeed(rng),
    lastActionUk: null,
    result: null,
  };
}

export function getBackgammonTimerTargetPlayerId(state: BackgammonState): string | null {
  if (state.result !== null) {
    return null;
  }
  return state.players[state.turnColor].id;
}

export function validateBackgammonMove(
  state: BackgammonState,
  playerId: string,
  move: BackgammonMove,
): MoveValidation {
  if (state.result !== null) {
    return { valid: false, reasonUk: 'Партію вже завершено' };
  }
  const activePlayer = state.players[state.turnColor];
  if (activePlayer.id !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід суперника' };
  }

  if (move.type === 'roll') {
    return state.phase === 'roll'
      ? { valid: true }
      : { valid: false, reasonUk: 'Кубики вже кинуті — зробіть хід' };
  }

  if (state.phase !== 'move') {
    return { valid: false, reasonUk: 'Спочатку киньте кубики' };
  }

  const legal = getLegalBackgammonMoves(state);
  const found = legal.some(
    (entry) => entry.from === move.from && entry.to === move.to && entry.die === move.die,
  );
  return found ? { valid: true } : { valid: false, reasonUk: 'Такий хід неможливий за правилами' };
}

function advanceToNextTurn(
  state: BackgammonState,
  finishedColor: BackgammonColor,
  lastActionUk: string,
): BackgammonState {
  const nextColor = getOpponentColor(finishedColor);
  return {
    ...state,
    turnColor: nextColor,
    phase: 'roll',
    dice: null,
    remainingDice: [],
    turnCount: {
      ...state.turnCount,
      [finishedColor]: state.turnCount[finishedColor] + 1,
    },
    headMovesThisTurn: 0,
    lastActionUk,
  };
}

function applyRollAction(state: BackgammonState): BackgammonState {
  const { dice, nextSeed } = nextDiceRoll(state.rngSeed);
  const remainingDice =
    dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [dice[0], dice[1]];
  const rolledState: BackgammonState = {
    ...state,
    phase: 'move',
    dice,
    remainingDice,
    rngSeed: nextSeed,
    lastActionUk: `${state.players[state.turnColor].nickname}: ${dice[0]}–${dice[1]}`,
  };

  if (getLegalBackgammonMoves(rolledState).length === 0) {
    return advanceToNextTurn(
      rolledState,
      state.turnColor,
      `${state.players[state.turnColor].nickname}: ${dice[0]}–${dice[1]} (немає ходів)`,
    );
  }
  return rolledState;
}

export function applyBackgammonMove(
  state: BackgammonState,
  playerId: string,
  move: BackgammonMove,
): BackgammonState {
  const validation = validateBackgammonMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }
  if (move.type === 'roll') {
    return applyRollAction(state);
  }

  const color = state.turnColor;
  const opponent = getOpponentColor(color);
  const nextState = applySingleCheckerMove(state, {
    from: move.from,
    to: move.to,
    die: move.die,
  });

  if (nextState.borneOff[color] >= CHECKERS_PER_PLAYER) {
    const isMars = nextState.borneOff[opponent] === 0;
    const reasonUk = isMars
      ? `${state.players[color].nickname} вивів усі фішки (марс)`
      : `${state.players[color].nickname} вивів усі фішки`;
    return {
      ...nextState,
      remainingDice: [],
      lastActionUk: reasonUk,
      result: {
        status: 'win',
        winnerId: state.players[color].id,
        loserId: state.players[opponent].id,
        reasonUk,
      },
    };
  }

  if (nextState.remainingDice.length === 0 || getLegalBackgammonMoves(nextState).length === 0) {
    return advanceToNextTurn(
      nextState,
      color,
      state.lastActionUk ?? `${state.players[color].nickname} завершив хід`,
    );
  }
  return nextState;
}

export function handleBackgammonPlayerRemoved(
  state: BackgammonState,
  playerId: string,
): PlayerRemovedOutcome<BackgammonState> {
  if (state.result !== null) {
    return { nextState: state };
  }
  const isWhite = state.players.white.id === playerId;
  const isBlack = state.players.black.id === playerId;
  if (!isWhite && !isBlack) {
    return { nextState: state };
  }

  const winner = isWhite ? state.players.black : state.players.white;
  const reasonUk = 'Технічна перемога: суперник залишив гру';
  const result: GameResult = {
    status: 'win',
    winnerId: winner.id,
    loserId: playerId,
    reasonUk,
  };
  return {
    nextState: { ...state, result, lastActionUk: reasonUk },
    noticeUk: reasonUk,
  };
}
