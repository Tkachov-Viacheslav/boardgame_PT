import type { RngFn } from '../../types';

const LCG_MULTIPLIER = 1664525;
const LCG_INCREMENT = 1013904223;
const UINT32_MOD = 0x100000000;

export function createInitialSeed(rng?: RngFn): number {
  const sample = rng ? rng() : Math.random();
  const normalized = Math.abs(Math.floor(sample * UINT32_MOD)) >>> 0;
  return normalized === 0 ? 1 : normalized;
}

export function nextRandomUnit(seed: number): { value: number; nextSeed: number } {
  const nextSeed = (Math.imul(seed >>> 0, LCG_MULTIPLIER) + LCG_INCREMENT) >>> 0;
  return {
    value: nextSeed / UINT32_MOD,
    nextSeed,
  };
}

export function nextRandomInt(seed: number, maxExclusive: number): { value: number; nextSeed: number } {
  const { value, nextSeed } = nextRandomUnit(seed);
  return {
    value: Math.floor(value * maxExclusive),
    nextSeed,
  };
}

export function shuffleWithSeed<T>(items: readonly T[], seed: number): { items: T[]; nextSeed: number } {
  const copy = [...items];
  let currentSeed = seed;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const step = nextRandomInt(currentSeed, i + 1);
    currentSeed = step.nextSeed;
    const j = step.value;
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return { items: copy, nextSeed: currentSeed };
}

export function rollDieWithSeed(seed: number): { die: number; nextSeed: number } {
  const step = nextRandomInt(seed, 6);
  return { die: step.value + 1, nextSeed: step.nextSeed };
}
