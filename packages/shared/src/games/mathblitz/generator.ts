import { generateByTopic } from './topics';
import type {
  MathBlitzDifficulty,
  MathBlitzMode,
  MathBlitzProblem,
  MathBlitzTier,
  MathBlitzTopic,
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
  mode?: MathBlitzMode,
): MathBlitzTier {
  if (difficulty === 'progressive') {
    if (problemIndex < 6) return 'easy';
    if (problemIndex < 16) return 'medium';
    if (problemIndex < 26) return 'hard';
    return 'expert';
  }
  if (mode === 'endless' && difficulty === 'hard' && problemIndex >= 20) {
    return 'expert';
  }
  return difficulty;
}

export function resolveScaleStep(
  tier: MathBlitzTier,
  problemIndex: number,
  mode?: MathBlitzMode,
): number {
  if (tier === 'expert') {
    return Math.min(5, Math.floor(Math.max(0, problemIndex - 26) / 10));
  }
  if (mode === 'endless' && problemIndex >= 25) {
    return Math.min(3, Math.floor((problemIndex - 25) / 15) + 1);
  }
  return 0;
}

const DEFAULT_TOPICS_BY_TIER: Record<MathBlitzTier, readonly MathBlitzTopic[]> = {
  easy: ['addSub'],
  medium: ['addSub', 'mulDiv', 'brackets', 'equations', 'percentages', 'comparison', 'trueFalse'],
  hard: ['mulDiv', 'brackets', 'powersRoots', 'equations', 'sequences', 'percentages', 'comparison', 'trueFalse'],
  expert: ['mulDiv', 'brackets', 'powersRoots', 'equations', 'sequences', 'percentages', 'comparison', 'trueFalse'],
};

export function generateProblemAt(params: {
  seed: number;
  index: number;
  difficulty: MathBlitzDifficulty;
  mode?: MathBlitzMode;
  topics?: readonly MathBlitzTopic[];
  previousExpression?: string | null;
}): { problem: MathBlitzProblem; nextRngSeed: number } {
  const rng = createGeneratorRng(params.seed);
  const tier = resolveProblemTier(params.difficulty, params.index, params.mode);
  const scaleStep = resolveScaleStep(tier, params.index, params.mode);
  const topicPool =
    params.topics && params.topics.length > 0 ? params.topics : DEFAULT_TOPICS_BY_TIER[tier];

  let chosen: { expression: string; answer: number; inputKind?: 'number' | 'compare' | 'boolean' } =
    { expression: '2 + 2', answer: 4, inputKind: 'number' };
  let chosenTopic: MathBlitzTopic = topicPool[0] ?? 'addSub';

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const topic = topicPool[rng.nextInt(0, topicPool.length - 1)] ?? 'addSub';
    const candidate = generateByTopic(topic, rng.nextInt, tier, scaleStep);
    chosen = candidate;
    chosenTopic = topic;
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
      topic: chosenTopic,
      inputKind: chosen.inputKind ?? 'number',
    },
    nextRngSeed: rng.getSeed(),
  };
}
