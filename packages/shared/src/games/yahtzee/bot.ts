import {
  botNoise,
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import type { TimeoutOrSkipOutcome } from '../../types';
import { applyYahtzeeMove } from './rules';
import {
  calculateYahtzeeCategoryScore,
  countDiceFaces,
  doesRollEarnYahtzeeBonus,
  getAvailableYahtzeeCategories,
} from './scoring';
import {
  YAHTZEE_CATEGORY_LABELS_UK,
  YAHTZEE_EXTRA_BONUS_SCORE,
  YAHTZEE_MAX_ROLLS,
  YAHTZEE_TOTAL_ROUNDS,
  YAHTZEE_UPPER_BONUS_SCORE,
  YAHTZEE_UPPER_BONUS_THRESHOLD,
  YAHTZEE_UPPER_CATEGORIES,
  type YahtzeeCategory,
  type YahtzeeConfig,
  type YahtzeeHeldTuple,
  type YahtzeeMove,
  type YahtzeePlayerState,
  type YahtzeeState,
  type YahtzeeUpperCategory,
} from './types';

interface WeightedDiceOutcome {
  readonly values: readonly number[];
  readonly prob: number;
}

const FACTORIAL = [1, 1, 2, 6, 24, 120] as const;

const CATEGORY_RESERVE_VALUE: Readonly<Record<YahtzeeCategory, number>> = {
  ones: 1.8,
  twos: 4.2,
  threes: 7.2,
  fours: 10.5,
  fives: 14.2,
  sixes: 17.6,
  threeOfAKind: 15.5,
  fourOfAKind: 10.5,
  fullHouse: 16.5,
  smallStraight: 21.0,
  largeStraight: 18.0,
  yahtzee: 14.5,
  chance: 22.0,
};

const UPPER_PAR_SCORE: Readonly<Record<YahtzeeUpperCategory, number>> = {
  ones: 3,
  twos: 6,
  threes: 9,
  fours: 12,
  fives: 15,
  sixes: 18,
};

function buildWeightedOutcomes(diceCount: number): WeightedDiceOutcome[] {
  if (diceCount === 0) {
    return [{ values: [], prob: 1 }];
  }
  const totalPermutations = Math.pow(6, diceCount);
  const results: WeightedDiceOutcome[] = [];
  const current: number[] = [];

  const dfs = (startFace: number): void => {
    if (current.length === diceCount) {
      const counts = [0, 0, 0, 0, 0, 0, 0];
      for (const v of current) counts[v]! += 1;
      let denom = 1;
      for (let f = 1; f <= 6; f += 1) denom *= FACTORIAL[counts[f]!]!;
      const ways = FACTORIAL[diceCount]! / denom;
      results.push({ values: [...current], prob: ways / totalPermutations });
      return;
    }
    for (let face = startFace; face <= 6; face += 1) {
      current.push(face);
      dfs(face);
      current.pop();
    }
  };

  dfs(1);
  return results;
}

const OUTCOMES_BY_REROLL_COUNT: readonly (readonly WeightedDiceOutcome[])[] = [
  buildWeightedOutcomes(0),
  buildWeightedOutcomes(1),
  buildWeightedOutcomes(2),
  buildWeightedOutcomes(3),
  buildWeightedOutcomes(4),
  buildWeightedOutcomes(5),
];

function computeMaxRemainingUpper(player: YahtzeePlayerState, exclude?: YahtzeeCategory): number {
  let maxAdd = 0;
  for (const cat of YAHTZEE_UPPER_CATEGORIES) {
    if (cat !== exclude && player.scores[cat] === null) {
      maxAdd += (UPPER_PAR_SCORE[cat] / 3) * 5;
    }
  }
  return maxAdd;
}

function evaluateCategoryUtility(
  category: YahtzeeCategory,
  dice: readonly number[],
  player: YahtzeePlayerState,
  config: YahtzeeConfig,
  strategic: boolean,
): number {
  const basePoints = calculateYahtzeeCategoryScore(category, dice, player.scores, config);
  const extraYahtzee = doesRollEarnYahtzeeBonus(dice, player.scores, config)
    ? YAHTZEE_EXTRA_BONUS_SCORE
    : 0;

  if (!strategic) {
    return basePoints + extraYahtzee;
  }

  let bonusAdjustment = 0;
  if (category in UPPER_PAR_SCORE) {
    const upperCat = category as YahtzeeUpperCategory;
    const before = player.upperSubtotal;
    const after = before + basePoints;
    if (before < YAHTZEE_UPPER_BONUS_THRESHOLD) {
      if (after >= YAHTZEE_UPPER_BONUS_THRESHOLD) {
        bonusAdjustment += YAHTZEE_UPPER_BONUS_SCORE;
      } else if (after + computeMaxRemainingUpper(player, category) >= YAHTZEE_UPPER_BONUS_THRESHOLD) {
        const diffFromPar = basePoints - UPPER_PAR_SCORE[upperCat];
        bonusAdjustment += diffFromPar * 0.65;
      }
    }
  }

  const remainingTurns = Math.max(0, YAHTZEE_TOTAL_ROUNDS - player.filledCount - 1);
  const reserveFactor = config.variant === 'ordered' ? 0 : remainingTurns / 12;
  const opportunityCost = CATEGORY_RESERVE_VALUE[category] * reserveFactor;

  return basePoints + extraYahtzee + bonusAdjustment - opportunityCost;
}

export function pickBestYahtzeeCategory(
  dice: readonly number[],
  player: YahtzeePlayerState,
  config: YahtzeeConfig,
  strategic = true,
  noiseAmplitude = 0,
  rng: () => number = Math.random,
): { category: YahtzeeCategory; utility: number } {
  const available = getAvailableYahtzeeCategories(player.scores, config);
  let bestCat = available[0]!;
  let bestUtility = -Infinity;

  for (const cat of available) {
    const util =
      evaluateCategoryUtility(cat, dice, player, config, strategic) +
      botNoise(noiseAmplitude, rng);
    if (util > bestUtility) {
      bestUtility = util;
      bestCat = cat;
    }
  }

  return { category: bestCat, utility: bestUtility };
}

function maskToHeldTuple(mask: number): YahtzeeHeldTuple {
  return [
    Boolean(mask & 1),
    Boolean(mask & 2),
    Boolean(mask & 4),
    Boolean(mask & 8),
    Boolean(mask & 16),
  ];
}

function computeMaskExpectedUtility(
  mask: number,
  dice: readonly number[],
  player: YahtzeePlayerState,
  config: YahtzeeConfig,
): number {
  const kept: number[] = [];
  for (let i = 0; i < 5; i += 1) {
    if (mask & (1 << i)) kept.push(dice[i]!);
  }
  const rerollCount = 5 - kept.length;
  const outcomes = OUTCOMES_BY_REROLL_COUNT[rerollCount]!;
  const available = getAvailableYahtzeeCategories(player.scores, config);

  let expected = 0;
  const combined = new Array<number>(5);
  for (let j = 0; j < kept.length; j += 1) {
    combined[j] = kept[j]!;
  }

  for (const outcome of outcomes) {
    for (let k = 0; k < rerollCount; k += 1) {
      combined[kept.length + k] = outcome.values[k]!;
    }
    let best = -Infinity;
    for (const cat of available) {
      const val = evaluateCategoryUtility(cat, combined, player, config, true);
      if (val > best) best = val;
    }
    expected += outcome.prob * best;
  }

  return expected;
}

function chooseEasyBotMove(
  state: YahtzeeState,
  player: YahtzeePlayerState,
  rng: () => number,
): YahtzeeMove {
  const rollsLeft = YAHTZEE_MAX_ROLLS - state.rollsUsed;
  if (rollsLeft > 0 && safeRngUnit(rng) < 0.65) {
    const counts = countDiceFaces(state.dice);
    let bestFace = 6;
    let bestCount = 0;
    for (let face = 1; face <= 6; face += 1) {
      if (counts[face]! >= bestCount) {
        bestCount = counts[face]!;
        bestFace = face;
      }
    }
    const held: YahtzeeHeldTuple = [
      state.dice[0] === bestFace,
      state.dice[1] === bestFace,
      state.dice[2] === bestFace,
      state.dice[3] === bestFace,
      state.dice[4] === bestFace,
    ];
    if (!held.every(Boolean)) {
      return { type: 'roll', held };
    }
  }
  const picked = pickBestYahtzeeCategory(state.dice, player, state.config, false, 8.5, rng);
  return { type: 'score', category: picked.category };
}

function chooseSmartBotMove(
  state: YahtzeeState,
  player: YahtzeePlayerState,
  difficulty: BotDifficulty,
  rng: () => number,
): YahtzeeMove {
  const noiseAmp = difficulty === 'medium' ? 2.4 : 0;
  const currentBest = pickBestYahtzeeCategory(
    state.dice,
    player,
    state.config,
    true,
    noiseAmp,
    rng,
  );

  if (state.rollsUsed >= YAHTZEE_MAX_ROLLS) {
    return { type: 'score', category: currentBest.category };
  }

  let bestMask = 31;
  let bestEv = currentBest.utility + 0.05;

  for (let mask = 0; mask < 31; mask += 1) {
    const ev =
      computeMaskExpectedUtility(mask, state.dice, player, state.config) +
      botNoise(noiseAmp * 0.6, rng);
    if (ev > bestEv) {
      bestEv = ev;
      bestMask = mask;
    }
  }

  if (bestMask === 31) {
    return { type: 'score', category: currentBest.category };
  }

  return { type: 'roll', held: maskToHeldTuple(bestMask) };
}

export function chooseYahtzeeBotTurn(
  ctx: BotDecisionContext<YahtzeeState>,
): BotTurnAction<YahtzeeMove> | null {
  const { state, botId, difficulty, rng } = ctx;
  if (state.result !== null || state.activePlayerId !== botId) {
    return null;
  }
  const player = state.players.find((p) => p.id === botId && !p.isRemoved);
  if (!player) {
    return null;
  }

  if (state.rollsUsed === 0) {
    return { move: { type: 'roll' } };
  }

  const move =
    difficulty === 'easy'
      ? chooseEasyBotMove(state, player, rng)
      : chooseSmartBotMove(state, player, difficulty, rng);

  return { move };
}

export function evaluateYahtzeeDrawOffer(
  state: YahtzeeState,
  botId: string,
  difficulty: BotDifficulty,
): boolean {
  const active = state.players.filter((p) => !p.isRemoved);
  const bot = active.find((p) => p.id === botId);
  if (!bot || active.length < 2) return false;
  const maxOther = Math.max(...active.filter((p) => p.id !== botId).map((p) => p.totalScore));
  const deficit = maxOther - bot.totalScore;
  if (difficulty === 'hard') {
    return deficit >= 35;
  }
  if (difficulty === 'medium') {
    return deficit >= 15;
  }
  return deficit >= 0;
}

export function applyYahtzeeTimeoutOrSkip(
  state: YahtzeeState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<YahtzeeState> {
  if (state.result !== null || state.activePlayerId !== targetPlayerId) {
    return { nextState: state, noticeUk: 'Хід уже завершено' };
  }

  let workingState = state;
  if (workingState.rollsUsed === 0) {
    workingState = applyYahtzeeMove(workingState, targetPlayerId, { type: 'roll' });
  }

  const player = workingState.players.find((p) => p.id === targetPlayerId && !p.isRemoved);
  if (!player) {
    return { nextState: workingState, noticeUk: 'Хід пропущено' };
  }

  const { category } = pickBestYahtzeeCategory(
    workingState.dice,
    player,
    workingState.config,
    true,
  );
  const nextState = applyYahtzeeMove(workingState, targetPlayerId, {
    type: 'score',
    category,
  });
  const label = YAHTZEE_CATEGORY_LABELS_UK[category];

  return {
    nextState,
    noticeUk: `Час вичерпано: ${player.nickname} автоматично записує «${label}»`,
  };
}
