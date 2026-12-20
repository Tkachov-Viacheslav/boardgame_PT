import type { YahtzeeCategory, YahtzeeHeldTuple, YahtzeeView } from '@boardgame/shared';

export const YAHTZEE_PIP_MAP: Readonly<Record<number, readonly number[]>> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export const YAHTZEE_CATEGORY_BADGE_SHORT: Readonly<Record<YahtzeeCategory, string>> = {
  ones: '⚀',
  twos: '⚁',
  threes: '⚂',
  fours: '⚃',
  fives: '⚄',
  sixes: '⚅',
  threeOfAKind: '3×',
  fourOfAKind: '4×',
  fullHouse: '3+2',
  smallStraight: '1-4',
  largeStraight: '1-5',
  yahtzee: '5×',
  chance: '∑',
};

export function isYahtzeeView(value: unknown): value is YahtzeeView {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const rec = value as Record<string, unknown>;
  return (
    Array.isArray(rec.players) &&
    Array.isArray(rec.dice) &&
    rec.dice.length === 5 &&
    typeof rec.rollsUsed === 'number' &&
    typeof rec.rollSeq === 'number'
  );
}

export function sameHeldTuple(a: YahtzeeHeldTuple, b: YahtzeeHeldTuple): boolean {
  return (
    a[0] === b[0] &&
    a[1] === b[1] &&
    a[2] === b[2] &&
    a[3] === b[3] &&
    a[4] === b[4]
  );
}

export function getYahtzeeStatusText(
  view: YahtzeeView,
  selfId: string,
  isSpectator: boolean,
  isPaused: boolean,
): string {
  if (isPaused) {
    return 'Гру поставлено на паузу';
  }
  if (view.result) {
    return view.result.reasonUk;
  }
  const active = view.players.find((p) => p.id === view.activePlayerId);
  if (!active) {
    return 'Очікуємо завершення партії…';
  }
  const isMyTurn = !isSpectator && active.id === selfId;
  if (isMyTurn) {
    if (view.rollsUsed === 0) {
      return 'Ваш хід — киньте 5 кубиків';
    }
    if (view.rollsLeft > 0) {
      return `Ваш хід — зафіксуйте кубики для перекидання (${view.rollsLeft}) або запишіть очки`;
    }
    return 'Ваш хід — оберіть комбінацію в таблиці';
  }
  if (view.rollsUsed === 0) {
    return `Хід ${active.nickname} — готується кидати кубики`;
  }
  return `Хід ${active.nickname} — кидок ${view.rollsUsed}/3`;
}
