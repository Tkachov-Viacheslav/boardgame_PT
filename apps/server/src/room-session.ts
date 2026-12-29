import type {
  BotDifficulty,
  GameId,
  GamePlugin,
  GameResult,
  NoticeSeverity,
  ParticipantRole,
  PublicRoomSummary,
  ReactionEmoji,
  RoomSessionAckData,
  RoomStateView,
  RoomStatus,
  TurnTimerOption,
} from '@boardgame/shared';
import type { AdminRoomSummary } from './admin-types';
import type { BotOrchestrator } from './bot-orchestrator';
import type { RoomMatch } from './room-match';
import { ParticipantRoster, normalizeSessionToken } from './room-participants';
import { isDurakTeamModeConfig } from './room-session-helpers';
import {
  applyRoomMove,
  createRoomMatchAndBots,
  offerRoomDraw,
  rematchRoomGame,
  respondRoomRematch,
  restartRoomGame,
  startRoomGame,
  type RoomMatchActionsContext,
} from './room-session-match-actions';
import {
  joinActiveRoomGame,
  joinRoomParticipant,
  kickRoomParticipant,
  leaveRoomParticipant,
  setRoomParticipantRole,
  type RoomSeatingContext,
} from './room-session-seating';
import {
  applyRoomSettingsUpdate,
  parseInitialRoomConfig,
  type RoomSettingsUpdatePayload,
} from './room-session-settings';
import {
  addRoomBot,
  draftRoomNextPlayers,
  selectRoomTeam,
  updateRoomBot,
} from './room-session-teams-bots';
import {
  broadcastRoomState,
  buildRoomAdminSummary,
  buildRoomPublicSummary,
  buildRoomStateForParticipant,
  forceCloseRoomSockets,
  type RoomViewContext,
} from './room-session-view';
import type { MatchStatEntry } from './supabase-service';
import {
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  DEFAULT_REACTION_COOLDOWN_MS,
  RoomDomainError,
  errorResult,
  type ParticipantRecord,
  type ParticipantSocket,
  type RoomActionResult,
  type RoomJoinParams,
  type RoomJoinResult,
  type RoomSessionOptions,
} from './room-types';

export class RoomSession {
  public readonly code: string;
  public readonly createdAtMs: number = Date.now();
  public gameId: GameId;
  public turnTimerSec: TurnTimerOption;
  public gameConfig: unknown;
  public isPublic: boolean;

  private plugin: GamePlugin;
  private readonly roster: ParticipantRoster;
  private readonly match: RoomMatch;
  private readonly bots: BotOrchestrator;
  private readonly onPersistMatchStats?: (entries: MatchStatEntry[]) => void;
  private matchStartParticipants: ParticipantRecord[] = [];
  private suppressStatPersist = false;

  public constructor(options: RoomSessionOptions) {
    const { plugin, gameConfig } = parseInitialRoomConfig(options.gameId, options.gameConfig);

    this.code = options.code.toUpperCase();
    this.gameId = options.gameId;
    this.plugin = plugin;
    this.turnTimerSec = options.turnTimerSec;
    this.gameConfig = gameConfig;
    this.isPublic = Boolean(options.isPublic);
    this.onPersistMatchStats = options.onPersistMatchStats;

    this.roster = new ParticipantRoster({
      hostNickname: options.hostNickname,
      hostSocket: options.hostSocket,
      hostSessionToken: options.hostSessionToken,
      hostUserId: options.hostUserId,
      hostAvatarUrl: options.hostAvatarUrl,
      hostTransferDelayMs: options.hostTransferDelayMs ?? DEFAULT_HOST_TRANSFER_DELAY_MS,
      reactionCooldownMs: options.reactionCooldownMs ?? DEFAULT_REACTION_COOLDOWN_MS,
      onAutoHostTransferred: () => this.broadcastState(),
    });

    const subsystems = createRoomMatchAndBots({
      plugin: this.plugin,
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.gameConfig,
      roster: this.roster,
      botMoveDelayMs: options.botMoveDelayMs,
      getMatchActionsContext: () => this.getMatchActionsContext(),
      applyMove: (botId, move) => this.applyMove(botId, move),
      broadcastState: () => this.broadcastState(),
    });
    this.match = subsystems.match;
    this.bots = subsystems.bots;

    if (this.isDurakTeamMode()) {
      this.roster.assignInitialTeams();
    }
  }

