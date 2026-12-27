import {
  BOT_DIFFICULTY_LABELS_UK,
  isBotSupportedGame,
  type BotDifficulty,
  type GameId,
  type GamePlugin,
} from '@boardgame/shared';
import type { RoomMatch } from './room-match';
import type { ParticipantRoster } from './room-participants';
import {
  fillFreeSeatsFromQueue,
  isDurakTeamModeConfig,
  rotateFullSeatsFromQueue,
} from './room-session-helpers';
import { errorResult, okResult, type RoomActionResult } from './room-types';

export interface RoomTeamsBotsContext {
  readonly gameId: GameId;
  readonly plugin: GamePlugin;
  readonly gameConfig: unknown;
  readonly roster: ParticipantRoster;
  readonly match: RoomMatch;
  broadcastState: () => void;
}

export function selectRoomTeam(
  ctx: RoomTeamsBotsContext,
  playerId: string,
  teamIndex: 0 | 1,
): RoomActionResult {
  if (ctx.match.getStatus() !== 'lobby') {
    return errorResult('INVALID_STATE', 'Команду можна змінювати лише у лобі');
  }
  if (!isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)) {
    return errorResult('TEAM_MODE_DISABLED', 'Вибір команд доступний лише в режимі «2 на 2»');
  }

  const participant = ctx.roster.get(playerId);
  if (!participant) {
    return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
  }
  if (participant.role === 'player' && participant.teamIndex === teamIndex) {
    return okResult();
  }

  const counts = ctx.roster.getTeamCounts();
  const targetCount = teamIndex === 0 ? counts.team0 : counts.team1;
  if (targetCount >= 2) {
    return errorResult('TEAM_FULL', `Команда ${teamIndex + 1} вже заповнена (2/2)`);
  }
  if (participant.role === 'spectator' && ctx.roster.getSeatedPlayers().length >= 4) {
    return errorResult('ROOM_FULL', 'Усі місця для гравців уже зайняті');
  }

  participant.role = 'player';
  participant.teamIndex = teamIndex;
  participant.wantsNextGame = false;
  ctx.roster.syncTeamSeats();
  ctx.broadcastState();
  return okResult();
}

export function draftRoomNextPlayers(
  ctx: RoomTeamsBotsContext,
  rng?: () => number,
): RoomActionResult {
  if (ctx.match.getStatus() !== 'lobby') {
    return errorResult('INVALID_STATE', 'Випадковий вибір доступний лише у лобі');
  }

  const queued = ctx.roster.getQueuedConnectedSpectators();
  if (queued.length === 0) {
    return errorResult('QUEUE_EMPTY', 'Немає підключених глядачів у списку охочих');
  }

  const isTeamMode = isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig);
  const maxSeats = isTeamMode ? 4 : ctx.plugin.meta.maxPlayers;
  const seated = ctx.roster.getSeatedPlayers();
  const freeSlots = Math.max(0, maxSeats - seated.length);

  const selected =
    freeSlots > 0
      ? fillFreeSeatsFromQueue(ctx.roster, queued, seated.length, freeSlots, isTeamMode, rng)
      : rotateFullSeatsFromQueue(ctx.roster, queued, seated, maxSeats, isTeamMode, rng);

  if (isTeamMode) {
    ctx.roster.syncTeamSeats();
  } else {
    ctx.roster.compactSeats();
  }

  ctx.roster.emitNotice(
    'info',
    `Випадковий вибір: за стіл обрано ${selected.map((p) => p.nickname).join(', ')}`,
  );
  ctx.broadcastState();
  return okResult();
}

export function addRoomBot(
  ctx: RoomTeamsBotsContext,
  payload: { difficulty: BotDifficulty; teamIndex?: 0 | 1 },
): RoomActionResult {
  if (ctx.match.getStatus() !== 'lobby') {
    return errorResult('INVALID_STATE', 'Бота можна додати лише у лобі');
  }
  if (!isBotSupportedGame(ctx.gameId) || !ctx.plugin.supportsBots) {
    return errorResult(
      'BOTS_NOT_SUPPORTED',
      `У грі «${ctx.plugin.meta.titleUk}» боти недоступні`,
    );
  }

  const isTeamMode = isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig);
  const maxSeats = isTeamMode ? 4 : ctx.plugin.meta.maxPlayers;
  const seated = ctx.roster.getSeatedPlayers();
  if (seated.length >= maxSeats) {
    return errorResult('ROOM_FULL', 'Усі місця для гравців уже зайняті');
  }

  let resolvedTeam: 0 | 1 | null = null;
  if (isTeamMode) {
    const counts = ctx.roster.getTeamCounts();
    if (payload.teamIndex !== undefined) {
      const count = payload.teamIndex === 0 ? counts.team0 : counts.team1;
      if (count >= 2) {
        return errorResult('TEAM_FULL', `Команда ${payload.teamIndex + 1} вже заповнена (2/2)`);
      }
      resolvedTeam = payload.teamIndex;
    } else {
      resolvedTeam = ctx.roster.pickSmallerTeam();
    }
  }

  const bot = ctx.roster.addBot({
    difficulty: payload.difficulty,
    seatIndex: seated.length,
    teamIndex: resolvedTeam,
  });
  if (isTeamMode) {
    ctx.roster.syncTeamSeats();
  } else {
    ctx.roster.compactSeats();
  }
  ctx.roster.emitNotice(
    'info',
    `Додано бота ${bot.nickname} (${BOT_DIFFICULTY_LABELS_UK[payload.difficulty]})`,
  );
  ctx.broadcastState();
  return okResult();
}

export function updateRoomBot(
  ctx: RoomTeamsBotsContext,
  payload: { targetPlayerId: string; difficulty?: BotDifficulty; teamIndex?: 0 | 1 },
): RoomActionResult {
  if (ctx.match.getStatus() !== 'lobby') {
    return errorResult('INVALID_STATE', 'Параметри бота можна змінювати лише у лобі');
  }

  const target = ctx.roster.get(payload.targetPlayerId);
  if (!target || !target.isBot) {
    return errorResult('BOT_NOT_FOUND', 'Бота не знайдено');
  }

  if (payload.teamIndex !== undefined) {
    if (!isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)) {
      return errorResult('TEAM_MODE_DISABLED', 'Вибір команд доступний лише в режимі «2 на 2»');
    }
    if (target.teamIndex !== payload.teamIndex) {
      const counts = ctx.roster.getTeamCounts();
      const destCount = payload.teamIndex === 0 ? counts.team0 : counts.team1;
      if (destCount >= 2) {
        return errorResult('TEAM_FULL', `Команда ${payload.teamIndex + 1} вже заповнена (2/2)`);
      }
      target.teamIndex = payload.teamIndex;
      ctx.roster.syncTeamSeats();
    }
  }

  if (payload.difficulty !== undefined) {
    ctx.roster.updateBotDifficulty(target.id, payload.difficulty);
  }

  ctx.broadcastState();
  return okResult();
}
