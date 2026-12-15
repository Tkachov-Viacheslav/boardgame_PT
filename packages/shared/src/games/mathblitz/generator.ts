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
  if (problemIndex < 4) return 'easy';
  if (problemIndex < 10) return 'medium';
  return 'hard';
}

function generateEasyCandidate(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  const isAdd = nextInt(0, 3) === 0;
  if (isAdd) {
    const a = nextInt(2, 29);
    const b = nextInt(2, 29);
    return { expression: `${a} + ${b}`, answer: a + b };
  }
  const subRoll = nextInt(1, 3);
  if (subRoll === 1) {
    const rawA = nextInt(5, 45);
    const rawB = nextInt(2, 35);
    const a = Math.max(rawA, rawB);
    const b = Math.min(rawA, rawB);
    return { expression: `${a} − ${b}`, answer: a - b };
  }
  if (subRoll === 2) {
    const a = nextInt(2, 9);
    const b = nextInt(2, 9);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  // Точне ділення на малі числа
  const divisor = nextInt(2, 6);
  const answer = nextInt(2, 10);
  const dividend = divisor * answer;
  return { expression: `${dividend} ÷ ${divisor}`, answer };
}

function generateMediumCandidate(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  const roll = nextInt(0, 7);
  if (roll === 0) {
    const a = nextInt(24, 149);
    const b = nextInt(16, 139);
    return { expression: `${a} + ${b}`, answer: a + b };
  }
  if (roll === 1) {
    const rawA = nextInt(40, 240);
    const rawB = nextInt(15, 130);
    const a = Math.max(rawA, rawB);
    const b = Math.min(rawA, rawB);
    return { expression: `${a} − ${b}`, answer: a - b };
  }
  if (roll === 2) {
    const a = nextInt(3, 14);
    const b = nextInt(4, 14);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  if (roll === 3) {
    // Зворотна генерація ділення гарантує цілу відповідь без остачі
    const divisor = nextInt(3, 14);
    const answer = nextInt(3, 16);
    const dividend = divisor * answer;
    return { expression: `${dividend} ÷ ${divisor}`, answer };
  }
  if (roll === 4) {
    // Ланцюжок додавання та віднімання
    const a = nextInt(15, 80);
    const b = nextInt(6, 55);
    const c = nextInt(4, 40);
    return { expression: `${a} + ${b} − ${c}`, answer: a + b - c };
  }
  if (roll === 5) {
    // Множення плюс невелике доданок
    const a = nextInt(3, 11);
    const b = nextInt(3, 11);
    const c = nextInt(7, 45);
    return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
  }
  if (roll === 6) {
    // Квадрати до 20
    const base = nextInt(6, 19);
    return { expression: `${base}²`, answer: base * base };
  }
  // Доповнення до круглого числа
  const round = nextInt(3, 12) * 100;
  const part = nextInt(15, 260);
  return { expression: `${round} − ${part}`, answer: round - part };
}

function generateHardCandidate(
  nextInt: (min: number, max: number) => number,
): { expression: string; answer: number } {
  const roll = nextInt(0, 11);
  if (roll === 0) {
    // Двозначне × однозначне або підліткове
    const a = nextInt(13, 49);
    const b = nextInt(4, 19);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  if (roll === 1) {
    // Точне ділення більших чисел
    const divisor = nextInt(6, 24);
    const answer = nextInt(9, 40);
    const dividend = divisor * answer;
    return { expression: `${dividend} ÷ ${divisor}`, answer };
  }
  if (roll === 2) {
    // (a + b) × c або (a − b) × c
    const a = nextInt(9, 42);
    const b = nextInt(4, 28);
    const c = nextInt(4, 14);
    if (nextInt(0, 1) === 0) {
      return { expression: `(${a} + ${b}) × ${c}`, answer: (a + b) * c };
    }
    return { expression: `(${a} − ${b}) × ${c}`, answer: (a - b) * c };
  }
  if (roll === 3) {
    // a × b ± c
    const a = nextInt(7, 22);
    const b = nextInt(6, 16);
    const c = nextInt(9, 60);
    if (nextInt(0, 1) === 0) {
      return { expression: `${a} × ${b} + ${c}`, answer: a * b + c };
    }
    return { expression: `${a} × ${b} − ${c}`, answer: a * b - c };
  }
  if (roll === 4) {
    // Квадрат числа ± b
    const base = nextInt(7, 25);
    const offset = nextInt(0, 1) === 0 ? 0 : nextInt(4, 45);
    if (offset === 0) {
      return { expression: `${base}²`, answer: base * base };
    }
    if (nextInt(0, 1) === 0) {
      return { expression: `${base}² + ${offset}`, answer: base * base + offset };
    }
    return { expression: `${base}² − ${offset}`, answer: base * base - offset };
  }
  if (roll === 5) {
    // Точний квадратний корінь
    const root = nextInt(5, 28);
    const extra = nextInt(0, 1) === 0 ? 0 : nextInt(3, 32);
    if (extra === 0) {
      return { expression: `√${root * root}`, answer: root };
    }
    return { expression: `√${root * root} + ${extra}`, answer: root + extra };
  }
  if (roll === 6) {
    // Двозначне × двозначне (класична усна арифметика)
    const a = nextInt(12, 29);
    const b = nextInt(12, 29);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  if (roll === 7) {
    // Відсоток від круглого числа
    const percent = nextInt(1, 18) * 5;
    const base = nextInt(4, 24) * 20;
    return { expression: `${percent}% від ${base}`, answer: Math.round((percent * base) / 100) };
  }
  if (roll === 8) {
    // a × b ± c × d
    const a = nextInt(4, 14);
    const b = nextInt(4, 13);
    const c = nextInt(3, 11);
    const d = nextInt(3, 10);
    if (nextInt(0, 1) === 0) {
      return { expression: `${a} × ${b} + ${c} × ${d}`, answer: a * b + c * d };
    }
    return { expression: `${a} × ${b} − ${c} × ${d}`, answer: a * b - c * d };
  }
  if (roll === 9) {
    // (a + b) ÷ c з точною відповіддю
    const c = nextInt(3, 12);
    const answer = nextInt(8, 26);
    const a = nextInt(5, 40);
    const b = c * answer - a;
    if (b <= 0) {
      const shiftedA = a % (c * answer - 1) + 1;
      return { expression: `(${shiftedA} + ${c * answer - shiftedA}) ÷ ${c}`, answer };
    }
    return { expression: `(${a} + ${b}) ÷ ${c}`, answer };
  }
  if (roll === 10) {
    // a² − b² (різниця квадратів)
    const a = nextInt(8, 22);
    const b = nextInt(2, a - 1);
    return { expression: `${a}² − ${b}²`, answer: a * a - b * b };
  }
  // a + b × c — пріоритет операцій
  const a = nextInt(12, 70);
  const b = nextInt(4, 14);
  const c = nextInt(4, 13);
  return { expression: `${a} + ${b} × ${c}`, answer: a + b * c };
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
