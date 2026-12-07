import {
  CHECKERS_PER_PLAYER,
  POINT_COUNT,
  type BackgammonColor,
  type BackgammonPoint,
  type BackgammonVariant,
} from './types';

function createEmptyPoints(): BackgammonPoint[] {
  return Array.from({ length: POINT_COUNT }, () => ({ owner: null, count: 0 }));
}

export function createInitialPoints(variant: BackgammonVariant): BackgammonPoint[] {
  const points = createEmptyPoints();
  if (variant === 'long') {
    points[0] = { owner: 'white', count: CHECKERS_PER_PLAYER };
    points[12] = { owner: 'black', count: CHECKERS_PER_PLAYER };
    return points;
  }

  // Короткі нарди: білі 23 -> 0 (дім 0..5), чорні 0 -> 23 (дім 18..23)
  points[23] = { owner: 'white', count: 2 };
  points[12] = { owner: 'white', count: 5 };
  points[7] = { owner: 'white', count: 3 };
  points[5] = { owner: 'white', count: 5 };

  points[0] = { owner: 'black', count: 2 };
  points[11] = { owner: 'black', count: 5 };
  points[16] = { owner: 'black', count: 3 };
  points[18] = { owner: 'black', count: 5 };
  return points;
}

export function clonePoints(points: readonly BackgammonPoint[]): BackgammonPoint[] {
  return points.map((point) => ({ ...point }));
}

export function getOpponentColor(color: BackgammonColor): BackgammonColor {
  return color === 'white' ? 'black' : 'white';
}

export function getHeadPointIndex(color: BackgammonColor): number {
  return color === 'white' ? 0 : 12;
}

export function toLongStep(color: BackgammonColor, point: number): number {
  return color === 'white' ? point : (point + 12) % POINT_COUNT;
}

export function fromLongStep(color: BackgammonColor, step: number): number {
  return color === 'white' ? step : (step + 12) % POINT_COUNT;
}

export function nextSeededDie(seed: number): { die: number; nextSeed: number } {
  const nextSeed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  const die = Math.floor((nextSeed / 0x100000000) * 6) + 1;
  return { die, nextSeed };
}

export function nextDiceRoll(seed: number): {
  dice: [number, number];
  nextSeed: number;
} {
  const first = nextSeededDie(seed);
  const second = nextSeededDie(first.nextSeed);
  return {
    dice: [first.die, second.die],
    nextSeed: second.nextSeed,
  };
}

export function isAllInHome(
  points: readonly BackgammonPoint[],
  barCount: number,
  color: BackgammonColor,
  variant: BackgammonVariant,
): boolean {
  if (barCount > 0) {
    return false;
  }
  for (let i = 0; i < POINT_COUNT; i += 1) {
    const pt = points[i]!;
    if (pt.owner !== color || pt.count === 0) {
      continue;
    }
    if (variant === 'long') {
      if (toLongStep(color, i) < 18) {
        return false;
      }
    } else if (color === 'white' && i > 5) {
      return false;
    } else if (color === 'black' && i < 18) {
      return false;
    }
  }
  return true;
}
