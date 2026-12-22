import type { GameResult } from '../../types';
import { hasMatchingRankOnTable } from './deck';
import type { DurakPlayerState, DurakState } from './types';

function isPlayerActive(player: DurakPlayerState): boolean {
  return !player.isOut && !player.isRemoved;
}

export function areTeammates(
  state: Pick<DurakState, 'teamMode'>,
  a: DurakPlayerState,
  b: DurakPlayerState | undefined,
): boolean {
  return state.teamMode && a.teamIndex !== null && b !== undefined && a.teamIndex === b.teamIndex;
}

export function findNextActiveClockwise(
  players: readonly DurakPlayerState[],
  fromSeatIndex: number,
  excludeId?: string,
): DurakPlayerState | null {
  const total = players.length;
  for (let offset = 1; offset <= total; offset += 1) {
    const candidate = players[(fromSeatIndex + offset) % total];
    if (candidate && isPlayerActive(candidate) && candidate.id !== excludeId) {
      return candidate;
    }
  }
  return null;
}

export function findPrevActiveCounterClockwise(
  players: readonly DurakPlayerState[],
  fromSeatIndex: number,
  excludeId?: string,
): DurakPlayerState | null {
  const total = players.length;
  for (let offset = 1; offset <= total; offset += 1) {
    const candidate = players[(fromSeatIndex - offset + total) % total];
    if (candidate && isPlayerActive(candidate) && candidate.id !== excludeId) {
      return candidate;
    }
  }
  return null;
}

export function findNextDefenderForAttacker(
  state: DurakState,
  attacker: DurakPlayerState,
): DurakPlayerState | null {
  const total = state.players.length;
  if (state.teamMode) {
    for (let offset = 1; offset <= total; offset += 1) {
      const candidate = state.players[(attacker.seatIndex + offset) % total];
      if (
        candidate &&
        isPlayerActive(candidate) &&
        candidate.id !== attacker.id &&
        !areTeammates(state, attacker, candidate)
      ) {
        return candidate;
      }
    }
  }
  return findNextActiveClockwise(state.players, attacker.seatIndex, attacker.id);
}

export function getAllowedThrowerIds(state: DurakState): Set<string> {
  const defender = state.players.find((p) => p.id === state.defenderId);
  const allowed = new Set<string>();
  if (!defender) {
    return allowed;
  }

  const candidates = state.neighborsOnly
    ? [
        findPrevActiveCounterClockwise(state.players, defender.seatIndex, defender.id),
        findNextActiveClockwise(state.players, defender.seatIndex, defender.id),
      ].filter((p): p is DurakPlayerState => p !== null)
    : state.players;

  for (const player of candidates) {
    const hasThrowableCard =
      state.cheatMode ||
      state.tablePairs.length === 0 ||
      player.hand.some((card) => hasMatchingRankOnTable(state.tablePairs, card.rank));
    if (
      isPlayerActive(player) &&
      player.id !== defender.id &&
      player.hand.length > 0 &&
      hasThrowableCard &&
      !areTeammates(state, player, defender)
    ) {
      allowed.add(player.id);
    }
  }
  return allowed;
}

function buildTeamWinResult(
  winningTeam: readonly DurakPlayerState[],
  losingActive: readonly DurakPlayerState[],
): GameResult {
  const firstOut = [...winningTeam]
    .filter((p) => p.outOrder !== null)
    .sort((a, b) => a.outOrder! - b.outOrder!)[0];
  const winner = firstOut ?? winningTeam[0];
  const loser = losingActive[0];
  const teamNames = winningTeam.map((p) => p.nickname).join(' та ');
  return {
    status: 'win',
    winnerId: winner?.id,
    loserId: loser?.id,
    reasonUk: `Перемога команди ${teamNames}!`,
  };
}

export function evaluateTeamGameResult(state: DurakState): GameResult | null {
  if (!state.teamMode) {
    return null;
  }
  const team0 = state.players.filter((p) => p.teamIndex === 0);
  const team1 = state.players.filter((p) => p.teamIndex === 1);
  const active0 = team0.filter(isPlayerActive);
  const active1 = team1.filter(isPlayerActive);

  if (active0.length === 0 && active1.length === 0) {
    return { status: 'draw', reasonUk: 'Нічия! Обидві команди вийшли одночасно' };
  }
  if (active0.length === 0) {
    return buildTeamWinResult(team0, active1);
  }
  if (active1.length === 0) {
    return buildTeamWinResult(team1, active0);
  }
  return null;
}