  public getStatus(): RoomStatus {
    return this.match.getStatus();
  }

  public getHostId(): string {
    return this.roster.getHostId();
  }

  public getResult(): GameResult | null {
    return this.match.getResult();
  }

  public getConnectedCount(): number {
    return this.roster.getConnectedCount();
  }

  public getAdminSummary(): AdminRoomSummary {
    return buildRoomAdminSummary(this.getViewContext());
  }

  public adminKickParticipant(targetId: string): {
    result: RoomActionResult;
    detachedSockets: ParticipantSocket[];
  } {
    const hostId = this.roster.getHostId();
    if (targetId === hostId) {
      return {
        result: errorResult('CANNOT_KICK_HOST', 'Спочатку передайте права хоста іншому учаснику'),
        detachedSockets: [],
      };
    }
    return this.kickParticipant(hostId, targetId);
  }

  public adminTransferHost(targetId: string): RoomActionResult {
    return this.transferHost(this.roster.getHostId(), targetId);
  }

  public emitAdminNotice(type: NoticeSeverity, messageUk: string): void {
    this.roster.emitNotice(type, messageUk, { fromAdmin: true });
  }

  public forceClose(reasonUk: string): ParticipantSocket[] {
    return forceCloseRoomSockets(this.code, this.roster, reasonUk, () => this.dispose());
  }

  public matchesParticipantToken(playerId: string, sessionToken?: string): boolean {
    const normalized = normalizeSessionToken(sessionToken);
    return normalized !== null && this.roster.get(playerId)?.sessionToken === normalized;
  }

  public getHostSessionAck(): RoomSessionAckData {
    const host = this.roster.get(this.roster.getHostId());
    if (!host) {
      throw new RoomDomainError('HOST_NOT_FOUND', 'Хоста кімнати не знайдено');
    }
    return {
      code: this.code,
      playerId: host.id,
      sessionToken: host.sessionToken,
      state: this.getStateForParticipant(host.id),
    };
  }

  public getStateForParticipant(participantId: string): RoomStateView {
    return buildRoomStateForParticipant(this.getViewContext(), participantId);
  }

  public broadcastState(): void {
    broadcastRoomState(this.getViewContext());
  }

  public join(params: RoomJoinParams): RoomJoinResult {
    return joinRoomParticipant(this.getSeatingContext(), params);
  }

  public disconnectSocket(socketId: string): string | null {
    const affectedId = this.roster.disconnectSocket(socketId);
    if (affectedId !== null) {
      if (this.roster.getConnectedCount() === 0) {
        this.bots.clearAll();
      }
      this.broadcastState();
    }
    return affectedId;
  }

  public leaveParticipant(playerId: string): ParticipantSocket[] {
    return leaveRoomParticipant(this.getSeatingContext(), playerId);
  }

  public startGame(callerId: string): RoomActionResult {
    return this.withHost(callerId, () => startRoomGame(this.getMatchActionsContext()));
  }

  public applyMove(playerId: string, rawMove: unknown): RoomActionResult {
    return applyRoomMove(this.roster, this.match, playerId, rawMove, () => this.broadcastState());
  }

  public restartGame(callerId: string): RoomActionResult {
    return this.withHost(callerId, () => restartRoomGame(this.getMatchActionsContext()));
  }

  public rematchGame(playerId: string): RoomActionResult {
    return this.withSeatedPlayer(playerId, (p) => rematchRoomGame(this.getMatchActionsContext(), p));
  }

  public respondRematch(playerId: string, accept: boolean): RoomActionResult {
    return this.withSeatedPlayer(playerId, (p) =>
      respondRoomRematch(this.getMatchActionsContext(), p, accept),
    );
  }

