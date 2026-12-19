import type { MathBlitzInputKind, MathBlitzTier, MathBlitzTopic } from './types';

export type NextIntFn = (min: number, max: number) => number;
export interface GeneratedCandidate {
  expression: string;
  answer: number;
  inputKind?: MathBlitzInputKind;
}

function boost(value: number, scaleStep: number): number {
  return Math.round(value * (1 + scaleStep * 0.2));
}

export function generateAddSub(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  if (tier === 'easy') {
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
    const a = nextInt(15, 75);
    const b = nextInt(12, 65);
    const c = nextInt(8, Math.min(60, a + b - 5));
    return { expression: `${a} + ${b} − ${c}`, answer: a + b - c };
  }

  const hiA = boost(tier === 'medium' ? 380 : 680, scaleStep);
  const hiB = boost(tier === 'medium' ? 290 : 520, scaleStep);
  if (tier === 'expert') {
    const a = nextInt(180, hiA);
    const b = nextInt(120, hiB);
    const c = nextInt(90, Math.min(480, hiB));
    return nextInt(0, 1) === 0
      ? { expression: `${a} + ${b} − ${c}`, answer: a + b - c }
      : { expression: `${a} − ${b} + ${c}`, answer: a - b + c };
  }
  if (nextInt(0, 1) === 0) {
    const a = nextInt(115, hiA);
    const b = nextInt(65, hiB);
    return { expression: `${a} + ${b}`, answer: a + b };
  }
  const rawA = nextInt(160, boost(520, scaleStep));
  const rawB = nextInt(48, boost(340, scaleStep));
  const a = Math.max(rawA, rawB);
  const b = Math.min(rawA, rawB);
  return { expression: `${a} − ${b}`, answer: a - b };
}

