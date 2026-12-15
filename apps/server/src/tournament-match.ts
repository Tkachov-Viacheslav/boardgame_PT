import type {
  GamePlugin,
  GameResult,
  NoticeSeverity,
  ParticipantRole,
  ParticipantView,
  PlayerInfo,
  RoomStateView,
  TournamentBestOf,
  TournamentGameId,
  TurnTimerOption,
} from '@boardgame/shared';
import { RoomMatch } from './room-match';
import type { RoomActionResult } from './room-types';

export const DEFAULT_DISCONNECT_FORFEIT_MS = 60_000;
export const DEFAULT_NEXT_GAME_DELAY_MS = 5_000;
export const DEFAULT_SERIES_COMPLETE_DELAY_MS = 5_000;

export interface TournamentMatchPlayerMeta extends PlayerInfo {
  avatarUrl: string | null;
  isConnected: boolean;
}

export interface TournamentMatchOutcome {
  winnerId: string | null;
  winReasonUk: string;
  isForfeit: boolean;
}

export interface TournamentMatchRunnerOptions {
  tournamentCode: string;
  matchId: string;
  gameId: TournamentGameId;
  plugin: GamePlugin;
  bestOf: TournamentBestOf;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  playerAId: string;
  playerBId: string;
  disconnectForfeitMs?: number;
  nextGameDelayMs?: number;
  seriesCompleteDelayMs?: number;
  getPlayerMeta: (playerId: string) => TournamentMatchPlayerMeta;
  onEmitNotice: (type: NoticeSeverity, messageUk: string) => void;
  onStateChanged: () => void;
  onSeriesCompleted: (outcome: TournamentMatchOutcome) => void;
}

export class TournamentMatchRunner {
  public readonly matchId: string;
  public readonly playerAId: string;
  public readonly playerBId: string;

  private readonly tournamentCode: string;
  private readonly gameId: TournamentGameId;
  private readonly plugin: GamePlugin;
  private readonly bestOf: TournamentBestOf;
  private readonly winsNeeded: number;
  private readonly turnTimerSec: TurnTimerOption;
  private readonly gameConfig: unknown;
  private readonly disconnectForfeitMs: number;
  private readonly nextGameDelayMs: number;
  private readonly seriesCompleteDelayMs: number;
  private readonly getPlayerMeta: (playerId: string) => TournamentMatchPlayerMeta;
  private readonly onEmitNotice: (type: NoticeSeverity, messageUk: string) => void;
  private readonly onStateChanged: () => void;
  private readonly onSeriesCompleted: (outcome: TournamentMatchOutcome) => void;

  private readonly roomMatch: RoomMatch;
  private scoreA = 0;
  private scoreB = 0;
  private gameNumber = 1;
  private completed = false;
  private nextGameTimer: ReturnType<typeof setTimeout> | null = null;
  private seriesCompleteTimer: ReturnType<typeof setTimeout> | null = null;
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private disconnectDeadlineMs: number | null = null;
  private disconnectedPlayerId: string | null = null;

  public constructor(options: TournamentMatchRunnerOptions) {
    this.tournamentCode = options.tournamentCode;
    this.matchId = options.matchId;
    this.gameId = options.gameId;
    this.plugin = options.plugin;
    this.bestOf = options.bestOf;
    this.winsNeeded = Math.ceil(options.bestOf / 2);
    this.turnTimerSec = options.turnTimerSec;
    this.gameConfig = options.gameConfig;
    this.playerAId = options.playerAId;
    this.playerBId = options.playerBId;
    this.disconnectForfeitMs = options.disconnectForfeitMs ?? DEFAULT_DISCONNECT_FORFEIT_MS;
    this.nextGameDelayMs = options.nextGameDelayMs ?? DEFAULT_NEXT_GAME_DELAY_MS;
    this.seriesCompleteDelayMs =
      options.seriesCompleteDelayMs ?? DEFAULT_SERIES_COMPLETE_DELAY_MS;
    this.getPlayerMeta = options.getPlayerMeta;
    this.onEmitNotice = options.onEmitNotice;
    this.onStateChanged = options.onStateChanged;
    this.onSeriesCompleted = options.onSeriesCompleted;

    this.roomMatch = new RoomMatch({
      plugin: this.plugin,
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.gameConfig,
      callbacks: {
        emitNotice: (type, messageUk) => this.onEmitNotice(type, messageUk),
        onStateChanged: () => this.onStateChanged(),
        onMatchFinished: (result) => this.handleSingleGameFinished(result),
      },
    });
  }

  public getScoreA(): number {
    return this.scoreA;
  }

  public getScoreB(): number {
    return this.scoreB;
  }

  public getGameNumber(): number {
    return this.gameNumber;
  }

  public getDisconnectDeadlineMs(): number | null {
    return this.disconnectDeadlineMs;
  }

  public getDisconnectedPlayerId(): string | null {
    return this.disconnectedPlayerId;
  }

