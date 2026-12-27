import {
  botNoise,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import { getHeadPointIndex, getOpponentColor, toLongStep } from './board';
import { applySingleCheckerMove, getLegalBackgammonMoves } from './moves';
import { applyBackgammonMove } from './rules';
import {
  CHECKERS_PER_PLAYER,
  POINT_COUNT,
  type BackgammonColor,
  type BackgammonLegalMove,
  type BackgammonMove,
  type BackgammonState,
} from './types';

// Імовірність (з 36 комбінацій 2d6), що суперник зможе потрапити на відстань d
const HIT_PROB_BY_DIST: readonly number[] = [
  0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3, 0, 0, 1, 1, 0, 1,
];

const MAX_TURN_STATES = 180;

interface TurnPlan {
  readonly firstMove: BackgammonLegalMove;
  readonly finalState: BackgammonState;
}

function boardSignature(state: BackgammonState): string {
  const parts: string[] = [
    `${state.bar.white}:${state.bar.black}`,
    `${state.borneOff.white}:${state.borneOff.black}`,
  ];
  for (let i = 0; i < POINT_COUNT; i += 1) {
    const pt = state.points[i]!;
    if (pt.count > 0 && pt.owner) {
      parts.push(`${i}${pt.owner[0]}${pt.count}`);
    }
  }
  return parts.join('|');
}

const MAX_PLAN_VISITS = 450;

function recordTurnPlanIfNew(
  state: BackgammonState,
  firstMove: BackgammonLegalMove | null,
  visited: Set<string>,
  acc: TurnPlan[],
): void {
  if (!firstMove) return;
  const sig = boardSignature(state);
  if (!visited.has(sig)) {
    visited.add(sig);
    acc.push({ firstMove, finalState: state });
  }
}

function collectTurnPlans(
  originColor: BackgammonColor,
  current: BackgammonState,
  firstMove: BackgammonLegalMove | null,
  visited: Set<string>,
  acc: TurnPlan[],
  budget: { visits: number } = { visits: 0 },
): void {
  budget.visits += 1;
  if (acc.length >= MAX_TURN_STATES || budget.visits > MAX_PLAN_VISITS) return;

  if (
    current.result !== null ||
    current.borneOff[originColor] >= CHECKERS_PER_PLAYER ||
    current.remainingDice.length === 0 ||
    current.turnColor !== originColor ||
    current.phase !== 'move'
  ) {
    recordTurnPlanIfNew(current, firstMove, visited, acc);
    return;
  }

  const legal = getLegalBackgammonMoves(current);
  if (legal.length === 0) {
    recordTurnPlanIfNew(current, firstMove, visited, acc);
    return;
  }

  // Дедуплікація кроків із однаковим (from, to, die) на одному рівні
  const seenSteps = new Set<string>();
  for (const move of legal) {
    if (acc.length >= MAX_TURN_STATES) break;
    const stepKey = `${move.from}->${move.to}:${move.die}`;
    if (seenSteps.has(stepKey)) continue;
    seenSteps.add(stepKey);

    const next = applySingleCheckerMove(current, move);
    collectTurnPlans(originColor, next, firstMove ?? move, visited, acc, budget);
  }
}

function computePipCount(state: BackgammonState, color: BackgammonColor): number {
  let pips = state.bar[color] * 25;
  for (let i = 0; i < POINT_COUNT; i += 1) {
    const pt = state.points[i]!;
    if (pt.owner !== color || pt.count === 0) continue;
    const dist =
      state.variant === 'long'
        ? POINT_COUNT - toLongStep(color, i)
        : color === 'white'
          ? i + 1
          : POINT_COUNT - i;
    pips += dist * pt.count;
  }
  return pips;
}

function computeShortBlotDanger(
  state: BackgammonState,
  pointIndex: number,
  color: BackgammonColor,
): number {
  const opp = getOpponentColor(color);
  let danger = 0;
  if (state.bar[opp] > 0) {
    // Суперник входить із бару в наш дім (білі 0..5 -> чорні входять у 0..5, чорні 18..23 -> білі входять у 18..23)
    const entryDist = opp === 'black' ? pointIndex + 1 : POINT_COUNT - pointIndex;
    if (entryDist >= 1 && entryDist <= 6) {
      danger += HIT_PROB_BY_DIST[entryDist] ?? 0;
    }
  }
  for (let i = 0; i < POINT_COUNT; i += 1) {
    const pt = state.points[i]!;
    if (pt.owner !== opp || pt.count === 0) continue;
    // Для білих (рух 23->0) чорні (0->23) б'ють з менших індексів i < pointIndex
    const dist = color === 'white' ? pointIndex - i : i - pointIndex;
    if (dist >= 1 && dist < HIT_PROB_BY_DIST.length) {
      danger += HIT_PROB_BY_DIST[dist] ?? 0;
    }
  }
  return Math.min(36, danger);
}

function isShortPureRace(state: BackgammonState): boolean {
  if (state.bar.white > 0 || state.bar.black > 0) {
    return false;
  }
  // Білі рухаються 23 -> 0, чорні 0 -> 23. Чиста гонка коли найдальша біла < найдальшої чорної
  let maxWhiteIdx = -1;
  let minBlackIdx = POINT_COUNT;
  for (let i = 0; i < POINT_COUNT; i += 1) {
    const pt = state.points[i]!;
    if (pt.owner === 'white' && pt.count > 0 && i > maxWhiteIdx) maxWhiteIdx = i;
    if (pt.owner === 'black' && pt.count > 0 && i < minBlackIdx) minBlackIdx = i;
  }
  return maxWhiteIdx < minBlackIdx;
}

function evaluateShortBackgammon(
  state: BackgammonState,
  color: BackgammonColor,
): number {
  const opp = getOpponentColor(color);
  const myPips = computePipCount(state, color);
  const oppPips = computePipCount(state, opp);

  // Окрема оптимальна оцінка для режиму чистої гонки (контакт уже неможливий)
  if (isShortPureRace(state)) {
    let raceScore = (oppPips - myPips) * 4.5 + state.borneOff[color] * 75;
    let emptyHomeSlots = 0;
    for (let step = 0; step < 6; step += 1) {
      const idx = color === 'white' ? step : POINT_COUNT - 1 - step;
      const pt = state.points[idx]!;
      if (pt.owner === color && pt.count > 0) {
        // Заохочуємо згладжений розподіл у домі, без величезних стопок на 1-2 пункті
        if (pt.count > 4) raceScore -= (pt.count - 4) * 5;
      } else {
        emptyHomeSlots += 1;
      }
    }
    raceScore -= emptyHomeSlots * 6;
    return raceScore;
  }

  let score = (oppPips - myPips) * 2.2;

  score += state.borneOff[color] * 55;
  score -= state.bar[color] * 95;
  score += state.bar[opp] * 80;

  let consecutiveMade = 0;
  let maxPrime = 0;
  let homeMade = 0;

  for (let step = 0; step < POINT_COUNT; step += 1) {
    const idx = color === 'white' ? step : POINT_COUNT - 1 - step;
    const pt = state.points[idx]!;
    if (pt.owner === color && pt.count >= 2) {
      consecutiveMade += 1;
      if (consecutiveMade > maxPrime) maxPrime = consecutiveMade;
      score += 18;
      if (step < 6) {
        homeMade += 1;
        score += 16; // Закриті пункти в домі
      } else if (step >= 18) {
        score += 14; // Якір у домі суперника
      }
      if (pt.count > 5) {
        score -= (pt.count - 5) * 8; // Штраф за «свічку»
      }
    } else {
      consecutiveMade = 0;
    }

    if (pt.owner === color && pt.count === 1) {
      const danger = computeShortBlotDanger(state, idx, color);
      const lossWeight = 1 + (POINT_COUNT - step) * 0.05;
      score -= danger * 2.1 * lossWeight;
    }
  }

  if (maxPrime >= 3) {
    score += maxPrime * maxPrime * 6;
  }
  if (state.bar[opp] > 0) {
    score += homeMade * 18;
  }
  return score;
}

function evaluateLongBackgammon(
  state: BackgammonState,
  color: BackgammonColor,
): number {
  const opp = getOpponentColor(color);
  const myPips = computePipCount(state, color);
  const oppPips = computePipCount(state, opp);
  let score = (oppPips - myPips) * 2.4;
  score += state.borneOff[color] * 60;

  let blockRun = 0;
  let bestBlock = 0;
  let homeCheckers = 0;
  const headIdx = getHeadPointIndex(color);

  for (let step = 0; step < POINT_COUNT; step += 1) {
    const idx = color === 'white' ? step : (step + 12) % POINT_COUNT;
    const pt = state.points[idx]!;
    if (pt.owner === color && pt.count > 0) {
      blockRun += 1;
      if (blockRun > bestBlock) bestBlock = blockRun;
      if (step >= 18) {
        homeCheckers += pt.count;
        score += pt.count * 12;
      } else {
        score += 14; // Кожен зайнятий пункт — перешкода для суперника
      }
      if (idx !== headIdx && step < 18 && pt.count > 4) {
        score -= (pt.count - 4) * 9;
      }
    } else {
      blockRun = 0;
    }
  }

  // Заохочуємо поступовий вивід із голови
  const headCount = state.points[headIdx]?.owner === color ? state.points[headIdx]!.count : 0;
  score -= headCount * 4;
  if (bestBlock >= 3) {
    score += Math.min(bestBlock, 6) * bestBlock * 5;
  }
  score += homeCheckers * 3;
  return score;
}

export function evaluateBackgammonState(
  state: BackgammonState,
  color: BackgammonColor,
): number {
  const myId = state.players[color].id;
  if (state.result !== null) {
    return state.result.winnerId === myId ? 100_000 : -100_000;
  }
  if (state.borneOff[color] >= CHECKERS_PER_PLAYER) {
    return 100_000;
  }
  return state.variant === 'long'
    ? evaluateLongBackgammon(state, color)
    : evaluateShortBackgammon(state, color);
}

function evaluateBasicBackgammon(
  state: BackgammonState,
  color: BackgammonColor,
): number {
  if (state.borneOff[color] >= CHECKERS_PER_PLAYER) {
    return 100_000;
  }
  const opp = getOpponentColor(color);
  const myPips = computePipCount(state, color);
  const oppPips = computePipCount(state, opp);
  let score = (oppPips - myPips) * 2 + state.borneOff[color] * 45 - state.bar[color] * 70 + state.bar[opp] * 50;
  for (let i = 0; i < POINT_COUNT; i += 1) {
    const pt = state.points[i]!;
    if (pt.owner !== color) continue;
    if (pt.count >= 2) score += 10;
    else if (state.variant === 'short' && pt.count === 1) score -= 18;
  }
  return score;
}

function chooseBestFirstMove(
  state: BackgammonState,
  difficulty: BotDifficulty,
  rng: RngFn,
): BackgammonLegalMove | null {
  const legal = getLegalBackgammonMoves(state);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0]!;

  // На легкому рівні оцінюємо лише поточний 1 крок без перебору комбінації кубиків
  if (difficulty === 'easy') {
    let best = legal[0]!;
    let bestScore = -Infinity;
    for (const step of legal) {
      const next = applySingleCheckerMove(state, step);
      const sc = evaluateBasicBackgammon(next, state.turnColor) + botNoise(95, rng);
      if (sc > bestScore) {
        bestScore = sc;
        best = step;
      }
    }
    return best;
  }

  const plans: TurnPlan[] = [];
  collectTurnPlans(state.turnColor, state, null, new Set(), plans);
  if (plans.length === 0) {
    return legal[0]!;
  }

  const noiseAmp = difficulty === 'medium' ? 42 : 0;
  let best = plans[0]!.firstMove;
  let bestScore = -Infinity;

  for (const plan of plans) {
    const raw =
      difficulty === 'medium'
        ? evaluateBasicBackgammon(plan.finalState, state.turnColor)
        : evaluateBackgammonState(plan.finalState, state.turnColor);
    const score = raw + botNoise(noiseAmp, rng);
    if (score > bestScore) {
      bestScore = score;
      best = plan.firstMove;
    }
  }
  return best;
}

