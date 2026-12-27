import type { GameId, GamePlugin, ParticipantRole, RoomStateView } from '@boardgame/shared';
import type { BotOrchestrator } from './bot-orchestrator';
import type { RoomMatch } from './room-match';
import type { ParticipantRoster } from './room-participants';
import { isDurakTeamModeConfig } from './room-session-helpers';
import {
  errorResult,
  okResult,
  type ParticipantRecord,
  type ParticipantSocket,
  type RoomActionResult,
  type RoomJoinParams,
  type RoomJoinResult,
} from './room-types';

export interface RoomSeatingContext {
  readonly code: string;
  readonly gameId: GameId;
  readonly plugin: GamePlugin;
  readonly gameConfig: unknown;
  readonly roster: ParticipantRoster;
  readonly match: RoomMatch;
  readonly bots: BotOrchestrator;
  getStateForParticipant: (participantId: string) => RoomStateView;
  broadcastState: () => void;
  ensureMatchStartParticipant: (participant: ParticipantRecord) => void;
  withSuppressedStats: (fn: () => void) => void;
}

export function joinRoomParticipant(
  ctx: RoomSeatingContext,
  params: RoomJoinParams,
): RoomJoinResult {
  const existing = ctx.roster.findByToken(params.sessionToken);
  if (existing) {
    ctx.roster.attachExisting(existing, params.socket, {
      userId: params.userId,
      avatarUrl: params.avatarUrl,
    });
    ctx.bots.sync();
    ctx.broadcastState();
    return {
      ok: true,
      code: ctx.code,
      playerId: existing.id,
      sessionToken: existing.sessionToken,
      state: ctx.getStateForParticipant(existing.id),
    };
  }

  const trimmedNickname = params.nickname?.trim() ?? '';
  if (trimmedNickname.length === 0) {
    return errorResult('NICKNAME_REQUIRED', 'Введіть нікнейм для входу в кімнату');
  }
  if (ctx.roster.getTotalCount() >= 32) {
    return errorResult('ROOM_FULL', 'У кімнаті досягнуто ліміту учасників');
  }

  const seatedCount = ctx.roster.getSeatedPlayers().length;
  const isTeamMode = isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig);
  const maxSeats = isTeamMode ? 4 : ctx.plugin.meta.maxPlayers;
  const canSeat =
    ctx.match.getStatus() === 'lobby' &&
    params.preferredRole !== 'spectator' &&
    seatedCount < maxSeats;

  const role: ParticipantRole = canSeat ? 'player' : 'spectator';
  const created = ctx.roster.addNew({
    nickname: trimmedNickname,
    role,
    seatIndex: role === 'player' ? seatedCount : null,
    teamIndex: role === 'player' && isTeamMode ? ctx.roster.pickSmallerTeam() : null,
    socket: params.socket,
    sessionToken: params.sessionToken,
    userId: params.userId,
    avatarUrl: params.avatarUrl,
  });
  if (role === 'player' && isTeamMode) {
    ctx.roster.syncTeamSeats();
  }
  ctx.broadcastState();

  return {
    ok: true,
    code: ctx.code,
    playerId: created.id,
    sessionToken: created.sessionToken,
    state: ctx.getStateForParticipant(created.id),
  };
}

export function leaveRoomParticipant(
  ctx: RoomSeatingContext,
  playerId: string,
): ParticipantSocket[] {
  const { record, detachedSockets } = ctx.roster.remove(playerId);
  if (!record) return [];

  if (ctx.match.getStatus() === 'playing' && record.role === 'player') {
    ctx.match.removeActivePlayer(playerId, `${record.nickname} залишив партію`);
  } else if (record.role === 'player') {
    ctx.match.clearRematchOffer();
    if (isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)) {
      ctx.roster.syncTeamSeats();
    } else {
      ctx.roster.compactSeats();
    }
  }
  ctx.broadcastState();
  return detachedSockets;
}

export function kickRoomParticipant(
  ctx: RoomSeatingContext,
  callerId: string,
  targetPlayerId: string,
): { result: RoomActionResult; detachedSockets: ParticipantSocket[] } {
  if (callerId === targetPlayerId) {
    return {
      result: errorResult('CANNOT_KICK_SELF', 'Не можна виключити самого себе'),
      detachedSockets: [],
    };
  }

  const { record, detachedSockets } = ctx.roster.remove(targetPlayerId);
  if (!record) {
    return {
      result: errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено'),
      detachedSockets: [],
    };
  }

  const kickedNotice = record.isBot
    ? `Бота ${record.nickname} прибрано зі столу`
    : `${record.nickname} виключено з кімнати хостом`;

  if (ctx.match.getStatus() === 'playing' && record.role === 'player') {
    const removeFn = () => ctx.match.removeActivePlayer(targetPlayerId, kickedNotice);
    if (record.isBot) {
      ctx.withSuppressedStats(removeFn);
    } else {
      removeFn();
    }
  } else {
    if (record.role === 'player') {
      ctx.match.clearRematchOffer();
      if (isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)) {
        ctx.roster.syncTeamSeats();
      } else {
        ctx.roster.compactSeats();
      }
    }
    ctx.roster.emitNotice('info', kickedNotice);
  }

  for (const sock of detachedSockets) {
    sock.emit('room:kicked', {
      code: ctx.code,
      reasonUk: 'Хост виключив вас із кімнати. За потреби ви можете зайти знову.',
    });
  }

  ctx.broadcastState();
  return { result: okResult(), detachedSockets };
}

