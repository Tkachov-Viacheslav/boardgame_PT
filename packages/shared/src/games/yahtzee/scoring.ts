import type { RngFn } from '../../types';
import {
  YAHTZEE_CATEGORIES,
  YAHTZEE_EXTRA_BONUS_SCORE,
  YAHTZEE_FIVE_OF_A_KIND_SCORE,
  YAHTZEE_FULL_HOUSE_SCORE,
  YAHTZEE_LARGE_STRAIGHT_SCORE,
  YAHTZEE_LOWER_CATEGORIES,
  YAHTZEE_SMALL_STRAIGHT_SCORE,
  YAHTZEE_UPPER_BONUS_SCORE,
  YAHTZEE_UPPER_BONUS_THRESHOLD,
  YAHTZEE_UPPER_CATEGORIES,
  type YahtzeeCategory,
  type YahtzeeConfig,
  type YahtzeeDiceTuple,
  type YahtzeeHeldTuple,
  type YahtzeePlayerState,
  type YahtzeeScoreSheet,
  type YahtzeeUpperCategory,
} from './types';

const UPPER_BY_FACE: Readonly<Record<number, YahtzeeUpperCategory>> = {
  1: 'ones',
  2: 'twos',
  3: 'threes',
  4: 'fours',
  5: 'fives',
  6: 'sixes',
};

const FACE_BY_UPPER: Readonly<Record<YahtzeeUpperCategory, number>> = {
  ones: 1,
  twos: 2,
  threes: 3,
  fours: 4,
  fives: 5,
  sixes: 6,
};

export function createEmptyScoreSheet(): YahtzeeScoreSheet {
  return {
    ones: null,
    twos: null,
    threes: null,
    fours: null,
    fives: null,
    sixes: null,
    threeOfAKind: null,
    fourOfAKind: null,
    fullHouse: null,
    smallStraight: null,
    largeStraight: null,
    yahtzee: null,
    chance: null,
  };
}

export function resolveInitialYahtzeeSeed(rng: RngFn): number {
  const raw = rng();
  const normalized = Number.isFinite(raw) ? Math.abs(raw) : 0.271828;
  return (Math.floor(normalized * 0x7fffffff) >>> 0) || 0x9e3779b9;
}

