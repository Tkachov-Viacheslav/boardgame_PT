import {
  countDiceFaces,
  isFullHouseCounts,
  isLargeStraightCounts,
  isSmallStraightCounts,
  type YahtzeeCategory,
  type YahtzeeDiceTuple,
  type YahtzeeHeldTuple,
  type YahtzeeUpperCategory,
  type YahtzeeView,
} from '@boardgame/shared';

export const YAHTZEE_PIP_MAP: Readonly<Record<number, readonly number[]>> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export const YAHTZEE_COMPACT_RULE_TAG: Readonly<Record<YahtzeeCategory, string>> = {
  ones: 'сума 1',
  twos: 'сума 2',
  threes: 'сума 3',
  fours: 'сума 4',
  fives: 'сума 5',
  sixes: 'сума 6',
  threeOfAKind: 'сума 5',
  fourOfAKind: 'сума 5',
  fullHouse: '25',
  smallStraight: '30',
  largeStraight: '40',
  yahtzee: '50',
  chance: 'сума 5',
};

export const YAHTZEE_SHORT_LABELS_UK: Readonly<Record<YahtzeeCategory, string>> = {
  ones: 'Одиниці',
  twos: 'Двійки',
  threes: 'Трійки',
  fours: 'Четвірки',
  fives: 'П’ятірки',
  sixes: 'Шістки',
  threeOfAKind: 'Сет',
  fourOfAKind: 'Каре',
  fullHouse: 'Фул-хаус',
  smallStraight: 'М. стріт',
  largeStraight: 'В. стріт',
  yahtzee: 'Яцзи',
  chance: 'Шанс',
};

const UPPER_FACE_BY_CATEGORY: Readonly<Record<YahtzeeUpperCategory, number>> = {
  ones: 1,
  twos: 2,
  threes: 3,
  fours: 4,
  fives: 5,
  sixes: 6,
};

export function getUpperFace(category: YahtzeeCategory): number | null {
  if (category in UPPER_FACE_BY_CATEGORY) {
    return UPPER_FACE_BY_CATEGORY[category as YahtzeeUpperCategory];
  }
  return null;
}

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

export function getMatchingDiceMask(
  category: YahtzeeCategory | null,
  dice: YahtzeeDiceTuple,
  rollsUsed: number,
  isJoker = false,
): YahtzeeHeldTuple {
  const none: YahtzeeHeldTuple = [false, false, false, false, false];
  if (!category || rollsUsed === 0) return none;

  const upperFace = getUpperFace(category);
  if (upperFace !== null) {
    return [
      dice[0] === upperFace,
      dice[1] === upperFace,
      dice[2] === upperFace,
      dice[3] === upperFace,
      dice[4] === upperFace,
    ];
  }

  const counts = countDiceFaces(dice);
  if (category === 'threeOfAKind' || category === 'fourOfAKind' || category === 'yahtzee') {
    const needed = category === 'threeOfAKind' ? 3 : category === 'fourOfAKind' ? 4 : 5;
    let matchFace = 0;
    for (let f = 1; f <= 6; f += 1) {
      if (counts[f]! >= needed) matchFace = f;
    }
    if (matchFace === 0) return none;
    return [
      dice[0] === matchFace,
      dice[1] === matchFace,
      dice[2] === matchFace,
      dice[3] === matchFace,
      dice[4] === matchFace,
    ];
  }

  if (category === 'fullHouse') {
    return isFullHouseCounts(counts) || isJoker ? [true, true, true, true, true] : none;
  }
  if (category === 'largeStraight') {
    return isLargeStraightCounts(counts) || isJoker ? [true, true, true, true, true] : none;
  }
  if (category === 'smallStraight') {
    if (isJoker) return [true, true, true, true, true];
    if (!isSmallStraightCounts(counts)) return none;
    const seq =
      counts[1]! > 0 && counts[2]! > 0 && counts[3]! > 0 && counts[4]! > 0
        ? new Set([1, 2, 3, 4])
        : counts[2]! > 0 && counts[3]! > 0 && counts[4]! > 0 && counts[5]! > 0
          ? new Set([2, 3, 4, 5])
          : new Set([3, 4, 5, 6]);
    const used = new Set<number>();
    return dice.map((d) => {
      if (seq.has(d) && !used.has(d)) {
        used.add(d);
        return true;
      }
      return false;
    }) as unknown as YahtzeeHeldTuple;
  }
  return [true, true, true, true, true];
}

export function getYahtzeeStatusText(
  view: YahtzeeView,
  selfId: string,
  isSpectator: boolean,
  isPaused: boolean,
): string {
  if (isPaused) return 'Гру поставлено на паузу';
  if (view.result) return view.result.reasonUk;
  const active = view.players.find((p) => p.id === view.activePlayerId);
  if (!active) return 'Очікуємо завершення партії…';

  const isMyTurn = !isSpectator && active.id === selfId;
  if (isMyTurn) {
    if (view.rollsUsed === 0) return 'Ваш хід — киньте всі 5 кубиків';
    if (view.rollsLeft > 0) {
      return `Притримайте потрібні кубики (ще ${view.rollsLeft}) або запишіть бал`;
    }
    return 'Кидків більше немає — оберіть комбінацію в бланку';
  }
  if (view.rollsUsed === 0) {
    return `${active.nickname} готує перший кидок`;
  }
  return `${active.nickname} — кидок ${view.rollsUsed} із 3`;
}
