import basePack from './packs/base.json';
import cinemaPack from './packs/cinema.json';
import itPack from './packs/it.json';
import type { RngFn } from '../../types';
import type { CodenamesPackId } from './types';

export const CODENAMES_BOARD_SIZE = 25;
export const CODENAMES_MAX_WORD_LENGTH = 12;

const RAW_PACKS: Record<CodenamesPackId, readonly string[]> = {
  base: basePack,
  it: itPack,
  cinema: cinemaPack,
};

function normalizeWord(word: string): string {
  return word.trim().toUpperCase().replace(/\u2019/g, "'");
}

function isValidDictionaryWord(word: string): boolean {
  if (!word || word.length > CODENAMES_MAX_WORD_LENGTH) return false;
  return !/\s/.test(word);
}

export function getNormalizedPackWords(packId: CodenamesPackId): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of RAW_PACKS[packId]) {
    const word = normalizeWord(raw);
    if (!isValidDictionaryWord(word) || seen.has(word)) continue;
    seen.add(word);
    result.push(word);
  }
  return result;
}

export function buildWordPool(packs: readonly CodenamesPackId[]): string[] {
  const activePacks = packs.length > 0 ? packs : (['base'] as const);
  const seen = new Set<string>();
  const pool: string[] = [];
  for (const packId of activePacks) {
    for (const word of getNormalizedPackWords(packId)) {
      if (seen.has(word)) continue;
      seen.add(word);
      pool.push(word);
    }
  }
  return pool;
}

export function fisherYatesShuffle<T>(items: readonly T[], rng: RngFn = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export interface SelectedWordsOutcome {
  words: string[];
  nextUsedWords: string[];
}

export function selectBoardWords(
  packs: readonly CodenamesPackId[],
  usedWords: readonly string[] = [],
  rng: RngFn = Math.random,
): SelectedWordsOutcome {
  const pool = buildWordPool(packs);
  const usedSet = new Set(usedWords.map(normalizeWord));
  let available = pool.filter((word) => !usedSet.has(word));
  let nextBaseUsed: string[] = [...usedSet];

  if (available.length < CODENAMES_BOARD_SIZE) {
    available = [...pool];
    nextBaseUsed = [];
  }

  const shuffled = fisherYatesShuffle(available, rng);
  const selected = shuffled.slice(0, CODENAMES_BOARD_SIZE);
  const nextUsedWords = [...new Set([...nextBaseUsed, ...selected])];

  return { words: selected, nextUsedWords };
}