export function chooseBackgammonBotTurn(
  context: BotDecisionContext<BackgammonState>,
): BotTurnAction<BackgammonMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result !== null || state.players[state.turnColor].id !== botId) {
    return null;
  }
  if (state.phase === 'roll') {
    return {
      move: { type: 'roll' },
      delayMs: 620,
    };
  }
  const chosen = chooseBestFirstMove(state, difficulty, rng);
  if (!chosen) return null;
  return {
    move: {
      type: 'move',
      from: chosen.from,
      to: chosen.to,
      die: chosen.die,
    },
    delayMs: 480,
  };
}

export function evaluateBackgammonDrawOffer(
  state: BackgammonState,
  botId: string,
  difficulty: BotDifficulty,
): boolean {
  const color: BackgammonColor | null =
    state.players.white.id === botId
      ? 'white'
      : state.players.black.id === botId
        ? 'black'
        : null;
  if (!color) return false;
  const score = evaluateBackgammonState(state, color);
  if (difficulty === 'easy') return score <= 120;
  if (difficulty === 'medium') return score <= 30;
  return score <= -40;
}

export function applyBackgammonTimeoutOrSkip(
  state: BackgammonState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<BackgammonState> {
  if (state.result !== null) {
    return { nextState: state, noticeUk: 'Партію вже завершено' };
  }
  const activePlayer = state.players[state.turnColor];
  if (activePlayer.id !== targetPlayerId) {
    return { nextState: state, noticeUk: 'Зараз хід іншого гравця' };
  }

  let current = state;
  if (current.phase === 'roll') {
    current = applyBackgammonMove(current, targetPlayerId, { type: 'roll' });
  }

  while (
    current.result === null &&
    current.turnColor === activePlayer.color &&
    current.phase === 'move'
  ) {
    const chosen = chooseBestFirstMove(current, 'medium', () => 0.5);
    if (!chosen) {
      break;
    }
    current = applyBackgammonMove(current, targetPlayerId, {
      type: 'move',
      from: chosen.from,
      to: chosen.to,
      die: chosen.die,
    });
  }

  return {
    nextState: current,
    noticeUk: `Автохід за часом: ${activePlayer.nickname}`,
  };
}