  public getPublicSummary(): PublicRoomSummary | null {
    return buildRoomPublicSummary(this.getViewContext());
  }

  public togglePause(callerId: string): RoomActionResult {
    return this.withHost(callerId, () => {
      const res = this.match.togglePause();
      if (res.ok) {
        this.bots.sync();
        this.broadcastState();
      }
      return res;
    });
  }

  public forceSkip(callerId: string): RoomActionResult {
    return this.withHost(callerId, () => {
      const res = this.match.forceSkip();
      if (res.ok) this.broadcastState();
      return res;
    });
  }

  public setRole(
    callerId: string,
    targetPlayerId: string,
    role: ParticipantRole,
  ): RoomActionResult {
    return this.withHost(callerId, () =>
      setRoomParticipantRole(this.getSeatingContext(), targetPlayerId, role),
    );
  }

  public transferHost(callerId: string, targetPlayerId: string): RoomActionResult {
    return this.withHost(callerId, () => {
      const res = this.roster.transferHost(targetPlayerId);
      if (res.ok) this.broadcastState();
      return res;
    });
  }

  public kickParticipant(
    callerId: string,
    targetPlayerId: string,
  ): { result: RoomActionResult; detachedSockets: ParticipantSocket[] } {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return { result: hostErr, detachedSockets: [] };

    return kickRoomParticipant(this.getSeatingContext(), callerId, targetPlayerId);
  }

  public updateSettings(
    callerId: string,
    payload: RoomSettingsUpdatePayload,
  ): RoomActionResult {
    return this.withHost(callerId, () =>
      applyRoomSettingsUpdate(
        {
          gameId: this.gameId,
          plugin: this.plugin,
          turnTimerSec: this.turnTimerSec,
          gameConfig: this.gameConfig,
          isPublic: this.isPublic,
          roster: this.roster,
          match: this.match,
          applyState: (next) => {
            if (next.gameId !== undefined) this.gameId = next.gameId;
            if (next.plugin !== undefined) this.plugin = next.plugin;
            if (next.turnTimerSec !== undefined) this.turnTimerSec = next.turnTimerSec;
            if (next.gameConfig !== undefined) this.gameConfig = next.gameConfig;
            if (next.isPublic !== undefined) this.isPublic = next.isPublic;
          },
          broadcastState: () => this.broadcastState(),
        },
        payload,
      ),
    );
  }

  public resignGame(playerId: string): RoomActionResult {
    return this.withSeatedPlayer(playerId, (player) => {
      const res = this.match.resign(player.id, player.nickname, this.roster.getPlayerInfos());
      if (res.ok) this.broadcastState();
      return res;
    });
  }

  public offerDraw(playerId: string): RoomActionResult {
    return this.withSeatedPlayer(playerId, (p) => offerRoomDraw(this.getMatchActionsContext(), p));
  }

  public respondDraw(playerId: string, accept: boolean): RoomActionResult {
    return this.withSeatedPlayer(playerId, (player) => {
      const res = this.match.respondDraw(player.id, player.nickname, accept);
      if (res.ok) this.broadcastState();
      return res;
    });
  }

  public sendReaction(playerId: string, emoji: ReactionEmoji): RoomActionResult {
    return this.roster.sendReaction(playerId, emoji);
  }

  public updateNickname(playerId: string, nickname: string): RoomActionResult {
    if (this.match.getStatus() !== 'lobby') {
      return errorResult('INVALID_STATE', 'Нікнейм можна змінювати лише у лобі');
    }
    const { result, changed } = this.roster.updateNickname(playerId, nickname);
    if (result.ok && changed) {
      this.broadcastState();
    }
    return result;
  }

  public toggleNextGameQueue(playerId: string): RoomActionResult {
    const { result } = this.roster.toggleNextGameQueue(playerId);
    if (result.ok) {
      this.broadcastState();
    }
    return result;
  }

  public joinActiveGame(playerId: string): RoomActionResult {
    return joinActiveRoomGame(this.getSeatingContext(), playerId);
  }

