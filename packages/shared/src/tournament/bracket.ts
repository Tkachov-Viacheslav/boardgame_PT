import type { RngFn } from '../types';
import {
  TOURNAMENT_MAX_PLAYERS,
  TOURNAMENT_MIN_PLAYERS,
  type TournamentMatchStatus,
} from './types';

export interface BracketMatch {
  id: string;
  roundIndex: number;
  matchIndex: number;
  playerAId: string | null;
  playerBId: string | null;
  scoreA: number;
  scoreB: number;
  gameNumber: number;
  status: TournamentMatchStatus;
  winnerId: string | null;
  winReasonUk: string | null;
  isBye: boolean;
  isForfeit: boolean;
}

export interface BracketRound {
  roundIndex: number;
  titleUk: string;
  matches: BracketMatch[];
}

export interface TournamentBracket {
  bracketSize: number;
  rounds: BracketRound[];
  championId: string | null;
  isFinished: boolean;
}

export function nextPowerOfTwo(n: number): number {
  let size = 2;
  while (size < n) {
    size *= 2;
  }
  return size;
}

export function getRoundTitleUk(roundIndex: number, totalRounds: number): string {
  const remaining = totalRounds - roundIndex;
  if (remaining === 1) return 'Фінал';
  if (remaining === 2) return 'Півфінал';
  if (remaining === 3) return 'Чвертьфінал';
  if (remaining === 4) return '1/8 фіналу';
  if (remaining === 5) return '1/16 фіналу';
  return `Раунд ${roundIndex + 1}`;
}

export function isMatchResolved(status: TournamentMatchStatus): boolean {
  return status === 'finished' || status === 'bye' || status === 'cancelled';
}

function buildBalancedPairOrder(pairCount: number): number[] {
  if (pairCount <= 1) {
    return [0];
  }
  let order = [0, 1];
  while (order.length < pairCount) {
    const nextSize = order.length * 2;
    const expanded: number[] = [];
    for (const idx of order) {
      expanded.push(idx, nextSize - 1 - idx);
    }
    order = expanded;
  }
  return order.slice(0, pairCount);
}

