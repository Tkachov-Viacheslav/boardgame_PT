import type { MoveValidation } from '../../types';
import type { ServerCard } from './types';

function normalizeToken(value: string): string {
  return value.trim().toUpperCase().replace(/\u2019/g, "'");
}

function commonPrefixLength(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let i = 0;
  while (i < limit && a[i] === b[i]) {
    i += 1;
  }
  return i;
}

function sharesLikelyRoot(clue: string, boardWord: string): boolean {
  if (clue === boardWord) return true;
  if (clue.length >= 3 && boardWord.includes(clue)) return true;
  if (boardWord.length >= 3 && clue.includes(boardWord)) return true;
  const minLen = Math.min(clue.length, boardWord.length);
  if (minLen >= 5) {
    const prefix = commonPrefixLength(clue, boardWord);
    if (prefix >= minLen - 1 || prefix >= 5) return true;
  }
  return false;
}

export function validateClueWord(
  rawClue: string,
  cards: readonly ServerCard[],
): MoveValidation {
  const clue = normalizeToken(rawClue);
  if (!clue) {
    return { valid: false, reasonUk: 'Введіть слово-підказку' };
  }
  if (/\s/.test(clue)) {
    return { valid: false, reasonUk: 'Підказка має складатися з одного слова' };
  }
  if (!/^[А-ЯІЇЄҐA-Z'-]+$/u.test(clue)) {
    return { valid: false, reasonUk: 'Використовуйте лише літери (без цифр і символів)' };
  }

  for (const card of cards) {
    const boardWord = normalizeToken(card.word);
    if (sharesLikelyRoot(clue, boardWord)) {
      return {
        valid: false,
        reasonUk: `Підказка «${clue}» не може збігатися або бути однокореневою зі словом «${card.word}»`,
      };
    }
  }

  return { valid: true };
}
