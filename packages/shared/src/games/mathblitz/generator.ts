import type {
  MathBlitzDifficulty,
  MathBlitzProblem,
  MathBlitzTier,
} from './types';

export function nextSeed(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) || 1;
}

export function createGeneratorRng(initialSeed: number): {
  nextFloat: () => number;
  nextInt: (min: number, max: number) => number;
  getSeed: () => number;
} {
  let state = (initialSeed >>> 0) || 1;
  const nextFloat = (): number => {
    state = nextSeed(state);
    return state / 4294967296;
  };
  const nextInt = (min: number, max: number): number => {
    if (max <= min) return min;
    return min + Math.floor(nextFloat() * (max - min + 1));
  };
  return {
    nextFloat,
    nextInt,
    getSeed: () => state,
  };
}

export function resolveProblemTier(
  difficulty: MathBlitzDifficulty,
  problemIndex: number,
): MathBlitzTier {
  if (difficulty !== 'progressive') {
    return difficulty;
  }
  if (problemIndex < 6) return 'easy';
  if (problemIndex < 16) return 'medium';
  return 'hard';
}

function generateEasyCandidate(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  const isAdd = nextInt(0, 1) === 0;
  if (isAdd) {
    const a = nextInt(10, 99);
    const b = nextInt(10, 99);
    return { expression: `${a} + ${b}`, answer: a + b };
  }
  const rawA = nextInt(25, 180);
  const rawB = nextInt(10, 120);
  const a = Math.max(rawA, rawB);
  const b = Math.min(rawA, rawB);
  return { expression: `${a} − ${b}`, answer: a - b };
}

function generateMediumCandidate(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  const roll = nextInt(0, 3);
  if (roll === 0) {
    const a = nextInt(80, 240);
    const b = nextInt(40, 180);
    return { expression: `${a} + ${b}`, answer: a + b };
  }
  if (roll === 1) {
    const rawA = nextInt(120, 360);
    const rawB = nextInt(35, 220);
    const a = Math.max(rawA, rawB);
    const b = Math.min(rawA, rawB);
    return { expression: `${a} − ${b}`, answer: a - b };
  }
  if (roll === 2) {
    const a = nextInt(6, 15);
    const b = nextInt(6, 15);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  // Зворотна генерація ділення гарантує цілу відповідь без остачі
  const divisor = nextInt(3, 16);
  const answer = nextInt(5, 20);
  const dividend = divisor * answer;
  return { expression: `${dividend} ÷ ${divisor}`, answer };
}

function generateHardCandidate(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  const roll = nextInt(0, 6);
  if (roll === 0) {
    const a = nextInt(18, 49);
    const b = nextInt(11, 24);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  if (roll === 1) {
    // Точне ділення більших чисел
    const divisor = nextInt(8, 24);
    const answer = nextInt(12, 36);
    const dividend = divisor * answer;
    return { expression: `${dividend} ÷ ${divisor}`, answer };
  }
  if (roll === 2) {
    // (a + b) × c або (a − b) × c
    const a = nextInt(6, 22);
    const b = nextInt(3, 15);
    const c = nextInt(3, 9);
    if (nextInt(0, 1) === 0) {
      return { expression: `(${a} + ${b}) × ${c}`, answer: (a + b) * c };
    }
    return { expression: `(${a} − ${b}) × ${c}`, answer: (a - b) * c };
  }
  if (roll === 3) {
    // a × b ± c
    const a = nextInt(4, 14);
    const b = nextInt(3, 11);
    const c = nextInt(5, 35);
    if (nextInt(0, 1) === 0) {
      return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
    }
    return { expression: `${a} × ${b} − ${c}`, answer: a * b - c };
  }
  if (roll === 4) {
    // Квадрат числа ± b
    const base = nextInt(4, 15);
    const offset = nextInt(0, 1) === 0 ? 0 : nextInt(3, 25);
    if (offset === 0) {
      return { expression: `${base}²`, answer: base * base };
    }
    return { expression: `${base}² + ${offset}`, answer: base * base + offset };
  }
  // Точний квадратний корінь
  const root = nextInt(4, 16);
  const extra = nextInt(0, 1) === 0 ? 0 : nextInt(2, 18);
  if (extra === 0) {
    return { expression: `√${root * root}`, answer: root };
  }
  return { expression: `√${root * root} + ${extra}`, answer: root + extra };
}

export function generateProblemAt(params: {
  seed: number;
  index: number;
  difficulty: MathBlitzDifficulty;
  previousExpression?: string | null;
}): { problem: MathBlitzProblem; nextRngSeed: number } {
  const rng = createGeneratorRng(params.seed);
  const tier = resolveProblemTier(params.difficulty, params.index);

  let chosen = { expression: '2 + 2', answer: 4 };
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate =
      tier === 'easy'
        ? generateEasyCandidate(rng.nextInt)
        : tier === 'medium'
          ? generateMediumCandidate(rng.nextInt)
          : generateHardCandidate(rng.nextInt);
    chosen = candidate;
    if (candidate.expression !== params.previousExpression) {
      break;
    }
  }

  return {
    problem: {
      index: params.index,
      expression: chosen.expression,
      answer: chosen.answer,
      tier,
    },
    nextRngSeed: rng.getSeed(),
  };
}
