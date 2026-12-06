import type {
  GamePlugin,
  GameResult,
  NoticeSeverity,
  ParticipantRole,
  PlayerInfo,
  RoomStatus,
  RoomTimerView,
  TurnTimerOption,
} from '@boardgame/shared';
import { errorResult, okResult, type RoomActionResult } from './room-types';
import { TurnTimer } from './turn-timer';

export interface RoomMatchCallbacks {
  emitNotice: (type: NoticeSeverity, messageUk: string) => void;
  onStateChanged: () => void;
}

export class RoomMatch {
  private readonly plugin: GamePlugin;
  private readonly turnTimerSec: TurnTimerOption;
  private readonly gameConfig: unknown;
  private readonly callbacks: RoomMatchCallbacks;
  private readonly turnTimer: TurnTimer;

  private status: RoomStatus = 'lobby';
  private isPaused = false;
  private gameState: unknown = null;
  private result: GameResult | null = null;

  public constructor(params: {
    plugin: GamePlugin;
    turnTimerSec: TurnTimerOption;
    gameConfig: unknown;
    callbacks: RoomMatchCallbacks;
  }) {
    this.plugin = params.plugin;
    this.turnTimerSec = params.turnTimerSec;
    this.gameConfig = params.gameConfig;
    this.callbacks = params.callbacks;
    this.turnTimer = new TurnTimer({
      onExpire: (targetId) => this.handleTimerExpired(targetId),
    });
  }

  public getStatus(): RoomStatus {
    return this.status;
  }

  public getIsPaused(): boolean {
    return this.isPaused;
  }

  public getResult(): GameResult | null {
    return this.result;
  }

  public getTimerView(): RoomTimerView {
    return this.turnTimer.getView();
  }

  public getGameView(viewerId: string, role: ParticipantRole): unknown {
    if (this.gameState === null) {
      return null;
    }
    return this.plugin.getView(this.gameState, viewerId, role);
  }

  public start(players: PlayerInfo[]): RoomActionResult {
    if (this.status !== 'lobby') {
      return errorResult('INVALID_STATE', 'Партія вже триває або завершена');
    }
    const { minPlayers, maxPlayers } = this.plugin.meta;
    if (players.length < minPlayers || players.length > maxPlayers) {
      return errorResult(
        'INVALID_PLAYER_COUNT',
        `Для старту потрібно від ${minPlayers} до ${maxPlayers} гравців`,
      );
    }

    this.status = 'playing';
    this.isPaused = false;
    this.applyState(this.plugin.createInitialState(players, this.gameConfig));
    return okResult();
  }

  public applyMove(playerId: string, rawMove: unknown): RoomActionResult {
    if (this.status !== 'playing' || this.gameState === null) {
      return errorResult('GAME_NOT_ACTIVE', 'Партія зараз не активна');
    }
    if (this.isPaused) {
      return errorResult('GAME_PAUSED', 'Гра зараз на паузі');
    }

    const parsed = this.plugin.moveSchema.safeParse(rawMove);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Некоректний формат ходу';
      return errorResult('INVALID_MOVE_PAYLOAD', msg);
    }

    const validation = this.plugin.validateMove(this.gameState, playerId, parsed.data);
    if (!validation.valid) {
      return errorResult('ILLEGAL_MOVE', validation.reasonUk);
    }

    this.applyState(this.plugin.applyMove(this.gameState, playerId, parsed.data));
    return okResult();
  }

  public restart(players: PlayerInfo[]): RoomActionResult {
    if (this.status === 'lobby') {
      return errorResult('INVALID_STATE', 'Гра ще не розпочалася');
    }

    this.isPaused = false;
    const { minPlayers, maxPlayers } = this.plugin.meta;
    if (players.length >= minPlayers && players.length <= maxPlayers) {
      this.status = 'playing';
      this.applyState(this.plugin.createInitialState(players, this.gameConfig));
      this.callbacks.emitNotice('info', 'Розпочато нову партію');
    } else {
      this.status = 'lobby';
      this.gameState = null;
      this.result = null;
      this.turnTimer.stop();
      this.callbacks.emitNotice('info', 'Кімнату повернуто до лобі: недостатньо гравців');
    }
    return okResult();
  }

  public togglePause(): RoomActionResult {
    if (this.status !== 'playing') {
      return errorResult('INVALID_STATE', 'Пауза доступна лише під час активної партії');
    }

    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      this.turnTimer.pause();
      this.callbacks.emitNotice('info', 'Гру поставлено на паузу');
    } else {
      this.turnTimer.resume();
      this.callbacks.emitNotice('info', 'Гру продовжено');
    }
    return okResult();
  }

  public forceSkip(): RoomActionResult {
    if (this.status !== 'playing' || this.gameState === null) {
      return errorResult('INVALID_STATE', 'Пропуск ходу доступний лише під час активної партії');
    }
    const target = this.plugin.getTimerTargetPlayerId(this.gameState);
    if (!target) {
      return errorResult('NO_ACTIVE_TARGET', 'Зараз немає активного гравця для пропуску ходу');
    }

    const outcome = this.plugin.applyTimeoutOrSkip(this.gameState, target);
    this.applyState(outcome.nextState);
    this.callbacks.emitNotice('warning', outcome.noticeUk);
    return okResult();
  }

  public removeActivePlayer(playerId: string, fallbackNoticeUk: string): void {
    if (this.status !== 'playing' || this.gameState === null) {
      return;
    }
    const outcome = this.plugin.handlePlayerRemoved(this.gameState, playerId);
    this.applyState(outcome.nextState);
    this.callbacks.emitNotice('warning', outcome.noticeUk ?? fallbackNoticeUk);
  }

  public dispose(): void {
    this.turnTimer.dispose();
  }

  private handleTimerExpired(expiredTargetId: string): void {
    if (this.status !== 'playing' || this.isPaused || this.gameState === null) {
      return;
    }
    const target = this.plugin.getTimerTargetPlayerId(this.gameState) ?? expiredTargetId;
    const outcome = this.plugin.applyTimeoutOrSkip(this.gameState, target);
    this.applyState(outcome.nextState);
    this.callbacks.emitNotice('warning', outcome.noticeUk);
    this.callbacks.onStateChanged();
  }

  private applyState(nextState: unknown): void {
    this.gameState = nextState;
    this.result = this.plugin.getResult(nextState);
    if (this.result !== null) {
      this.status = 'finished';
      this.isPaused = false;
      this.turnTimer.stop();
      return;
    }
    if (this.status === 'playing' && this.turnTimerSec > 0) {
      const targetId = this.plugin.getTimerTargetPlayerId(nextState);
      this.turnTimer.start(targetId, this.turnTimerSec * 1000);
      if (this.isPaused) {
        this.turnTimer.pause();
      }
    } else {
      this.turnTimer.stop();
    }
  }
}