export function nextYahtzeeDie(seed: number): { die: number; nextSeed: number } {
  let z = (seed + 0x6d2b79f5) >>> 0;
  const nextSeed = z || 1;
  z = Math.imul(z ^ (z >>> 15), z | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  const unit = ((z ^ (z >>> 14)) >>> 0) / 0x100000000;
  return {
    die: Math.floor(unit * 6) + 1,
    nextSeed,
  };
}

export function rollUnheldDice(
  currentDice: YahtzeeDiceTuple,
  held: YahtzeeHeldTuple,
  seed: number,
): {
  dice: YahtzeeDiceTuple;
  rolledMask: YahtzeeHeldTuple;
  nextSeed: number;
} {
  let nextSeed = seed;
  const nextDice: [number, number, number, number, number] = [...currentDice];
  const rolledMask: [boolean, boolean, boolean, boolean, boolean] = [
    false,
    false,
    false,
    false,
    false,
  ];
  for (let i = 0; i < 5; i += 1) {
    if (!held[i]) {
      const rolled = nextYahtzeeDie(nextSeed);
      nextDice[i] = rolled.die;
      nextSeed = rolled.nextSeed;
      rolledMask[i] = true;
    }
  }
  return { dice: nextDice, rolledMask, nextSeed };
}

export function countDiceFaces(
  dice: readonly number[],
): readonly [number, number, number, number, number, number, number] {
  const counts: [number, number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) {
    if (d >= 1 && d <= 6) {
      counts[d] += 1;
    }
  }
  return counts;
}

export function sumDice(dice: readonly number[]): number {
  let total = 0;
  for (const d of dice) total += d;
  return total;
}

export function isSmallStraightCounts(counts: readonly number[]): boolean {
  const has1234 = counts[1]! > 0 && counts[2]! > 0 && counts[3]! > 0 && counts[4]! > 0;
  const has2345 = counts[2]! > 0 && counts[3]! > 0 && counts[4]! > 0 && counts[5]! > 0;
  const has3456 = counts[3]! > 0 && counts[4]! > 0 && counts[5]! > 0 && counts[6]! > 0;
  return has1234 || has2345 || has3456;
}

export function isLargeStraightCounts(counts: readonly number[]): boolean {
  const low = counts[1] === 1 && counts[2] === 1 && counts[3] === 1 && counts[4] === 1 && counts[5] === 1;
  const high = counts[2] === 1 && counts[3] === 1 && counts[4] === 1 && counts[5] === 1 && counts[6] === 1;
  return low || high;
}

export function isFullHouseCounts(counts: readonly number[]): boolean {
  let hasThree = false;
  let hasTwo = false;
  for (let face = 1; face <= 6; face += 1) {
    if (counts[face] === 3) hasThree = true;
    if (counts[face] === 2) hasTwo = true;
  }
  return hasThree && hasTwo;
}

export function findFiveOfAKindFace(counts: readonly number[]): number | null {
  for (let face = 1; face <= 6; face += 1) {
    if (counts[face] === 5) return face;
  }
  return null;
}

export function doesRollEarnYahtzeeBonus(
  dice: readonly number[],
  scores: YahtzeeScoreSheet,
  config: YahtzeeConfig,
): boolean {
  if (!config.yahtzeeBonus || scores.yahtzee !== YAHTZEE_FIVE_OF_A_KIND_SCORE) {
    return false;
  }
  return findFiveOfAKindFace(countDiceFaces(dice)) !== null;
}

export function isYahtzeeJokerApplicable(
  counts: readonly number[],
  scores: YahtzeeScoreSheet,
  config: YahtzeeConfig,
): boolean {
  if (!config.yahtzeeBonus || scores.yahtzee === null) {
    return false;
  }
  const face = findFiveOfAKindFace(counts);
  if (face === null) {
    return false;
  }
  const matchingUpper = UPPER_BY_FACE[face];
  return matchingUpper !== undefined && scores[matchingUpper] !== null;
}

export function calculateYahtzeeCategoryScore(
  category: YahtzeeCategory,
  dice: readonly number[],
  scores: YahtzeeScoreSheet,
  config: YahtzeeConfig,
): number {
  const counts = countDiceFaces(dice);
  const total = sumDice(dice);
  const maxCount = Math.max(counts[1]!, counts[2]!, counts[3]!, counts[4]!, counts[5]!, counts[6]!);
  const isJoker = isYahtzeeJokerApplicable(counts, scores, config);

  switch (category) {
    case 'ones':
    case 'twos':
    case 'threes':
    case 'fours':
    case 'fives':
    case 'sixes': {
      const face = FACE_BY_UPPER[category];
      return counts[face]! * face;
    }
    case 'threeOfAKind':
      return maxCount >= 3 ? total : 0;
    case 'fourOfAKind':
      return maxCount >= 4 ? total : 0;
    case 'fullHouse':
      return isFullHouseCounts(counts) || isJoker ? YAHTZEE_FULL_HOUSE_SCORE : 0;
    case 'smallStraight':
      return isSmallStraightCounts(counts) || isJoker ? YAHTZEE_SMALL_STRAIGHT_SCORE : 0;
    case 'largeStraight':
      return isLargeStraightCounts(counts) || isJoker ? YAHTZEE_LARGE_STRAIGHT_SCORE : 0;
    case 'yahtzee':
      return maxCount === 5 ? YAHTZEE_FIVE_OF_A_KIND_SCORE : 0;
    case 'chance':
      return total;
  }
}

export function getAvailableYahtzeeCategories(
  scores: YahtzeeScoreSheet,
  config: YahtzeeConfig,
): YahtzeeCategory[] {
  const open = YAHTZEE_CATEGORIES.filter((cat) => scores[cat] === null);
  if (config.variant === 'ordered') {
    return open.length > 0 ? [open[0]!] : [];
  }
  return open;
}

export function recalculateYahtzeePlayerTotals(
  player: YahtzeePlayerState,
  nextScores: YahtzeeScoreSheet,
  nextBonusCount: number,
): YahtzeePlayerState {
  let upperSubtotal = 0;
  let lowerSubtotal = 0;
  let filledCount = 0;

  for (const cat of YAHTZEE_UPPER_CATEGORIES) {
    const val = nextScores[cat];
    if (val !== null) {
      upperSubtotal += val;
      filledCount += 1;
    }
  }
  for (const cat of YAHTZEE_LOWER_CATEGORIES) {
    const val = nextScores[cat];
    if (val !== null) {
      lowerSubtotal += val;
      filledCount += 1;
    }
  }

  const upperBonus = upperSubtotal >= YAHTZEE_UPPER_BONUS_THRESHOLD ? YAHTZEE_UPPER_BONUS_SCORE : 0;
  const yahtzeeBonusPoints = nextBonusCount * YAHTZEE_EXTRA_BONUS_SCORE;
  const totalScore = upperSubtotal + upperBonus + lowerSubtotal + yahtzeeBonusPoints;

  return {
    ...player,
    scores: nextScores,
    yahtzeeBonusCount: nextBonusCount,
    upperSubtotal,
    upperBonus,
    lowerSubtotal,
    yahtzeeBonusPoints,
    totalScore,
    filledCount,
  };
}

export function detectYahtzeeComboBadgeUk(dice: readonly number[]): string | null {
  const counts = countDiceFaces(dice);
  const maxCount = Math.max(counts[1]!, counts[2]!, counts[3]!, counts[4]!, counts[5]!, counts[6]!);
  if (maxCount === 5) return 'Яцзи!';
  if (isLargeStraightCounts(counts)) return 'Великий стріт';
  if (isFullHouseCounts(counts)) return 'Фул-хаус';
  if (isSmallStraightCounts(counts)) return 'Малий стріт';
  if (maxCount === 4) return 'Каре';
  if (maxCount === 3) return 'Сет';
  return null;
}