export function promoteRoomParticipantToPlayer(
  ctx: RoomSeatingContext,
  target: ParticipantRecord,
): RoomActionResult {
  const isPlaying = ctx.match.getStatus() === 'playing';
  if (isPlaying && !ctx.match.supportsMidGameJoin()) {
    return errorResult(
      'CANNOT_ADD_PLAYER_MID_GAME',
      'Не можна додати гравця під час активної партії',
    );
  }
  const isTeamMode = isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig);
  const maxSeats = isTeamMode ? 4 : ctx.plugin.meta.maxPlayers;
  if (ctx.roster.getSeatedPlayers().length >= maxSeats) {
    return errorResult('ROOM_FULL', 'Усі місця для гравців уже зайняті');
  }

  if (isPlaying) {
    const addRes = ctx.match.addActivePlayer(
      { id: target.id, nickname: target.nickname, avatarSeed: target.avatarSeed },
      `${target.nickname} вступив(ла) у гру`,
    );
    if (!addRes.ok) return addRes;

    target.role = 'player';
    target.wantsNextGame = false;
    target.teamIndex = null;
    target.seatIndex = ctx.roster.getSeatedPlayers().length;
    ctx.roster.compactSeats();
    ctx.ensureMatchStartParticipant(target);
    ctx.broadcastState();
    return okResult();
  }

  target.role = 'player';
  target.wantsNextGame = false;
  target.seatIndex = ctx.roster.getSeatedPlayers().length;
  ctx.match.clearRematchOffer();
  if (isTeamMode) {
    target.teamIndex = ctx.roster.pickSmallerTeam();
    ctx.roster.syncTeamSeats();
  } else {
    target.teamIndex = null;
    ctx.roster.compactSeats();
  }
  ctx.roster.emitNotice('info', `${target.nickname} тепер гравець`);
  ctx.broadcastState();
  return okResult();
}

export function demoteRoomParticipantToSpectator(
  ctx: RoomSeatingContext,
  target: ParticipantRecord,
): RoomActionResult {
  target.role = 'spectator';
  target.seatIndex = null;
  target.teamIndex = null;
  target.wantsNextGame = false;

  if (ctx.match.getStatus() === 'playing') {
    ctx.match.removeActivePlayer(target.id, `${target.nickname} перейшов у глядачі`);
  } else {
    ctx.match.clearRematchOffer();
    if (isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)) {
      ctx.roster.syncTeamSeats();
    } else {
      ctx.roster.compactSeats();
    }
    ctx.roster.emitNotice('info', `${target.nickname} перейшов у глядачі`);
  }
  ctx.broadcastState();
  return okResult();
}

export function setRoomParticipantRole(
  ctx: RoomSeatingContext,
  targetPlayerId: string,
  role: ParticipantRole,
): RoomActionResult {
  const target = ctx.roster.get(targetPlayerId);
  if (!target) return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
  if (target.isBot) {
    return errorResult(
      'BOT_ROLE_LOCKED',
      'Бота не можна перевести у глядачі — ви можете прибрати його зі столу',
    );
  }
  if (target.role === role) return okResult();

  return role === 'player'
    ? promoteRoomParticipantToPlayer(ctx, target)
    : demoteRoomParticipantToSpectator(ctx, target);
}

export function joinActiveRoomGame(
  ctx: RoomSeatingContext,
  playerId: string,
): RoomActionResult {
  const participant = ctx.roster.get(playerId);
  if (!participant) {
    return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
  }
  if (participant.role === 'player') {
    return okResult();
  }
  if (ctx.match.getStatus() !== 'playing') {
    return errorResult('INVALID_STATE', 'Вступити в процесі можна лише під час активної партії');
  }
  if (!ctx.match.supportsMidGameJoin()) {
    return errorResult(
      'CANNOT_ADD_PLAYER_MID_GAME',
      'У цій грі не можна приєднатися під час активної партії',
    );
  }
  return promoteRoomParticipantToPlayer(ctx, participant);
}