export function generateMulDiv(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  if (tier === 'easy') {
    if (nextInt(0, 1) === 0) {
      const a = nextInt(2, 9);
      const b = nextInt(2, 9);
      return { expression: `${a} × ${b}`, answer: a * b };
    }
    const divisor = nextInt(2, 9);
    const answer = nextInt(2, 9);
    return { expression: `${divisor * answer} ÷ ${divisor}`, answer };
  }

  if (tier === 'medium') {
    if (nextInt(0, 1) === 0) {
      const a = nextInt(7, 19);
      const b = nextInt(6, 18);
      return { expression: `${a} × ${b}`, answer: a * b };
    }
    const divisor = nextInt(4, 18);
    const answer = nextInt(6, 26);
    return { expression: `${divisor * answer} ÷ ${divisor}`, answer };
  }

  if (tier === 'expert' && nextInt(0, 2) === 0) {
    // 3-етапний вираз із точним діленням і множенням
    const divisor = nextInt(5, boost(18, scaleStep));
    const quotient = nextInt(9, boost(28, scaleStep));
    const a = nextInt(7, boost(18, scaleStep));
    const b = nextInt(5, 16);
    const c = nextInt(12, 65);
    const dividend = divisor * quotient;
    return nextInt(0, 1) === 0
      ? { expression: `${dividend} ÷ ${divisor} + ${a} × ${b} − ${c}`, answer: quotient + a * b - c }
      : { expression: `${a} × ${b} + ${dividend} ÷ ${divisor} + ${c}`, answer: a * b + quotient + c };
  }

  if (nextInt(0, 1) === 0) {
    const a = nextInt(22, boost(64, scaleStep));
    const b = nextInt(12, boost(29, scaleStep));
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  const divisor = nextInt(9, boost(28, scaleStep));
  const answer = nextInt(14, boost(45, scaleStep));
  return { expression: `${divisor * answer} ÷ ${divisor}`, answer };
}

export function generateBrackets(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  if (tier === 'easy') {
    const a = nextInt(4, 16);
    const b = nextInt(3, 12);
    const c = nextInt(2, 6);
    return { expression: `(${a} + ${b}) × ${c}`, answer: (a + b) * c };
  }

  if (tier === 'medium') {
    const a = nextInt(5, 14);
    const b = nextInt(4, 12);
    const c = nextInt(12, 65);
    return nextInt(0, 1) === 0
      ? { expression: `${a} × ${b} + ${c}`, answer: a * b + c }
      : { expression: `${a} × ${b} − ${c}`, answer: a * b - c };
  }

  if (tier === 'expert') {
    // 3-етапний вираз із дужками і точним діленням: (a × b + c) ÷ d
    const d = nextInt(4, 12);
    const quotient = nextInt(8, boost(26, scaleStep));
    const total = d * quotient;
    const a = nextInt(4, 14);
    const b = nextInt(3, Math.max(4, Math.floor((total - 6) / a)));
    const prod = a * b;
    const diff = total - prod;
    if (diff > 0) {
      return { expression: `(${a} × ${b} + ${diff}) ÷ ${d}`, answer: quotient };
    }
    const c = nextInt(14, boost(48, scaleStep));
    const k = nextInt(5, 14);
    const m = nextInt(12, 55);
    return { expression: `(${a} + ${c}) × ${k} − ${m}`, answer: (a + c) * k - m };
  }

  const roll = nextInt(0, 2);
  if (roll === 0) {
    const a = nextInt(14, 45);
    const b = nextInt(7, 29);
    const c = nextInt(4, 13);
    return nextInt(0, 1) === 0
      ? { expression: `(${a} + ${b}) × ${c}`, answer: (a + b) * c }
      : { expression: `(${a} − ${b}) × ${c}`, answer: (a - b) * c };
  }
  if (roll === 1) {
    const a = nextInt(7, 19);
    const b = nextInt(5, 16);
    const c = nextInt(18, 95);
    return nextInt(0, 1) === 0
      ? { expression: `${a} × ${b} + ${c}`, answer: a * b + c }
      : { expression: `${a} × ${b} − ${c}`, answer: a * b - c };
  }
  const divisor = nextInt(4, 16);
  const quotient = nextInt(6, 22);
  const a = nextInt(4, 13);
  const b = nextInt(3, 12);
  return nextInt(0, 1) === 0
    ? { expression: `${divisor * quotient} ÷ ${divisor} + ${a} × ${b}`, answer: quotient + a * b }
    : { expression: `${divisor * quotient} ÷ ${divisor} − ${a} × ${b}`, answer: quotient - a * b };
}

export function generatePowersRoots(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  if (tier === 'easy') {
    if (nextInt(0, 1) === 0) {
      const base = nextInt(2, 12);
      return { expression: `${base}²`, answer: base * base };
    }
    const root = nextInt(2, 12);
    return { expression: `√${root * root}`, answer: root };
  }

  if (tier === 'medium') {
    if (nextInt(0, 1) === 0) {
      const base = nextInt(5, 16);
      const offset = nextInt(5, 35);
      return { expression: `${base}² + ${offset}`, answer: base * base + offset };
    }
    const root = nextInt(5, 16);
    const extra = nextInt(6, 35);
    return { expression: `√${root * root} + ${extra}`, answer: root + extra };
  }

  if (tier === 'expert') {
    if (nextInt(0, 1) === 0) {
      const base = nextInt(11, boost(26, scaleStep));
      const a = nextInt(4, 13);
      const b = nextInt(3, 11);
      return { expression: `${base}² − ${a} × ${b}`, answer: base * base - a * b };
    }
    const root = nextInt(10, boost(28, scaleStep));
    const factor = nextInt(4, 13);
    const offset = nextInt(15, 75);
    return nextInt(0, 1) === 0
      ? { expression: `√${root * root} × ${factor} + ${offset}`, answer: root * factor + offset }
      : { expression: `√${root * root} × ${factor} − ${offset}`, answer: root * factor - offset };
  }

  if (nextInt(0, 1) === 0) {
    const base = nextInt(9, 24);
    const offset = nextInt(12, 75);
    return nextInt(0, 1) === 0
      ? { expression: `${base}² + ${offset}`, answer: base * base + offset }
      : { expression: `${base}² − ${offset}`, answer: base * base - offset };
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

export function generateEquation(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  if (tier === 'easy') {
    const answer = nextInt(8, 65);
    const b = nextInt(9, 55);
    if (nextInt(0, 1) === 0) {
      return { expression: `? + ${b} = ${answer + b}`, answer };
    }
    const total = answer + b;
    return { expression: `${total} − ? = ${b}`, answer };
  }

  if (tier === 'medium') {
    const roll = nextInt(0, 2);
    if (roll === 0) {
      const a = nextInt(4, 15);
      const answer = nextInt(5, 19);
      return { expression: `${a} × ? = ${a * answer}`, answer };
    }
    if (roll === 1) {
      const b = nextInt(4, 14);
      const res = nextInt(5, 18);
      return { expression: `? ÷ ${b} = ${res}`, answer: b * res };
    }
    const answer = nextInt(25, 160);
    const b = nextInt(18, 120);
    return { expression: `? − ${b} = ${answer - b}`, answer };
  }

  const maxAns = boost(tier === 'expert' ? 36 : 26, scaleStep);
  const roll = nextInt(0, 2);
  if (roll === 0) {
    // (? ± b) × c = res
    const answer = nextInt(6, maxAns);
    const b = nextInt(4, 18);
    const c = nextInt(3, 11);
    return nextInt(0, 1) === 0
      ? { expression: `(? + ${b}) × ${c} = ${(answer + b) * c}`, answer }
      : { expression: `(? − ${b}) × ${c} = ${(answer - b) * c}`, answer };
  }
  if (roll === 1) {
    // a × ? ± b = res
    const a = nextInt(4, 15);
    const answer = nextInt(5, maxAns);
    const b = nextInt(9, 55);
    return nextInt(0, 1) === 0
      ? { expression: `${a} × ? + ${b} = ${a * answer + b}`, answer }
      : { expression: `${a} × ? − ${b} = ${a * answer - b}`, answer };
  }
  const a = nextInt(6, boost(18, scaleStep));
  const answer = nextInt(7, maxAns);
  const b = nextInt(12, 60);
  return { expression: `${a * answer + b} − ${a} × ? = ${b}`, answer };
}

export function generateSequence(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  if (tier === 'easy') {
    const start = nextInt(2, 25);
    const step = nextInt(3, 14);
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    return { expression: `${seq.join(', ')}, ?`, answer: start + 4 * step };
  }

  if (tier === 'medium') {
    if (nextInt(0, 1) === 0) {
      // Арифметична зі спаданням або більшим кроком
      const step = nextInt(9, 27);
      const start = nextInt(60, 160);
      const desc = nextInt(0, 1) === 0;
      const delta = desc ? -step : step;
      const seq = [0, 1, 2, 3].map((i) => start + i * delta);
      return { expression: `${seq.join(', ')}, ?`, answer: start + 4 * delta };
    }
    // Зростаючий крок: +d, +(d+inc), +(d+2inc)...
    const start = nextInt(3, 20);
    const d0 = nextInt(2, 7);
    const inc = nextInt(2, 5);
    const seq = [start];
    for (let i = 0; i < 4; i += 1) {
      seq.push(seq[seq.length - 1]! + d0 + i * inc);
    }
    const answer = seq.pop()!;
    return { expression: `${seq.join(', ')}, ?`, answer };
  }

  const roll = nextInt(0, 2);
  if (roll === 0) {
    // Геометрична або подвоєння зі зсувом
    const start = nextInt(2, 9);
    const mult = nextInt(2, 3);
    const add = tier === 'expert' ? nextInt(1, 6) : 0;
    const seq = [start];
    for (let i = 0; i < 4; i += 1) {
      seq.push(seq[seq.length - 1]! * mult + add);
    }
    const answer = seq.pop()!;
    return { expression: `${seq.join(', ')}, ?`, answer };
  }
  if (roll === 1) {
    // Квадрати зі зсувом: n² + offset
    const startN = nextInt(3, boost(10, scaleStep));
    const offset = nextInt(0, 12);
    const seq = [0, 1, 2, 3].map((i) => (startN + i) ** 2 + offset);
    return { expression: `${seq.join(', ')}, ?`, answer: (startN + 4) ** 2 + offset };
  }
  // Фібоначчі-подібна: a, b, a+b, a+2b, ?
  const a = nextInt(3, boost(15, scaleStep));
  const b = nextInt(4, boost(18, scaleStep));
  const c = a + b;
  const d = b + c;
  return { expression: `${a}, ${b}, ${c}, ${d}, ?`, answer: c + d };
}

const EASY_PCTS = [10, 20, 25, 50] as const;
const MEDIUM_PCTS = [5, 15, 25, 30, 40, 75] as const;
const HARD_PCTS = [12, 15, 35, 45, 65, 85, 120, 125] as const;

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function generatePercentage(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  const pool = tier === 'easy' ? EASY_PCTS : tier === 'medium' ? MEDIUM_PCTS : HARD_PCTS;
  const pct = pool[nextInt(0, pool.length - 1)]!;
  // Щоб (pct * base) / 100 було цілим, base має бути кратним 100 / gcd(pct, 100)
  const step = 100 / gcd(pct, 100);
  const minMult = tier === 'easy' ? 2 : 3;
  const maxMult = Math.max(
    minMult + 2,
    Math.floor(boost(tier === 'easy' ? 200 : tier === 'medium' ? 400 : 750, scaleStep) / step),
  );
  const base = nextInt(minMult, maxMult) * step;
  const part = (pct * base) / 100;

  if (tier === 'expert') {
    const extra = nextInt(12, 65);
    return nextInt(0, 1) === 0
      ? { expression: `${pct}% від ${base} + ${extra}`, answer: part + extra }
      : { expression: `${pct}% від ${base} − ${extra}`, answer: part - extra };
  }
  return { expression: `${pct}% від ${base}`, answer: part };
}

function generateBaseExprForCompare(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  if (tier === 'easy') {
    return nextInt(0, 1) === 0
      ? generateAddSub(nextInt, 'easy', 0)
      : generateMulDiv(nextInt, 'easy', 0);
  }
  const roll = nextInt(0, tier === 'medium' ? 2 : 3);
  if (roll === 0) return generateMulDiv(nextInt, tier, scaleStep);
  if (roll === 1) return generateBrackets(nextInt, tier, scaleStep);
  if (roll === 2) return generateAddSub(nextInt, tier, scaleStep);
  return nextInt(0, 1) === 0
    ? generatePowersRoots(nextInt, tier, scaleStep)
    : generatePercentage(nextInt, tier, scaleStep);
}

function buildCloseRightExpr(
  target: number,
  nextInt: NextIntFn,
  tier: MathBlitzTier,
): string {
  const roll = nextInt(0, 2);
  if (roll === 0 || tier === 'easy') {
    const b = nextInt(8, Math.max(18, Math.min(85, Math.abs(target) + 25)));
    return nextInt(0, 1) === 0 ? `${target - b} + ${b}` : `${target + b} − ${b}`;
  }
  if (roll === 1) {
    // Шукаємо красивий розклад a × b ± c поблизу target
    const a = nextInt(4, tier === 'medium' ? 13 : 19);
    const b = Math.max(2, Math.round(target / a));
    const diff = target - a * b;
    if (diff === 0) return `${a} × ${b}`;
    return diff > 0 ? `${a} × ${b} + ${diff}` : `${a} × ${b} − ${Math.abs(diff)}`;
  }
  const d = nextInt(3, 12);
  const q = Math.max(2, Math.round(target / d));
  const rem = target - q;
  if (rem === 0) return `${d * q} ÷ ${d}`;
  return rem > 0 ? `${d * q} ÷ ${d} + ${rem}` : `${d * q} ÷ ${d} − ${Math.abs(rem)}`;
}

export function generateComparison(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  const left = generateBaseExprForCompare(nextInt, tier, scaleStep);
  const makeEqual = nextInt(0, 3) === 0;
  const maxDelta = tier === 'easy' ? 12 : tier === 'medium' ? 18 : 26;
  const delta = makeEqual
    ? 0
    : (nextInt(0, 1) === 0 ? 1 : -1) * nextInt(1, maxDelta);
  const rightTarget = left.answer + delta;
  const rightExpr = buildCloseRightExpr(rightTarget, nextInt, tier);
  const answer = left.answer < rightTarget ? -1 : left.answer > rightTarget ? 1 : 0;

  return {
    expression: `${left.expression}  ?  ${rightExpr}`,
    answer,
    inputKind: 'compare',
  };
}

const TRAP_OFFSETS = [-10, -2, -1, 1, 2, 10] as const;
const HARD_TRAP_OFFSETS = [-20, -10, -4, -2, -1, 1, 2, 4, 10, 20] as const;

export function generateTrueFalse(
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  const base = generateBaseExprForCompare(nextInt, tier, scaleStep);
  const isTrue = nextInt(0, 1) === 0;
  if (isTrue) {
    return {
      expression: `${base.expression} = ${base.answer}`,
      answer: 1,
      inputKind: 'boolean',
    };
  }
  const offsets = tier === 'easy' || tier === 'medium' ? TRAP_OFFSETS : HARD_TRAP_OFFSETS;
  const delta = offsets[nextInt(0, offsets.length - 1)]!;
  const fake = base.answer + delta;
  return {
    expression: `${base.expression} = ${fake}`,
    answer: 0,
    inputKind: 'boolean',
  };
}

export function generateByTopic(
  topic: MathBlitzTopic,
  nextInt: NextIntFn,
  tier: MathBlitzTier,
  scaleStep: number,
): GeneratedCandidate {
  switch (topic) {
    case 'addSub':
      return generateAddSub(nextInt, tier, scaleStep);
    case 'mulDiv':
      return generateMulDiv(nextInt, tier, scaleStep);
    case 'brackets':
      return generateBrackets(nextInt, tier, scaleStep);
    case 'powersRoots':
      return generatePowersRoots(nextInt, tier, scaleStep);
    case 'equations':
      return generateEquation(nextInt, tier, scaleStep);
    case 'sequences':
      return generateSequence(nextInt, tier, scaleStep);
    case 'percentages':
      return generatePercentage(nextInt, tier, scaleStep);
    case 'comparison':
      return generateComparison(nextInt, tier, scaleStep);
    case 'trueFalse':
      return generateTrueFalse(nextInt, tier, scaleStep);
  }
}