  public start(): void {
    this.startCurrentGame();
    this.syncConnections();
  }

  public applyMove(playerId: string, move: unknown): RoomActionResult {
    return this.roomMatch.applyMove(playerId, move);
  }

  public resign(playerId: string): RoomActionResult {
    const meta = this.getPlayerMeta(playerId);
    const metaA = this.getPlayerMeta(this.playerAId);
    const metaB = this.getPlayerMeta(this.playerBId);
    const seatedPlayers: PlayerInfo[] = [
      { id: metaA.id, nickname: metaA.nickname, avatarSeed: metaA.avatarSeed },
      { id: metaB.id, nickname: metaB.nickname, avatarSeed: metaB.avatarSeed },
    ];
    return this.roomMatch.resign(playerId, meta.nickname, seatedPlayers);
  }

  public offerDraw(playerId: string): RoomActionResult {
    const meta = this.getPlayerMeta(playerId);
    return this.roomMatch.offerDraw(playerId, meta.nickname, 2);
  }

  public respondDraw(playerId: string, accept: boolean): RoomActionResult {
    const meta = this.getPlayerMeta(playerId);
    return this.roomMatch.respondDraw(playerId, meta.nickname, accept);
  }

  public syncConnections(): void {
    if (this.completed) {
      return;
    }
    const metaA = this.getPlayerMeta(this.playerAId);
    const metaB = this.getPlayerMeta(this.playerBId);

    if (metaA.isConnected && metaB.isConnected) {
      if (this.disconnectTimer !== null) {
        this.clearDisconnectTimer();
        this.onStateChanged();
      }
      return;
    }

    const offlineId = !metaA.isConnected && metaB.isConnected
      ? this.playerAId
      : metaA.isConnected && !metaB.isConnected
        ? this.playerBId
        : null;

    if (this.disconnectTimer !== null && this.disconnectedPlayerId === offlineId) {
      return;
    }

    this.clearDisconnectTimer();
    this.disconnectedPlayerId = offlineId;
    this.disconnectDeadlineMs = Date.now() + this.disconnectForfeitMs;
    this.disconnectTimer = setTimeout(() => {
      this.handleDisconnectTimeout();
    }, this.disconnectForfeitMs);
    this.onStateChanged();
  }

  public buildRoomStateView(
    viewerId: string,
    viewerIsHost: boolean,
    hostId: string,
  ): RoomStateView {
    const isPlayerInMatch = viewerId === this.playerAId || viewerId === this.playerBId;
    const effectiveRole: ParticipantRole = isPlayerInMatch ? 'player' : 'spectator';
    const [firstId, secondId] = this.getOrderedSeatIds();
    const firstMeta = this.getPlayerMeta(firstId);
    const secondMeta = this.getPlayerMeta(secondId);

    const participants: ParticipantView[] = [
      {
        id: firstMeta.id,
        nickname: firstMeta.nickname,
        avatarSeed: firstMeta.avatarSeed,
        avatarUrl: firstMeta.avatarUrl,
        role: 'player',
        isHost: firstMeta.id === hostId,
        isConnected: firstMeta.isConnected,
        seatIndex: 0,
        wins: firstMeta.id === this.playerAId ? this.scoreA : this.scoreB,
      },
      {
        id: secondMeta.id,
        nickname: secondMeta.nickname,
        avatarSeed: secondMeta.avatarSeed,
        avatarUrl: secondMeta.avatarUrl,
        role: 'player',
        isHost: secondMeta.id === hostId,
        isConnected: secondMeta.isConnected,
        seatIndex: 1,
        wins: secondMeta.id === this.playerAId ? this.scoreA : this.scoreB,
      },
    ];

    return {
      code: this.tournamentCode,
      gameId: this.gameId,
      status: this.roomMatch.getStatus(),
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.plugin.sanitizeConfigForClient
        ? this.plugin.sanitizeConfigForClient(this.gameConfig)
        : this.gameConfig,
      isPublic: false,
      isPaused: this.roomMatch.getIsPaused(),
      hostId,
      me: {
        id: viewerId,
        role: effectiveRole,
        isHost: viewerIsHost,
      },
      participants,
      timer: this.roomMatch.getTimerView(),
      gameView: this.roomMatch.getGameView(viewerId, effectiveRole),
      result: this.roomMatch.getResult(),
      drawOffer: this.roomMatch.getDrawOfferView(),
      rematchOffer: null,
    };
  }

  public dispose(): void {
    this.completed = true;
    this.clearNextGameTimer();
    this.clearSeriesCompleteTimer();
    this.clearDisconnectTimer();
    this.roomMatch.dispose();
  }

  private getOrderedSeatIds(): [string, string] {
    return this.gameNumber % 2 === 1
      ? [this.playerAId, this.playerBId]
      : [this.playerBId, this.playerAId];
  }

