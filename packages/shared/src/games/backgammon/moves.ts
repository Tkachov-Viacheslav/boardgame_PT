import {
  clonePoints,
  fromLongStep,
  getHeadPointIndex,
  getOpponentColor,
  isAllInHome,
  toLongStep,
} from './board';
import {
  CHECKERS_PER_PLAYER,
  POINT_COUNT,
  type BackgammonColor,
  type BackgammonLegalMove,
  type BackgammonPoint,
  type BackgammonState,
} from './types';

function canLandShort(point: BackgammonPoint, color: BackgammonColor): boolean {
  return point.owner === null || point.owner === color || point.count <= 1;
}

function canLandLong(point: BackgammonPoint, color: BackgammonColor): boolean {
  return point.owner === null || point.owner === color;
}

function hasFurthestCheckerShort(
  points: readonly BackgammonPoint[],
  color: BackgammonColor,
  from: number,
): boolean {
  if (color === 'white') {
    for (let i = from + 1; i <= 5; i += 1) {
      if (points[i]!.owner === 'white' && points[i]!.count > 0) return false;
    }
    return true;
  }
  for (let i = 18; i < from; i += 1) {
    if (points[i]!.owner === 'black' && points[i]!.count > 0) return false;
  }
  return true;
}

function hasFurthestCheckerLong(
  points: readonly BackgammonPoint[],
  color: BackgammonColor,
  step: number,
): boolean {
  for (let s = 18; s < step; s += 1) {
    const idx = fromLongStep(color, s);
    if (points[idx]!.owner === color && points[idx]!.count > 0) return false;
  }
  return true;
}

function getShortMovesForDie(
  state: BackgammonState,
  color: BackgammonColor,
  die: number,
): BackgammonLegalMove[] {
  const moves: BackgammonLegalMove[] = [];
  if (state.bar[color] > 0) {
    const entryIdx = color === 'white' ? POINT_COUNT - die : die - 1;
    if (canLandShort(state.points[entryIdx]!, color)) {
      moves.push({ from: 'bar', to: entryIdx, die });
    }
    return moves;
  }

  const allHome = isAllInHome(state.points, state.bar[color], color, 'short');
  for (let from = 0; from < POINT_COUNT; from += 1) {
    const pt = state.points[from]!;
    if (pt.owner !== color || pt.count === 0) continue;
    const rawTo = color === 'white' ? from - die : from + die;
    if (rawTo >= 0 && rawTo < POINT_COUNT) {
      if (canLandShort(state.points[rawTo]!, color)) {
        moves.push({ from, to: rawTo, die });
      }
      continue;
    }
    const isExact = color === 'white' ? rawTo === -1 : rawTo === POINT_COUNT;
    if (allHome && (isExact || hasFurthestCheckerShort(state.points, color, from))) {
      moves.push({ from, to: 'off', die });
    }
  }
  return moves;
}

function getMaxHeadMovesForTurn(state: BackgammonState, color: BackgammonColor): number {
  const isFirstTurn = state.turnCount[color] === 0;
  if (!isFirstTurn || !state.dice) return 1;
  const [d1, d2] = state.dice;
  const isSpecialDouble = d1 === d2 && (d1 === 3 || d1 === 4 || d1 === 6);
  return isSpecialDouble ? 2 : 1;
}

function getLongMovesForDie(
  state: BackgammonState,
  color: BackgammonColor,
  die: number,
): BackgammonLegalMove[] {
  const moves: BackgammonLegalMove[] = [];
  const headIdx = getHeadPointIndex(color);
  const canLeaveHead = state.headMovesThisTurn < getMaxHeadMovesForTurn(state, color);
  const allHome = isAllInHome(state.points, 0, color, 'long');

  for (let from = 0; from < POINT_COUNT; from += 1) {
    const pt = state.points[from]!;
    if (pt.owner !== color || pt.count === 0) continue;
    if (from === headIdx && !canLeaveHead) continue;

    const step = toLongStep(color, from);
    const nextStep = step + die;
    if (nextStep < POINT_COUNT) {
      const to = fromLongStep(color, nextStep);
      if (canLandLong(state.points[to]!, color)) {
        moves.push({ from, to, die });
      }
      continue;
    }
    if (allHome && (nextStep === POINT_COUNT || hasFurthestCheckerLong(state.points, color, step))) {
      moves.push({ from, to: 'off', die });
    }
  }
  return moves;
}

