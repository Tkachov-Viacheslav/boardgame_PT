import type {
  UnoCard,
  UnoCardColor,
  UnoCardValue,
  UnoColor,
  UnoPlayerView,
  UnoView,
} from '@boardgame/shared';

export interface UnoColorMeta {
  hex: string;
  labelUk: string;
  pillBg: string;
  pillText: string;
  buttonBg: string;
  buttonHover: string;
}

export const UNO_COLOR_META: Record<UnoColor, UnoColorMeta> = {
  red: {
    hex: '#C9493B',
    labelUk: 'Червоний',
    pillBg: 'bg-[#C9493B]/15 border-[#C9493B]/40 dark:bg-[#C9493B]/25 dark:border-[#C9493B]/55',
    pillText: 'text-[#962E22] dark:text-[#F5A89F]',
    buttonBg: 'bg-[#C9493B]',
    buttonHover: 'hover:bg-[#B23D30]',
  },
  yellow: {
    hex: '#DFA428',
    labelUk: 'Жовтий',
    pillBg: 'bg-[#DFA428]/20 border-[#DFA428]/50 dark:bg-[#DFA428]/25 dark:border-[#DFA428]/55',
    pillText: 'text-[#875D09] dark:text-[#F6D37A]',
    buttonBg: 'bg-[#DFA428]',
    buttonHover: 'hover:bg-[#C68F1E]',
  },
  green: {
    hex: '#4F7D4C',
    labelUk: 'Зелений',
    pillBg: 'bg-[#4F7D4C]/16 border-[#4F7D4C]/40 dark:bg-[#4F7D4C]/25 dark:border-[#4F7D4C]/55',
    pillText: 'text-[#355932] dark:text-[#A4D3A0]',
    buttonBg: 'bg-[#4F7D4C]',
    buttonHover: 'hover:bg-[#41693E]',
  },
  blue: {
    hex: '#3C6E9C',
    labelUk: 'Синій',
    pillBg: 'bg-[#3C6E9C]/16 border-[#3C6E9C]/40 dark:bg-[#3C6E9C]/25 dark:border-[#3C6E9C]/55',
    pillText: 'text-[#274F73] dark:text-[#9AC5EC]',
    buttonBg: 'bg-[#3C6E9C]',
    buttonHover: 'hover:bg-[#315C84]',
  },
};

export const UNO_CARD_HEX: Record<UnoCardColor, string> = {
  red: '#C9493B',
  yellow: '#DFA428',
  green: '#4F7D4C',
  blue: '#3C6E9C',
  wild: '#2E241C',
};

const VALUE_GLYPHS: Record<UnoCardValue, string> = {
  '0': '0',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  skip: '⊘',
  reverse: '⇄',
  draw2: '+2',
  wild: '🌈',
  wild4: '+4',
};

const VALUE_LABELS_UK: Record<UnoCardValue, string> = {
  '0': '0',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  skip: 'Пропуск ходу',
  reverse: 'Зміна напрямку',
  draw2: '+2 карти',
  wild: 'Дика карта',
  wild4: 'Дика +4',
};

export function getUnoGlyph(value: UnoCardValue): string {
  return VALUE_GLYPHS[value];
}

export function isWildCard(card: UnoCard): boolean {
  return card.color === 'wild' || card.value === 'wild' || card.value === 'wild4';
}

export function formatUnoCardAriaLabel(card: UnoCard): string {
  const valueLabel = VALUE_LABELS_UK[card.value];
  if (card.color === 'wild') {
    return valueLabel;
  }
  return `${UNO_COLOR_META[card.color].labelUk} ${valueLabel}`;
}

export function isUnoView(value: unknown): value is UnoView {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<UnoView>;
  return (
    Array.isArray(candidate.myHand) &&
    Array.isArray(candidate.players) &&
    Boolean(candidate.topCard) &&
    typeof candidate.activeColor === 'string' &&
    (candidate.direction === 1 || candidate.direction === -1) &&
    typeof candidate.drawPileCount === 'number' &&
    typeof candidate.pendingDrawCount === 'number' &&
    Boolean(candidate.legalActions)
  );
}

export function orderOpponents(players: UnoPlayerView[], myId: string): UnoPlayerView[] {
  const sorted = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const myIndex = sorted.findIndex((p) => p.id === myId);
  if (myIndex === -1) {
    return sorted;
  }
  return [...sorted.slice(myIndex + 1), ...sorted.slice(0, myIndex)];
}

function formatUnoCardWordUk(count: number): string {
  const mod100 = Math.abs(count) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'карт';
  if (mod10 === 1) return 'карту';
  if (mod10 >= 2 && mod10 <= 4) return 'карти';
  return 'карт';
}

export function getUnoStatusMessage(
  view: UnoView,
  myId: string,
  isSpectator: boolean,
  isPaused: boolean,
): string {
  if (isPaused) {
    return 'Гру поставлено на паузу';
  }
  if (view.result) {
    return 'Партію завершено';
  }
  if (!isSpectator && view.activePlayerId === myId) {
    if (view.legalActions.canPass) {
      return 'Зіграйте взяту карту або натисніть «Пас»';
    }
    if (view.pendingDrawCount > 0) {
      return view.legalActions.playableCardIds.length > 0
        ? `Ваш хід — перекрийте +${view.pendingDrawCount} або візьміть карти`
        : `Візьміть +${view.pendingDrawCount} ${formatUnoCardWordUk(view.pendingDrawCount)} з колоди`;
    }
    return view.legalActions.playableCardIds.length > 0
      ? 'Ваш хід — оберіть карту'
      : 'Немає ходу — візьміть карту з колоди';
  }
  if (view.lastActionUk) {
    return view.lastActionUk;
  }
  const active = view.players.find((p) => p.id === view.activePlayerId);
  return active ? `Хід гравця ${active.nickname}` : 'Очікування ходу…';
}

export function getHandOverlapClass(count: number): string {
  if (count <= 6) {
    return '-ml-2.5 sm:-ml-3.5';
  }
  if (count <= 10) {
    return '-ml-4 sm:-ml-6';
  }
  if (count <= 14) {
    return '-ml-6 sm:-ml-8';
  }
  return '-ml-7 sm:-ml-10';
}

export function getHandFanTransform(
  index: number,
  total: number,
): { rotate: number; translateY: number } {
  if (total <= 1) {
    return { rotate: 0, translateY: 0 };
  }
  const mid = (total - 1) / 2;
  const normalized = (index - mid) / Math.max(mid, 1);
  const maxAngle = total > 10 ? 5 : 8;
  return {
    rotate: normalized * maxAngle,
    translateY: Math.round(normalized * normalized * (total > 10 ? 5 : 9)),
  };
}

const COLOR_ORDER: Record<UnoCardColor, number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  wild: 4,
};

const VALUE_ORDER: Record<UnoCardValue, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  skip: 10,
  reverse: 11,
  draw2: 12,
  wild: 13,
  wild4: 14,
};

export function sortUnoHand(cards: UnoCard[]): UnoCard[] {
  return [...cards].sort((a, b) => {
    const colorDiff = COLOR_ORDER[a.color] - COLOR_ORDER[b.color];
    if (colorDiff !== 0) {
      return colorDiff;
    }
    const valueDiff = VALUE_ORDER[a.value] - VALUE_ORDER[b.value];
    if (valueDiff !== 0) {
      return valueDiff;
    }
    return a.id.localeCompare(b.id);
  });
}
