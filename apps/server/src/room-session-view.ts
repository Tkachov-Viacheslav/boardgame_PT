import type {
  GameId,
  GamePlugin,
  PublicRoomSummary,
  RoomStateView,
  TurnTimerOption,
} from '@boardgame/shared';
import type { AdminRoomSummary } from './admin-types';
import type { RoomMatch } from './room-match';
import type { ParticipantRoster } from './room-participants';
import { isDurakTeamModeConfig } from './room-session-helpers';
import { RoomDomainError, type ParticipantRecord, type ParticipantSocket } from './room-types';

export interface RoomViewContext {
  readonly code: string;
  readonly createdAtMs: number;
  readonly gameId: GameId;
  readonly turnTimerSec: TurnTimerOption;
  readonly gameConfig: unknown;
  readonly isPublic: boolean;
  readonly plugin: GamePlugin;
  readonly roster: ParticipantRoster;
  readonly match: RoomMatch;
}

export function getClientGameConfig(plugin: GamePlugin, gameConfig: unknown): unknown {
  return plugin.sanitizeConfigForClient
    ? plugin.sanitizeConfigForClient(gameConfig)
    : gameConfig;
}

function buildStateForRecord(
  ctx: RoomViewContext,
  participant: ParticipantRecord,
  shared: {
    hostId: string;
    gameConfig: unknown;
    participants: ReturnType<ParticipantRoster['buildViews']>;
    timer: ReturnType<RoomMatch['getTimerView']>;
    status: ReturnType<RoomMatch['getStatus']>;
    allowMidGameJoin: boolean;
    isPaused: boolean;
    result: ReturnType<RoomMatch['getResult']>;
    drawOffer: ReturnType<RoomMatch['getDrawOfferView']>;
    rematchOffer: ReturnType<RoomMatch['getRematchOfferView']>;
  },
): RoomStateView {
  return {
    code: ctx.code,
    gameId: ctx.gameId,
    status: shared.status,
    turnTimerSec: ctx.turnTimerSec,
    gameConfig: shared.gameConfig,
    isPublic: ctx.isPublic,
    allowMidGameJoin: shared.allowMidGameJoin,
    isPaused: shared.isPaused,
    hostId: shared.hostId,
    me: {
      id: participant.id,
      role: participant.role,
      isHost: participant.id === shared.hostId,
    },
    participants: shared.participants,
    timer: shared.timer,
    gameView: ctx.match.getGameView(participant.id, participant.role),
    result: shared.result,
    drawOffer: shared.drawOffer,
    rematchOffer: shared.rematchOffer,
  };
}

function buildSharedStateFields(ctx: RoomViewContext) {
  return {
    hostId: ctx.roster.getHostId(),
    gameConfig: getClientGameConfig(ctx.plugin, ctx.gameConfig),
    participants: ctx.roster.buildViews(),
    timer: ctx.match.getTimerView(),
    status: ctx.match.getStatus(),
    allowMidGameJoin: ctx.match.supportsMidGameJoin(),
    isPaused: ctx.match.getIsPaused(),
    result: ctx.match.getResult(),
    drawOffer: ctx.match.getDrawOfferView(),
    rematchOffer: ctx.match.getRematchOfferView(),
  };
}

export function buildRoomStateForParticipant(
  ctx: RoomViewContext,
  participantId: string,
): RoomStateView {
  const participant = ctx.roster.get(participantId);
  if (!participant) {
    throw new RoomDomainError('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено в кімнаті');
  }
  return buildStateForRecord(ctx, participant, buildSharedStateFields(ctx));
}

export function broadcastRoomState(ctx: RoomViewContext): void {
  const shared = buildSharedStateFields(ctx);
  for (const participant of ctx.roster.values()) {
    if (participant.sockets.size === 0) continue;
    const personalState = buildStateForRecord(ctx, participant, shared);
    for (const socket of participant.sockets) {
      socket.emit('room:state', personalState);
    }
  }
}

export function buildRoomAdminSummary(ctx: RoomViewContext): AdminRoomSummary {
  const hostId = ctx.roster.getHostId();
  const host = ctx.roster.get(hostId);
  let playersCount = 0;
  let spectatorsCount = 0;
  let botsCount = 0;
  const participants = [];

  for (const participant of ctx.roster.values()) {
    if (participant.isBot) botsCount += 1;
    if (participant.role === 'player') playersCount += 1;
    else spectatorsCount += 1;

    participants.push({
      id: participant.id,
      nickname: participant.nickname,
      role: participant.role,
      isHost: participant.id === hostId,
      isBot: Boolean(participant.isBot),
      connected: participant.isBot ? true : participant.sockets.size > 0,
      userId: participant.userId ?? null,
    });
  }

  return {
    code: ctx.code,
    gameId: ctx.gameId,
    status: ctx.match.getStatus(),
    isPublic: ctx.isPublic,
    hostNickname: host?.nickname ?? '—',
    playersCount,
    spectatorsCount,
    connectedCount: ctx.roster.getConnectedCount(),
    botsCount,
    createdAtMs: ctx.createdAtMs,
    participants,
  };
}

export function buildRoomPublicSummary(ctx: RoomViewContext): PublicRoomSummary | null {
  if (!ctx.isPublic || ctx.match.getStatus() !== 'lobby' || ctx.roster.getConnectedCount() === 0) {
    return null;
  }
  const maxPlayers = isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)
    ? 4
    : ctx.plugin.meta.maxPlayers;
  const playerCount = ctx.roster.getSeatedPlayers().length;
  if (playerCount >= maxPlayers) {
    return null;
  }
  const hostNickname = ctx.roster.get(ctx.roster.getHostId())?.nickname ?? 'Хост';
  return {
    code: ctx.code,
    gameId: ctx.gameId,
    hostNickname,
    playerCount,
    maxPlayers,
    turnTimerSec: ctx.turnTimerSec,
    gameConfig: getClientGameConfig(ctx.plugin, ctx.gameConfig),
  };
}

export function forceCloseRoomSockets(
  code: string,
  roster: ParticipantRoster,
  reasonUk: string,
  dispose: () => void,
): ParticipantSocket[] {
  const detachedSockets: ParticipantSocket[] = [];
  for (const participant of roster.values()) {
    for (const socket of participant.sockets) {
      socket.emit('room:kicked', { code, reasonUk });
      detachedSockets.push(socket);
    }
  }
  dispose();
  return detachedSockets;
}