  public draftNextPlayers(callerId: string, rng?: () => number): RoomActionResult {
    return this.withHost(callerId, () => draftRoomNextPlayers(this.getViewContext(), rng));
  }

  public selectTeam(playerId: string, teamIndex: 0 | 1): RoomActionResult {
    return selectRoomTeam(this.getViewContext(), playerId, teamIndex);
  }

  public addBot(
    callerId: string,
    payload: { difficulty: BotDifficulty; teamIndex?: 0 | 1 },
  ): RoomActionResult {
    return this.withHost(callerId, () => addRoomBot(this.getViewContext(), payload));
  }

  public updateBot(
    callerId: string,
    payload: { targetPlayerId: string; difficulty?: BotDifficulty; teamIndex?: 0 | 1 },
  ): RoomActionResult {
    return this.withHost(callerId, () => updateRoomBot(this.getViewContext(), payload));
  }

  public dispose(): void {
    this.bots.dispose();
    this.match.dispose();
    this.roster.dispose();
  }

  private clearEphemeralGameConfig(): void {
    if (!this.plugin.onMatchEndedConfig) return;
    const nextConfig = this.plugin.onMatchEndedConfig(this.gameConfig, this.match.getGameState());
    this.gameConfig = nextConfig;
    this.match.setGameConfig(nextConfig);
  }

  private getMatchActionsContext(): RoomMatchActionsContext {
    return {
      code: this.code,
      gameId: this.gameId,
      gameConfig: this.gameConfig,
      plugin: this.plugin,
      roster: this.roster,
      match: this.match,
      bots: this.bots,
      getMatchStartParticipants: () => this.matchStartParticipants,
      setMatchStartParticipants: (participants) => {
        this.matchStartParticipants = participants;
      },
      clearEphemeralGameConfig: () => this.clearEphemeralGameConfig(),
      onPersistMatchStats: this.onPersistMatchStats,
      isStatPersistSuppressed: () => this.suppressStatPersist,
      broadcastState: () => this.broadcastState(),
    };
  }

  private isDurakTeamMode(): boolean {
    return isDurakTeamModeConfig(this.gameId, this.gameConfig);
  }

  private requireHost(callerId: string): RoomActionResult | null {
    return callerId === this.roster.getHostId()
      ? null
      : errorResult('FORBIDDEN', 'Тільки хост може виконати цю дію');
  }

  private withHost(callerId: string, fn: () => RoomActionResult): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    return hostErr ?? fn();
  }

  private withSeatedPlayer(
    playerId: string,
    fn: (player: ParticipantRecord) => RoomActionResult,
  ): RoomActionResult {
    const participant = this.roster.get(playerId);
    if (!participant || participant.role !== 'player') {
      return errorResult('NOT_A_PLAYER', 'Лише активні гравці можуть виконати цю дію');
    }
    return fn(participant);
  }

  private getViewContext(): RoomViewContext & { broadcastState: () => void } {
    return {
      code: this.code,
      createdAtMs: this.createdAtMs,
      gameId: this.gameId,
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.gameConfig,
      isPublic: this.isPublic,
      plugin: this.plugin,
      roster: this.roster,
      match: this.match,
      broadcastState: () => this.broadcastState(),
    };
  }

  private getSeatingContext(): RoomSeatingContext {
    return {
      code: this.code,
      gameId: this.gameId,
      plugin: this.plugin,
      gameConfig: this.gameConfig,
      roster: this.roster,
      match: this.match,
      bots: this.bots,
      getStateForParticipant: (id) => this.getStateForParticipant(id),
      broadcastState: () => this.broadcastState(),
      ensureMatchStartParticipant: (participant) => {
        if (!this.matchStartParticipants.some((p) => p.id === participant.id)) {
          this.matchStartParticipants = [...this.matchStartParticipants, participant];
        }
      },
      withSuppressedStats: (fn) => {
        this.suppressStatPersist = true;
        try {
          fn();
        } finally {
          this.suppressStatPersist = false;
        }
      },
    };
  }
}
