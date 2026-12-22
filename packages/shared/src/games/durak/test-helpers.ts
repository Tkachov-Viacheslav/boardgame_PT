import type { PlayerInfo, RngFn } from '../../types';
import type {
  DurakCard,
  DurakDeckSize,
  DurakRank,
  DurakState,
  DurakSuit,
} from './types';

export function makePlayers(count: number): PlayerInfo[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: `Гравець ${idx + 1}`,
    avatarSeed: `seed-${idx + 1}`,
  }));
}

export function createSeededRng(seed = 42): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function card(suit: DurakSuit, rank: DurakRank): DurakCard {
  return { id: `${suit}-${rank}`, suit, rank };
}

export interface CustomStateOptions {
  hands: DurakCard[][];
  transferable?: boolean;
  deckSize?: DurakDeckSize;
  teamMode?: boolean;
  neighborsOnly?: boolean;
  jokers?: boolean;
  trumpSuit?: DurakSuit;
  trumpCard?: DurakCard;
  deck?: DurakCard[];
  discard?: DurakCard[];
  attackerIndex?: number;
  defenderIndex?: number;
  hasFirstDiscard?: boolean;
}

export function buildCustomState(opts: CustomStateOptions): DurakState {
  const trumpSuit = opts.trumpSuit ?? 'spades';
  const deck = (opts.deck ?? []).map((item) => ({ ...item }));
  const trumpCard = opts.trumpCard
    ? { ...opts.trumpCard }
    : deck.length > 0
      ? { ...deck[deck.length - 1]! }
      : card(trumpSuit, 6);

  const teamMode = Boolean(opts.teamMode) && opts.hands.length === 4;
  const players = opts.hands.map((hand, seatIndex) => ({
    id: `p${seatIndex + 1}`,
    nickname: `Гравець ${seatIndex + 1}`,
    avatarSeed: `seed-${seatIndex + 1}`,
    seatIndex,
    teamIndex: teamMode ? ((seatIndex % 2) as 0 | 1) : null,
    hand: hand.map((item) => ({ ...item })),
    isOut: false,
    outOrder: null,
    isRemoved: false,
  }));

  const attackerIdx = opts.attackerIndex ?? 0;
  const defenderIdx = opts.defenderIndex ?? (attackerIdx + 1) % players.length;

  return {
    transferable: opts.transferable ?? false,
    deckSize: opts.deckSize ?? 36,
    teamMode,
    neighborsOnly: opts.neighborsOnly ?? false,
    jokers: opts.jokers ?? false,
    cheatMode: false,
    cheatPenalty: 'return',
    players,
    deck,
    discard: (opts.discard ?? []).map((item) => ({ ...item })),
    trumpSuit,
    trumpCard,
    tablePairs: [],
    tableCheats: [],
    phase: 'attacking',
    attackerId: players[attackerIdx]!.id,
    defenderId: players[defenderIdx]!.id,
    currentThrowerId: null,
    passedPlayerIds: [],
    hasFirstDiscard: opts.hasFirstDiscard ?? false,
    defenderCardsAtBoutStart: players[defenderIdx]!.hand.length,
    nextOutOrder: 1,
    lastBout: null,
    lastCheatCatch: null,
    result: null,
  };
}