  private startCurrentGame(): void {
    if (this.completed) {
      return;
    }
    const [firstId, secondId] = this.getOrderedSeatIds();
    const first = this.getPlayerMeta(firstId);
    const second = this.getPlayerMeta(secondId);
    const players: PlayerInfo[] = [
      { id: first.id, nickname: first.nickname, avatarSeed: first.avatarSeed },
      { id: second.id, nickname: second.nickname, avatarSeed: second.avatarSeed },
    ];

    if (this.roomMatch.getStatus() !== 'lobby') {
      this.roomMatch.restart(players);
    }
    this.roomMatch.start(players);
    this.onStateChanged();
  }

  private handleSingleGameFinished(result: GameResult): void {
    if (this.completed) {
      return;
    }

    if (result.status === 'draw' || !result.winnerId) {
      this.onEmitNotice('info', 'Нічия! Перегравання партії зі зміною першого ходу…');
      this.scheduleNextGame();
      return;
    }

    if (result.winnerId === this.playerAId) {
      this.scoreA += 1;
    } else if (result.winnerId === this.playerBId) {
      this.scoreB += 1;
    }

    if (this.scoreA >= this.winsNeeded || this.scoreB >= this.winsNeeded) {
      const winnerId = this.scoreA >= this.winsNeeded ? this.playerAId : this.playerBId;
      const outcome: TournamentMatchOutcome = {
        winnerId,
        winReasonUk:
          this.bestOf > 1
            ? `Перемога в серії (${this.scoreA}:${this.scoreB})`
            : result.reasonUk,
        isForfeit: false,
      };
      if (this.seriesCompleteDelayMs > 0) {
        const winnerMeta = this.getPlayerMeta(winnerId);
        this.onEmitNotice(
          'info',
          `${winnerMeta.nickname} перемагає в матчі! Перехід далі за мить…`,
        );
        this.onStateChanged();
        this.scheduleSeriesComplete(outcome);
      } else {
        this.finishSeries(outcome);
      }
      return;
    }

    const winnerMeta = this.getPlayerMeta(result.winnerId);
    this.onEmitNotice(
      'info',
      `${winnerMeta.nickname} бере партію (${this.scoreA}:${this.scoreB}). Наступна партія за мить…`,
    );
    this.scheduleNextGame();
  }

  private scheduleNextGame(): void {
    this.clearNextGameTimer();
    this.nextGameTimer = setTimeout(() => {
      this.nextGameTimer = null;
      if (this.completed) {
        return;
      }
      this.gameNumber += 1;
      this.startCurrentGame();
    }, this.nextGameDelayMs);
  }

  private handleDisconnectTimeout(): void {
    this.disconnectTimer = null;
    this.disconnectDeadlineMs = null;
    if (this.completed) {
      return;
    }

    const metaA = this.getPlayerMeta(this.playerAId);
    const metaB = this.getPlayerMeta(this.playerBId);

    if (metaA.isConnected && metaB.isConnected) {
      this.disconnectedPlayerId = null;
      this.onStateChanged();
      return;
    }

    if (!metaA.isConnected && metaB.isConnected) {
      this.finishSeries({
        winnerId: this.playerBId,
        winReasonUk: `Технічна перемога (${metaA.nickname} не повернувся вчасно)`,
        isForfeit: true,
      });
      return;
    }

    if (metaA.isConnected && !metaB.isConnected) {
      this.finishSeries({
        winnerId: this.playerAId,
        winReasonUk: `Технічна перемога (${metaB.nickname} не повернувся вчасно)`,
        isForfeit: true,
      });
      return;
    }

    this.finishSeries({
      winnerId: null,
      winReasonUk: 'Обидва гравці втратили зʼєднання',
      isForfeit: true,
    });
  }

  private scheduleSeriesComplete(outcome: TournamentMatchOutcome): void {
    this.clearSeriesCompleteTimer();
    this.seriesCompleteTimer = setTimeout(() => {
      this.seriesCompleteTimer = null;
      this.finishSeries(outcome);
    }, this.seriesCompleteDelayMs);
  }

  private finishSeries(outcome: TournamentMatchOutcome): void {
    if (this.completed) {
      return;
    }
    this.completed = true;
    this.clearNextGameTimer();
    this.clearSeriesCompleteTimer();
    this.clearDisconnectTimer();
    this.roomMatch.dispose();
    this.onSeriesCompleted(outcome);
  }

  private clearNextGameTimer(): void {
    if (this.nextGameTimer !== null) {
      clearTimeout(this.nextGameTimer);
      this.nextGameTimer = null;
    }
  }

  private clearSeriesCompleteTimer(): void {
    if (this.seriesCompleteTimer !== null) {
      clearTimeout(this.seriesCompleteTimer);
      this.seriesCompleteTimer = null;
    }
  }

  private clearDisconnectTimer(): void {
    if (this.disconnectTimer !== null) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
    this.disconnectDeadlineMs = null;
    this.disconnectedPlayerId = null;
  }
}
