import {
  getGamePlugin,
  isBotSupportedGame,
  type GameId,
  type GamePlugin,
  type TurnTimerOption,
} from '@boardgame/shared';
import type { RoomMatch } from './room-match';
import type { ParticipantRoster } from './room-participants';
import {
  isDurakTeamModeConfig,
  trimSeatedPlayersToMax,
} from './room-session-helpers';
import {
  RoomDomainError,
  errorResult,
  okResult,
  type RoomActionResult,
} from './room-types';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function parseInitialRoomConfig(
  gameId: GameId,
  rawConfig: unknown,
): { plugin: GamePlugin; gameConfig: unknown } {
  const plugin = getGamePlugin(gameId);
  if (!plugin) {
    throw new RoomDomainError(
      'PLUGIN_NOT_FOUND',
      `Плагін гри "${gameId}" не зареєстровано`,
    );
  }
  const parsedConfig = plugin.configSchema.safeParse(rawConfig ?? {});
  if (!parsedConfig.success) {
    const msg = parsedConfig.error.issues[0]?.message ?? 'Некоректні налаштування гри';
    throw new RoomDomainError('INVALID_GAME_CONFIG', msg);
  }
  return { plugin, gameConfig: parsedConfig.data };
}

export function syncTeamModeAfterSettingsChange(
  roster: ParticipantRoster,
  gameId: GameId,
  gameConfig: unknown,
  wasTeamMode: boolean,
): void {
  const nowTeamMode = isDurakTeamModeConfig(gameId, gameConfig);
  if (nowTeamMode && !wasTeamMode) {
    trimSeatedPlayersToMax(roster, 4);
    roster.assignInitialTeams();
  } else if (!nowTeamMode && wasTeamMode) {
    roster.clearTeams();
  }
}

export interface RoomSettingsContext {
  gameId: GameId;
  plugin: GamePlugin;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  isPublic: boolean;
  readonly roster: ParticipantRoster;
  readonly match: RoomMatch;
  applyState: (next: {
    gameId?: GameId;
    plugin?: GamePlugin;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
    isPublic?: boolean;
  }) => void;
  broadcastState: () => void;
}

export interface RoomSettingsUpdatePayload {
  gameId?: GameId;
  turnTimerSec?: TurnTimerOption;
  gameConfig?: unknown;
  isPublic?: boolean;
}

export function applyRoomSettingsUpdate(
  ctx: RoomSettingsContext,
  payload: RoomSettingsUpdatePayload,
): RoomActionResult {
  if (ctx.match.getStatus() !== 'lobby') {
    return errorResult('INVALID_STATE', 'Налаштування можна змінювати лише у лобі');
  }

  if (payload.gameId !== undefined && payload.gameId !== ctx.gameId) {
    return switchLobbyGame(
      ctx,
      payload.gameId,
      payload.turnTimerSec,
      payload.gameConfig,
      payload.isPublic,
    );
  }

  let validatedConfig: unknown;
  if (payload.gameConfig !== undefined) {
    const mergedConfig =
      isPlainRecord(ctx.gameConfig) && isPlainRecord(payload.gameConfig)
        ? { ...ctx.gameConfig, ...payload.gameConfig }
        : payload.gameConfig;
    const parsed = ctx.plugin.configSchema.safeParse(mergedConfig);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Некоректні налаштування гри';
      return errorResult('INVALID_GAME_CONFIG', msg);
    }
    validatedConfig = parsed.data;
  }

  const wasTeamMode = isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig);
  const onlyVisibilityChanged =
    payload.isPublic !== undefined &&
    payload.turnTimerSec === undefined &&
    validatedConfig === undefined;
  const noticeUk = onlyVisibilityChanged
    ? payload.isPublic
      ? 'Кімнату відкрито у публічному списку'
      : 'Кімнату приховано з публічного списку'
    : undefined;

  const res = ctx.match.updateSettings({
    turnTimerSec: payload.turnTimerSec,
    gameConfig: validatedConfig,
    noticeUk,
  });
  if (!res.ok) return res;

  ctx.applyState({
    turnTimerSec: payload.turnTimerSec,
    isPublic: payload.isPublic,
    gameConfig: validatedConfig,
  });
  if (validatedConfig !== undefined) {
    syncTeamModeAfterSettingsChange(ctx.roster, ctx.gameId, validatedConfig, wasTeamMode);
  }
  ctx.broadcastState();
  return okResult();
}

function switchLobbyGame(
  ctx: RoomSettingsContext,
  nextGameId: GameId,
  turnTimerSec?: TurnTimerOption,
  rawConfig?: unknown,
  isPublic?: boolean,
): RoomActionResult {
  const nextPlugin = getGamePlugin(nextGameId);
  if (!nextPlugin) {
    return errorResult('PLUGIN_NOT_FOUND', `Плагін гри "${nextGameId}" не зареєстровано`);
  }
  const parsedConfig = nextPlugin.configSchema.safeParse(rawConfig ?? {});
  if (!parsedConfig.success) {
    const msg = parsedConfig.error.issues[0]?.message ?? 'Некоректні налаштування гри';
    return errorResult('INVALID_GAME_CONFIG', msg);
  }

  const wasTeamMode = isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig);
  const removedBots = !isBotSupportedGame(nextGameId) ? ctx.roster.removeAllBots().length : 0;
  const demotedCount = trimSeatedPlayersToMax(ctx.roster, nextPlugin.meta.maxPlayers);
  let noticeUk = `Гру змінено на «${nextPlugin.meta.titleUk}»`;
  if (removedBots > 0) {
    noticeUk += ' (ботів прибрано — ця гра лише для живих гравців)';
  } else if (demotedCount > 0) {
    noticeUk += ' (зайвих гравців переведено у глядачі)';
  }

  const res = ctx.match.updateSettings({
    plugin: nextPlugin,
    turnTimerSec,
    gameConfig: parsedConfig.data,
    noticeUk,
  });
  if (!res.ok) return res;

  ctx.applyState({
    gameId: nextGameId,
    plugin: nextPlugin,
    gameConfig: parsedConfig.data,
    turnTimerSec,
    isPublic,
  });
  ctx.roster.resetWins();
  syncTeamModeAfterSettingsChange(ctx.roster, nextGameId, parsedConfig.data, wasTeamMode);
  ctx.broadcastState();
  return okResult();
}
