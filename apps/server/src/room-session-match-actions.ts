import type { GameId, GamePlugin, GameResult, TurnTimerOption } from '@boardgame/shared';
import { BotOrchestrator } from './bot-orchestrator';
import { RoomMatch } from './room-match';
import type { ParticipantRoster } from './room-participants';
import {
  buildRoomMatchStatEntries,
  isDurakTeamModeConfig,
} from './room-session-helpers';
import { getClientGameConfig } from './room-session-view';
import type { MatchStatEntry } from './supabase-service';
import {
  errorResult,
  okResult,
  type ParticipantRecord,
  type RoomActionResult,
} from './room-types';

export interface RoomMatchActionsContext {
  readonly code: string;
  readonly gameId: GameId;
  readonly gameConfig: unknown;
  readonly plugin: GamePlugin;
  readonly roster: ParticipantRoster;
  readonly match: RoomMatch;
  readonly bots: BotOrchestrator;
  readonly getMatchStartParticipants: () => ParticipantRecord[];
  readonly setMatchStartParticipants: (participants: ParticipantRecord[]) => void;
  readonly clearEphemeralGameConfig: () => void;
  readonly onPersistMatchStats?: (entries: MatchStatEntry[]) => void;
  readonly isStatPersistSuppressed: () => boolean;
  readonly broadcastState: () => void;
}

export function startRoomGame(ctx: RoomMatchActionsContext): RoomActionResult {
  if (isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)) {
    const { team0, team1 } = ctx.roster.getTeamCounts();
    if (team0 !== 2 || team1 !== 2) {
      return errorResult(
        'INVALID_TEAM_SETUP',
        'Для режиму «2 на 2» потрібно по 2 гравці в Команді 1 та Команді 2',
      );
    }
    ctx.roster.syncTeamSeats();
  } else {
    ctx.roster.compactSeats();
  }
  ctx.setMatchStartParticipants(ctx.roster.getSeatedPlayers());
  const res = ctx.match.start(ctx.roster.getPlayerInfos());
  if (res.ok) ctx.broadcastState();
  return res;
}

export function restartRoomGame(ctx: RoomMatchActionsContext): RoomActionResult {
  if (isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)) {
    ctx.roster.syncTeamSeats();
  } else {
    ctx.roster.compactSeats();
  }
  const res = ctx.match.restart(ctx.roster.getPlayerInfos());
  if (res.ok) {
    ctx.bots.resetMatchMemory();
    ctx.clearEphemeralGameConfig();
    ctx.broadcastState();
  }
  return res;
}

export function executeRoomRematch(ctx: RoomMatchActionsContext): RoomActionResult {
  ctx.roster.rotateSeats();
  ctx.setMatchStartParticipants(ctx.roster.getSeatedPlayers());
  const res = ctx.match.rematch(ctx.roster.getPlayerInfos());
  if (res.ok) ctx.broadcastState();
  return res;
}

export function rematchRoomGame(
  ctx: RoomMatchActionsContext,
  player: ParticipantRecord,
): RoomActionResult {
  if (ctx.match.getStatus() !== 'finished') {
    return errorResult('INVALID_STATE', 'Реванш доступний лише після завершення партії');
  }

  if (isDurakTeamModeConfig(ctx.gameId, ctx.gameConfig)) {
    const { team0, team1 } = ctx.roster.getTeamCounts();
    if (team0 !== 2 || team1 !== 2) {
      return errorResult(
        'INVALID_TEAM_SETUP',
        'Для режиму «2 на 2» потрібно по 2 гравці в Команді 1 та Команді 2',
      );
    }
  }

  const botIds = ctx.roster.getSeatedBots().map((bot) => bot.id);
  const { result, readyToStart } = ctx.match.offerRematch(
    player.id,
    player.nickname,
    ctx.roster.getSeatedPlayers().length,
    botIds,
  );
  if (!result.ok) return result;
  if (readyToStart) return executeRoomRematch(ctx);
  ctx.broadcastState();
  return okResult();
}

export function respondRoomRematch(
  ctx: RoomMatchActionsContext,
  player: ParticipantRecord,
  accept: boolean,
): RoomActionResult {
  const { result, readyToStart } = ctx.match.respondRematch(
    player.id,
    player.nickname,
    accept,
  );
  if (!result.ok) return result;
  if (readyToStart) return executeRoomRematch(ctx);
  ctx.broadcastState();
  return okResult();
}

