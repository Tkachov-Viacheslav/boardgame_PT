import {
  getGamePlugin,
  type AckError,
  type GamePlugin,
  type NoticeSeverity,
  type ReactionEmoji,
  type TournamentBestOf,
  type TournamentGameId,
  type TournamentStatus,
} from '@boardgame/shared';
import type { AdminTournamentSummary } from './admin-types';
import type { ReactionPlugin } from './reaction-plugin';
import {
  errorResult,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';
import type { TournamentMatchRunner } from './tournament-match';
import type { TournamentParticipants } from './tournament-participants';
import { normalizeTournamentGameConfig } from './tournament-session-view';

export function resolveTournamentPluginAndConfig(
  gameId: TournamentGameId,
  rawConfig: unknown,
  pluginNotFoundMessage = 'Обрану гру не знайдено',
): { ok: true; plugin: GamePlugin; gameConfig: unknown } | AckError {
  const plugin = getGamePlugin(gameId);
  if (!plugin) {
    return errorResult('PLUGIN_NOT_FOUND', pluginNotFoundMessage);
  }
  const normalized = normalizeTournamentGameConfig(gameId, rawConfig);
  const parsed = plugin.configSchema.safeParse(normalized);
  if (!parsed.success) {
    return errorResult(
      'INVALID_GAME_CONFIG',
      parsed.error.issues[0]?.message ?? 'Некоректні налаштування гри',
    );
  }
  return { ok: true, plugin, gameConfig: parsed.data };
}

export function buildTournamentAdminSummary(params: {
  code: string;
  gameId: TournamentGameId;
  status: TournamentStatus;
  bestOf: TournamentBestOf;
  createdAtMs: number;
  roster: TournamentParticipants;
  activeMatchesCount: number;
}): AdminTournamentSummary {
  const { code, gameId, status, bestOf, createdAtMs, roster, activeMatchesCount } = params;
  const host = roster.get(roster.getHostId());
  return {
    code,
    gameId,
    status,
    bestOf,
    hostNickname: host?.nickname ?? '—',
    participantsCount: [...roster.values()].length,
    connectedCount: roster.getConnectedCount(),
    activeMatchesCount,
    createdAtMs,
  };
}

export function sendScopedTournamentReaction(params: {
  actorId: string;
  emoji: ReactionEmoji;
  roster: TournamentParticipants;
  reactions: ReactionPlugin;
  ownMatch: TournamentMatchRunner | null;
  getMatchById: (matchId: string) => TournamentMatchRunner | undefined;
}): RoomActionResult {
  const { actorId, emoji, roster, reactions, ownMatch, getMatchById } = params;
  const sender = roster.get(actorId);
  if (!sender) {
    return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
  }
  const scopedMatchId = ownMatch?.matchId ?? sender.watchingMatchId;
  const recipients: ParticipantSocket[] = [];
  for (const p of roster.values()) {
    if (scopedMatchId) {
      const runner = getMatchById(scopedMatchId);
      const isInSameMatch =
        runner !== undefined &&
        (p.id === runner.playerAId ||
          p.id === runner.playerBId ||
          p.watchingMatchId === scopedMatchId);
      if (!isInSameMatch) continue;
    }
    for (const socket of p.sockets) recipients.push(socket);
  }
  return reactions.send(sender, emoji, recipients);
}

export function emitTournamentAdminNotice(
  roster: TournamentParticipants,
  type: NoticeSeverity,
  messageUk: string,
): void {
  const event = { type, messageUk, timestampMs: Date.now(), fromAdmin: true };
  for (const participant of roster.values()) {
    for (const socket of participant.sockets) {
      socket.emit('tournament:notice', event);
    }
  }
}

export function forceCloseTournamentSockets(
  code: string,
  roster: TournamentParticipants,
  reasonUk: string,
  dispose: () => void,
): ParticipantSocket[] {
  const detachedSockets: ParticipantSocket[] = [];
  for (const participant of roster.values()) {
    for (const socket of participant.sockets) {
      socket.emit('tournament:kicked', { code, reasonUk });
      detachedSockets.push(socket);
    }
  }
  dispose();
  return detachedSockets;
}