function getSingleDieMoves(
  state: BackgammonState,
  color: BackgammonColor,
  die: number,
): BackgammonLegalMove[] {
  return state.variant === 'short'
    ? getShortMovesForDie(state, color, die)
    : getLongMovesForDie(state, color, die);
}

export function applySingleCheckerMove(
  state: BackgammonState,
  move: BackgammonLegalMove,
): BackgammonState {
  const color = state.turnColor;
  const opponent = getOpponentColor(color);
  const points = clonePoints(state.points);
  const bar = { ...state.bar };
  const borneOff = { ...state.borneOff };

  if (move.from === 'bar') {
    bar[color] -= 1;
  } else {
    const src = points[move.from]!;
    const nextCount = src.count - 1;
    points[move.from] = { owner: nextCount > 0 ? color : null, count: nextCount };
  }

  if (move.to === 'off') {
    borneOff[color] += 1;
  } else {
    const dst = points[move.to]!;
    if (dst.owner === opponent && dst.count === 1) {
      bar[opponent] += 1;
      points[move.to] = { owner: color, count: 1 };
    } else {
      points[move.to] = { owner: color, count: dst.count + 1 };
    }
  }

  const dieIdx = state.remainingDice.indexOf(move.die);
  const remainingDice =
    dieIdx === -1
      ? [...state.remainingDice]
      : state.remainingDice.filter((_, idx) => idx !== dieIdx);

  const leftHead =
    state.variant === 'long' && move.from === getHeadPointIndex(color) ? 1 : 0;

  return {
    ...state,
    points,
    bar,
    borneOff,
    remainingDice,
    headMovesThisTurn: state.headMovesThisTurn + leftHead,
  };
}

function maxUsableDiceCount(state: BackgammonState, budget = { steps: 180 }): number {
  if (state.borneOff[state.turnColor] >= CHECKERS_PER_PLAYER) {
    return state.remainingDice.length;
  }
  if (state.remainingDice.length === 0 || budget.steps <= 0) {
    return 0;
  }
  const uniqueDice = Array.from(new Set(state.remainingDice));
  let best = 0;
  for (const die of uniqueDice) {
    const candidates = getSingleDieMoves(state, state.turnColor, die);
    for (const move of candidates) {
      budget.steps -= 1;
      const nextState = applySingleCheckerMove(state, move);
      const total = 1 + maxUsableDiceCount(nextState, budget);
      if (total > best) {
        best = total;
      }
      if (best >= state.remainingDice.length || budget.steps <= 0) {
        return best;
      }
    }
  }
  return best;
}

export function getLegalBackgammonMoves(state: BackgammonState): BackgammonLegalMove[] {
  if (state.result !== null || state.phase !== 'move' || state.remainingDice.length === 0) {
    return [];
  }

  const uniqueDice = Array.from(new Set(state.remainingDice)).sort((a, b) => b - a);
  const allCandidates = uniqueDice.flatMap((die) =>
    getSingleDieMoves(state, state.turnColor, die),
  );
  if (allCandidates.length === 0 || state.remainingDice.length === 1) {
    return allCandidates;
  }

  const scored = allCandidates.map((move) => {
    const nextState = applySingleCheckerMove(state, move);
    return { move, totalUsed: 1 + maxUsableDiceCount(nextState) };
  });
  const maxUsed = Math.max(...scored.map((entry) => entry.totalUsed));
  const bestMoves = scored.filter((entry) => entry.totalUsed === maxUsed).map((e) => e.move);

  if (maxUsed === 1 && uniqueDice.length === 2) {
    const highDie = uniqueDice[0]!;
    const highOnly = bestMoves.filter((move) => move.die === highDie);
    if (highOnly.length > 0) {
      return highOnly;
    }
  }
  return bestMoves;
}
