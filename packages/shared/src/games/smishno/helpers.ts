import type { GameResult } from '../../types';
import { shuffleWithSeed } from './rng';
import type { SmishnoCard, SmishnoPlayerState, SmishnoState } from './types';

export function getActivePlayers(players: readonly SmishnoPlayerState[]): SmishnoPlayerState[] {
  return players.filter((player) => !player.removed);
}

export function findPlayerById(
  players: readonly SmishnoPlayerState[],
  playerId: string,
): SmishnoPlayerState | undefined {
  return players.find((player) => player.id === playerId && !player.removed);
}

export function getNextActivePlayerId(
  players: readonly SmishnoPlayerState[],
  currentId: string | null,
): string | null {
  const active = getActivePlayers(players);
  if (active.length === 0) return null;
  if (!currentId) return active[0]!.id;

  const idx = players.findIndex((player) => player.id === currentId);
  if (idx < 0) return active[0]!.id;

  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate = players[(idx + offset) % players.length]!;
    if (!candidate.removed) {
      return candidate.id;
    }
  }
  return active[0]!.id;
}

export function drawWhiteCard(state: SmishnoState): {
  card: SmishnoCard | null;
  whiteDeck: SmishnoCard[];
  whiteDiscard: SmishnoCard[];
  nextSeed: number;
} {
  let whiteDeck = [...state.whiteDeck];
  let whiteDiscard = [...state.whiteDiscard];
  let nextSeed = state.rngSeed;

  if (whiteDeck.length === 0 && whiteDiscard.length > 0) {
    const reshuffled = shuffleWithSeed(whiteDiscard, nextSeed);
    whiteDeck = reshuffled.items;
    whiteDiscard = [];
    nextSeed = reshuffled.nextSeed;
  }

  if (whiteDeck.length === 0) {
    return { card: null, whiteDeck, whiteDiscard, nextSeed };
  }

  const card = whiteDeck[0]!;
  return {
    card,
    whiteDeck: whiteDeck.slice(1),
    whiteDiscard,
    nextSeed,
  };
}

export function refillHandsToSize(state: SmishnoState, handSize: number): SmishnoState {
  let working = state;
  const nextPlayers = state.players.map((player) => {
    if (player.removed || player.hand.length >= handSize) {
      return player;
    }
    const nextHand = [...player.hand];
    while (nextHand.length < handSize) {
      const drawn = drawWhiteCard(working);
      working = {
        ...working,
        whiteDeck: drawn.whiteDeck,
        whiteDiscard: drawn.whiteDiscard,
        rngSeed: drawn.nextSeed,
      };
      if (!drawn.card) break;
      nextHand.push(drawn.card);
    }
    return { ...player, hand: nextHand };
  });

  return { ...working, players: nextPlayers };
}

export function buildClassicResult(
  players: readonly SmishnoPlayerState[],
  reasonPrefixUk: string,
): GameResult {
  const active = getActivePlayers(players);
  const pool = active.length > 0 ? active : [...players];
  const maxScore = Math.max(...pool.map((p) => p.score));
  const leaders = pool.filter((p) => p.score === maxScore);

  if (leaders.length === 1) {
    const winner = leaders[0]!;
    return {
      status: 'win',
      winnerId: winner.id,
      reasonUk: `${reasonPrefixUk}. Переміг(ла) ${winner.nickname} (${winner.score} чорних карток)!`,
    };
  }

  const names = leaders.map((p) => p.nickname).join(', ');
  return {
    status: 'draw',
    reasonUk: `${reasonPrefixUk}. Нічия між: ${names} (по ${maxScore} чорних карток).`,
  };
}

export function getEligibleVoters(
  state: SmishnoState,
  candidateIds: readonly string[],
): string[] {
  const candidateSet = new Set(candidateIds);
  const candidateEntries = state.tableEntries.filter((entry) => candidateSet.has(entry.entryId));
  return getActivePlayers(state.players)
    .filter((player) => candidateEntries.some((entry) => entry.authorId !== player.id))
    .map((player) => player.id);
}

export function countVotesByEntry(
  candidateIds: readonly string[],
  votes: Record<string, string>,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of candidateIds) {
    counts[id] = 0;
  }
  for (const entryId of Object.values(votes)) {
    if (entryId in counts) {
      counts[entryId] = (counts[entryId] ?? 0) + 1;
    }
  }
  return counts;
}
