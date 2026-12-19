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
  const roll = nextInt(0, 2);
  if (roll === 0) {
    const a = nextInt(18, 135);
    const b = nextInt(15, 115);
    return { expression: `${a} + ${b}`, answer: a + b };
  }
  if (roll === 1) {
    const rawA = nextInt(45, 220);
    const rawB = nextInt(18, 155);
    const a = Math.max(rawA, rawB);
    const b = Math.min(rawA, rawB);
    return { expression: `${a} − ${b}`, answer: a - b };
  }
  // Тричленний вираз без від'ємного результату
  const a = nextInt(15, 75);
  const b = nextInt(12, 65);
  const c = nextInt(8, Math.min(60, a + b - 5));
  return { expression: `${a} + ${b} − ${c}`, answer: a + b - c };
}

function generateMediumCandidate(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  const roll = nextInt(0, 4);
  if (roll === 0) {
    const a = nextInt(115, 380);
    const b = nextInt(65, 290);
    return { expression: `${a} + ${b}`, answer: a + b };
  }
  if (roll === 1) {
    const rawA = nextInt(160, 520);
    const rawB = nextInt(48, 340);
    const a = Math.max(rawA, rawB);
    const b = Math.min(rawA, rawB);
    return { expression: `${a} − ${b}`, answer: a - b };
  }
  if (roll === 2) {
    const a = nextInt(7, 19);
    const b = nextInt(6, 18);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  if (roll === 3) {
    // Зворотна генерація ділення гарантує цілу відповідь без остачі
    const divisor = nextInt(4, 18);
    const answer = nextInt(6, 26);
    const dividend = divisor * answer;
    return { expression: `${dividend} ÷ ${divisor}`, answer };
  }
  // Комбінований вираз a × b ± c
  const a = nextInt(5, 14);
  const b = nextInt(4, 12);
  const c = nextInt(12, 65);
  if (nextInt(0, 1) === 0) {
    return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
  }
  return { expression: `${a} × ${b} − ${c}`, answer: a * b - c };
}

function generateHardRootOrPower(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  if (nextInt(0, 1) === 0) {
    const base = nextInt(9, 24);
    const offset = nextInt(12, 75);
    if (nextInt(0, 1) === 0) {
      return { expression: `${base}² + ${offset}`, answer: base * base + offset };
    }
    return { expression: `${base}² − ${offset}`, answer: base * base - offset };
  }
  const root = nextInt(8, 25);
  if (nextInt(0, 1) === 0) {
    const factor = nextInt(3, 12);
    return { expression: `√${root * root} × ${factor}`, answer: root * factor };
  }
  const extra = nextInt(15, 85);
  return nextInt(0, 1) === 0
    ? { expression: `√${root * root} + ${extra}`, answer: root + extra }
    : { expression: `√${root * root} − ${extra}`, answer: root - extra };
}

function generateHardCandidate(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  const roll = nextInt(0, 5);
  if (roll === 0) {
    const a = nextInt(22, 64);
    const b = nextInt(12, 29);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  if (roll === 1) {
    const divisor = nextInt(9, 28);
    const answer = nextInt(14, 45);
    const dividend = divisor * answer;
    return { expression: `${dividend} ÷ ${divisor}`, answer };
  }
  if (roll === 2) {
    const a = nextInt(14, 45);
    const b = nextInt(7, 29);
    const c = nextInt(4, 13);
    if (nextInt(0, 1) === 0) {
      return { expression: `(${a} + ${b}) × ${c}`, answer: (a + b) * c };
    }
    return { expression: `(${a} − ${b}) × ${c}`, answer: (a - b) * c };
  }
  if (roll === 3) {
    const a = nextInt(7, 19);
    const b = nextInt(5, 16);
    const c = nextInt(18, 95);
    if (nextInt(0, 1) === 0) {
      return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
    }
    return { expression: `${a} × ${b} − ${c}`, answer: a * b - c };
  }
  if (roll === 4) {
    return generateHardRootOrPower(nextInt);
  }
  // Двоетапний вираз із точним діленням і множенням
  const divisor = nextInt(4, 16);
  const quotient = nextInt(6, 22);
  const a = nextInt(4, 13);
  const b = nextInt(3, 12);
  const dividend = divisor * quotient;
  if (nextInt(0, 1) === 0) {
    return { expression: `${dividend} ÷ ${divisor} + ${a} × ${b}`, answer: quotient + a * b };
  }
  return { expression: `${dividend} ÷ ${divisor} − ${a} × ${b}`, answer: quotient - a * b };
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