export function shufflePlayerIds(playerIds: readonly string[], rng?: RngFn): string[] {
  const copy = [...playerIds];
  const random = rng ?? Math.random;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function createEmptyMatch(roundIndex: number, matchIndex: number): BracketMatch {
  return {
    id: `r${roundIndex}-m${matchIndex}`,
    roundIndex,
    matchIndex,
    playerAId: null,
    playerBId: null,
    scoreA: 0,
    scoreB: 0,
    gameNumber: 1,
    status: 'pending',
    winnerId: null,
    winReasonUk: null,
    isBye: false,
    isForfeit: false,
  };
}

export function createSingleEliminationBracket(
  orderedPlayerIds: readonly string[],
): TournamentBracket {
  const count = orderedPlayerIds.length;
  if (count < TOURNAMENT_MIN_PLAYERS || count > TOURNAMENT_MAX_PLAYERS) {
    throw new Error(
      `Кількість учасників має бути від ${TOURNAMENT_MIN_PLAYERS} до ${TOURNAMENT_MAX_PLAYERS}`,
    );
  }

  const bracketSize = nextPowerOfTwo(count);
  const totalRounds = Math.log2(bracketSize);
  const rounds: BracketRound[] = [];

  for (let r = 0; r < totalRounds; r += 1) {
    const matchCount = bracketSize / Math.pow(2, r + 1);
    const matches: BracketMatch[] = [];
    for (let m = 0; m < matchCount; m += 1) {
      matches.push(createEmptyMatch(r, m));
    }
    rounds.push({
      roundIndex: r,
      titleUk: getRoundTitleUk(r, totalRounds),
      matches,
    });
  }

  const firstRound = rounds[0]!;
  const pairCount = firstRound.matches.length;
  const byeCount = bracketSize - count;
  const balancedOrder = buildBalancedPairOrder(pairCount);
  const byePairIndices = new Set(balancedOrder.slice(0, byeCount));

  let cursor = 0;
  for (let m = 0; m < pairCount; m += 1) {
    const match = firstRound.matches[m]!;
    match.playerAId = orderedPlayerIds[cursor++] ?? null;
    match.playerBId = byePairIndices.has(m) ? null : (orderedPlayerIds[cursor++] ?? null);
  }

  const bracket: TournamentBracket = {
    bracketSize,
    rounds,
    championId: null,
    isFinished: false,
  };

  propagateResolvedMatches(bracket);
  return bracket;
}

export function findBracketMatch(
  bracket: TournamentBracket,
  matchId: string,
): BracketMatch | null {
  for (const round of bracket.rounds) {
    for (const match of round.matches) {
      if (match.id === matchId) {
        return match;
      }
    }
  }
  return null;
}

export function getReadyPendingMatches(bracket: TournamentBracket): BracketMatch[] {
  const ready: BracketMatch[] = [];
  for (const round of bracket.rounds) {
    for (const match of round.matches) {
      if (match.status === 'pending' && match.playerAId && match.playerBId) {
        ready.push(match);
      }
    }
  }
  return ready;
}

export function completeBracketMatch(
  bracket: TournamentBracket,
  matchId: string,
  outcome: {
    winnerId: string | null;
    winReasonUk: string;
    isForfeit?: boolean;
  },
): BracketMatch | null {
  const match = findBracketMatch(bracket, matchId);
  if (!match || isMatchResolved(match.status)) {
    return null;
  }

  if (outcome.winnerId === null) {
    match.status = 'cancelled';
    match.winnerId = null;
    match.winReasonUk = outcome.winReasonUk;
    match.isForfeit = Boolean(outcome.isForfeit);
  } else {
    if (outcome.winnerId !== match.playerAId && outcome.winnerId !== match.playerBId) {
      throw new Error('Переможець не є учасником цього матчу');
    }
    match.status = 'finished';
    match.winnerId = outcome.winnerId;
    match.winReasonUk = outcome.winReasonUk;
    match.isForfeit = Boolean(outcome.isForfeit);
  }

  propagateResolvedMatches(bracket);
  return match;
}

export function propagateResolvedMatches(bracket: TournamentBracket): void {
  for (let r = 0; r < bracket.rounds.length; r += 1) {
    const round = bracket.rounds[r]!;
    const prevRound = r > 0 ? bracket.rounds[r - 1]! : null;
    const nextRound = r + 1 < bracket.rounds.length ? bracket.rounds[r + 1]! : null;

    for (const match of round.matches) {
      if (match.status === 'pending') {
        resolvePendingMatchIfSingleSlot(match, prevRound);
      }
      if (nextRound && isMatchResolved(match.status)) {
        const nextMatch = nextRound.matches[Math.floor(match.matchIndex / 2)]!;
        if (match.matchIndex % 2 === 0) {
          nextMatch.playerAId = match.winnerId;
        } else {
          nextMatch.playerBId = match.winnerId;
        }
      }
    }
  }

  const finalRound = bracket.rounds[bracket.rounds.length - 1];
  const finalMatch = finalRound?.matches[0];
  if (finalMatch && isMatchResolved(finalMatch.status)) {
    bracket.isFinished = true;
    bracket.championId = finalMatch.winnerId;
  }
}

function resolvePendingMatchIfSingleSlot(
  match: BracketMatch,
  prevRound: BracketRound | null,
): void {
  const leftResolved =
    prevRound === null || isMatchResolved(prevRound.matches[match.matchIndex * 2]!.status);
  const rightResolved =
    prevRound === null || isMatchResolved(prevRound.matches[match.matchIndex * 2 + 1]!.status);

  if (!leftResolved || !rightResolved) {
    return;
  }

  const hasA = match.playerAId !== null;
  const hasB = match.playerBId !== null;

  if (hasA && !hasB) {
    match.status = 'bye';
    match.isBye = true;
    match.winnerId = match.playerAId;
    match.winReasonUk = 'Автоматичний прохід (BYE)';
  } else if (!hasA && hasB) {
    match.status = 'bye';
    match.isBye = true;
    match.winnerId = match.playerBId;
    match.winReasonUk = 'Автоматичний прохід (BYE)';
  } else if (!hasA && !hasB) {
    match.status = 'cancelled';
    match.winnerId = null;
    match.winReasonUk = 'Матч скасовано (немає учасників)';
  }
}
