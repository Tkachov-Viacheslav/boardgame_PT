import { randomInt } from 'node:crypto';
import type { GameId, GameResult } from '@boardgame/shared';
import type { ParticipantRoster } from './room-participants';
import type { ParticipantRecord } from './room-types';
import type { MatchStatEntry } from './supabase-service';

export function pickRandomItems<T>(
  items: readonly T[],
  count: number,
  rng?: () => number,
): T[] {
  const pool = [...items];
  const limit = Math.min(count, pool.length);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = rng ? Math.floor(rng() * (i + 1)) : randomInt(i + 1);
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  return pool.slice(0, limit);
}

export function isDurakTeamModeConfig(gameId: GameId, gameConfig: unknown): boolean {
  return (
    gameId === 'durak' &&
    gameConfig !== null &&
    typeof gameConfig === 'object' &&
    Boolean((gameConfig as Record<string, unknown>).teamMode)
  );
}

export function buildRoomMatchStatEntries(params: {
  code: string;
  gameId: GameId;
  gameConfig?: unknown;
  seated: readonly ParticipantRecord[];
  result: GameResult;
}): MatchStatEntry[] {
  const { code, gameId, gameConfig, seated, result } = params;
  const bots = seated.filter((p) => p.isBot);
  const hasBots = bots.length > 0;
  const allBotsHard = hasBots && bots.every((b) => b.botDifficulty === 'hard');

  if (hasBots && !allBotsHard) {
    return [];
  }

  const entries: MatchStatEntry[] = [];
  for (const player of seated) {
    if (player.isBot || !player.userId) continue;
    const outcome: MatchStatEntry['outcome'] =
      result.status === 'draw'
        ? 'draw'
        : result.winnerId === player.id
          ? 'win'
          : 'loss';
    // У матчах із ботами зараховуємо в профіль лише перемоги проти «Складного» бота
    if (hasBots && outcome !== 'win') {
      continue;
    }
    const opponents = seated
      .filter((other) => other.id !== player.id)
      .map((other) => other.nickname)
      .slice(0, 8);
    entries.push({
      userId: player.userId,
      gameId,
      outcome,
      source: 'room',
      roomCode: code,
      opponents,
      reasonUk: result.reasonUk,
      ...(gameConfig !== undefined ? { gameConfig } : {}),
    });
  }
  return entries;
}

export function fillFreeSeatsFromQueue(
  roster: ParticipantRoster,
  queued: readonly ParticipantRecord[],
  seatedCount: number,
  freeSlots: number,
  isTeamMode: boolean,
  rng?: () => number,
): ParticipantRecord[] {
  const selected = pickRandomItems(queued, Math.min(freeSlots, queued.length), rng);
  selected.forEach((candidate, idx) => {
    candidate.role = 'player';
    candidate.wantsNextGame = false;
    candidate.seatIndex = seatedCount + idx;
    candidate.teamIndex = isTeamMode ? roster.pickSmallerTeam() : null;
  });
  return selected;
}

export function rotateFullSeatsFromQueue(
  roster: ParticipantRoster,
  queued: readonly ParticipantRecord[],
  seated: readonly ParticipantRecord[],
  maxSeats: number,
  isTeamMode: boolean,
  rng?: () => number,
): ParticipantRecord[] {
  const swapCount = Math.min(maxSeats, queued.length);
  const selected = pickRandomItems(queued, swapCount, rng);
  const toDemote = pickRandomItems(seated, swapCount, rng);

  for (const outgoing of toDemote) {
    if (outgoing.isBot) {
      roster.remove(outgoing.id);
      continue;
    }
    outgoing.role = 'spectator';
    outgoing.seatIndex = null;
    outgoing.teamIndex = null;
    outgoing.wantsNextGame = false;
  }
  for (const incoming of selected) {
    incoming.role = 'player';
    incoming.wantsNextGame = false;
    incoming.seatIndex = null;
    incoming.teamIndex = isTeamMode ? roster.pickSmallerTeam() : null;
  }
  return selected;
}

export function trimSeatedPlayersToMax(
  roster: ParticipantRoster,
  maxPlayers: number,
): number {
  const seated = roster.getSeatedPlayers();
  if (seated.length <= maxPlayers) return 0;

  const hostId = roster.getHostId();
  const kept = new Set<string>();
  const hostPlayer = seated.find((p) => p.id === hostId);
  if (hostPlayer && kept.size < maxPlayers) kept.add(hostPlayer.id);
  // Пріоритет живим гравцям перед ботами
  for (const player of seated) {
    if (kept.size >= maxPlayers) break;
    if (!player.isBot) kept.add(player.id);
  }
  for (const player of seated) {
    if (kept.size >= maxPlayers) break;
    kept.add(player.id);
  }
  let demoted = 0;
  for (const player of seated) {
    if (!kept.has(player.id)) {
      if (player.isBot) {
        roster.remove(player.id);
      } else {
        player.role = 'spectator';
        player.seatIndex = null;
        player.wantsNextGame = false;
      }
      demoted += 1;
    }
  }
  roster.compactSeats();
  return demoted;
}