export function offerRoomDraw(
  ctx: RoomMatchActionsContext,
  player: ParticipantRecord,
): RoomActionResult {
  const bots = ctx.roster.getSeatedBots().map((bot) => ({
    id: bot.id,
    nickname: bot.nickname,
    difficulty: bot.botDifficulty ?? 'medium',
  }));
  const res = ctx.match.offerDraw(
    player.id,
    player.nickname,
    ctx.roster.getSeatedPlayers().length,
    bots,
  );
  if (res.ok) ctx.broadcastState();
  return res;
}

export function recordRoomMatchResult(
  ctx: RoomMatchActionsContext,
  result: GameResult,
): void {
  const sanitizedGameConfig = getClientGameConfig(ctx.plugin, ctx.gameConfig);
  ctx.clearEphemeralGameConfig();
  if (result.status === 'win' && result.winnerId) {
    ctx.roster.incrementWins(result.winnerId);
  }
  if (!ctx.onPersistMatchStats || ctx.isStatPersistSuppressed()) {
    return;
  }
  const matchStart = ctx.getMatchStartParticipants();
  const seatedForStats = matchStart.length > 0 ? matchStart : ctx.roster.getSeatedPlayers();
  const entries = buildRoomMatchStatEntries({
    code: ctx.code,
    gameId: ctx.gameId,
    gameConfig: sanitizedGameConfig,
    seated: seatedForStats,
    result,
  });
  if (entries.length > 0) {
    ctx.onPersistMatchStats(entries);
  }
}

export function createRoomMatchAndBots(params: {
  plugin: GamePlugin;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  roster: ParticipantRoster;
  botMoveDelayMs?: number;
  getMatchActionsContext: () => RoomMatchActionsContext;
  applyMove: (botId: string, move: unknown) => RoomActionResult;
  broadcastState: () => void;
}): { match: RoomMatch; bots: BotOrchestrator } {
  const {
    plugin,
    turnTimerSec,
    gameConfig,
    roster,
    botMoveDelayMs,
    getMatchActionsContext,
    applyMove,
    broadcastState,
  } = params;

  let bots!: BotOrchestrator;
  const match = new RoomMatch({
    plugin,
    turnTimerSec,
    gameConfig,
    callbacks: {
      emitNotice: (type, messageUk) => roster.emitNotice(type, messageUk),
      onStateChanged: broadcastState,
      onGameStateTransition: (prev, next) => bots.onStateChanged(prev, next),
      onTransitionResumed: () => bots.sync(),
      onMatchFinished: (result) => {
        bots.clearAll();
        recordRoomMatchResult(getMatchActionsContext(), result);
      },
    },
  });

  bots = new BotOrchestrator(
    {
      getPlugin: () => match.getPlugin(),
      isPlaying: () => match.getStatus() === 'playing',
      isPaused: () => match.getIsPaused(),
      isTransitionActive: () => match.getIsTransitionPaused(),
      getConnectedHumanCount: () => roster.getConnectedCount(),
      getGameState: () => match.getGameState(),
      getSeatedBots: () => roster.getSeatedBots(),
      executeBotMove: (botId, move) => applyMove(botId, move),
      onBotErrorFallback: () => {
        const skipRes = match.forceSkip();
        if (skipRes.ok) {
          broadcastState();
        }
      },
    },
    botMoveDelayMs,
  );

  return { match, bots };
}

export function applyRoomMove(
  roster: ParticipantRoster,
  match: RoomMatch,
  playerId: string,
  rawMove: unknown,
  broadcastState: () => void,
): RoomActionResult {
  const participant = roster.get(playerId);
  if (!participant || participant.role !== 'player') {
    if (match.getStatus() !== 'playing') {
      return errorResult('GAME_NOT_ACTIVE', 'Партія зараз не активна');
    }
    if (match.getIsPaused()) {
      return errorResult('GAME_PAUSED', 'Гра зараз на паузі');
    }
    return errorResult('NOT_A_PLAYER', 'Лише активні гравці можуть робити ходи');
  }

  const res = match.applyMove(playerId, rawMove);
  if (res.ok) broadcastState();
  return res;
}
