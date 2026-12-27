import type {
  BotDifficulty,
  DrawOfferView,
  GamePlugin,
  GameResult,
  NoticeSeverity,
  ParticipantRole,
  PlayerInfo,
  RematchOfferView,
  RoomStatus,
  RoomTimerView,
  TurnTimerOption,
} from '@boardgame/shared';
import { errorResult, okResult, type RoomActionResult } from './room-types';
import { TurnTimer } from './turn-timer';

export interface RoomMatchCallbacks {
  emitNotice: (type: NoticeSeverity, messageUk: string) => void;
  onStateChanged: () => void;
  onGameStateTransition?: (previousState: unknown, nextState: unknown) => void;
  onTransitionResumed?: () => void;
  onMatchFinished?: (result: GameResult) => void;
}

interface DrawOfferInternal {
  fromPlayerId: string;
  fromNickname: string;
  acceptedByIds: Set<string>;
  requiredCount: number;
}

export class RoomMatch {
  private plugin: GamePlugin;
  private turnTimerSec: TurnTimerOption;
  private gameConfig: unknown;
  private readonly callbacks: RoomMatchCallbacks;
  private readonly turnTimer: TurnTimer;

  private status: RoomStatus = 'lobby';
  private isPaused = false;
  private gameState: unknown = null;
  private result: GameResult | null = null;
  private drawOffer: DrawOfferInternal | null = null;
  private isTransitionPaused = false;
  private transitionTimeout: ReturnType<typeof setTimeout> | null = null;
  private rematchOffer: DrawOfferInternal | null = null;
  private consecutiveTimerFailures = 0;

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

  public getIsTransitionPaused(): boolean {
    return this.isTransitionPaused;
  }

  public getGameState(): unknown {
    return this.gameState;
  }

  public getPlugin(): GamePlugin {
    return this.plugin;
  }

  public supportsMidGameJoin(): boolean {
    return Boolean(this.plugin.handlePlayerAdded);
  }

  public getResult(): GameResult | null {
    return this.result;
  }

  public getDrawOfferView(): DrawOfferView | null {
    if (!this.drawOffer) return null;
    return {
      fromPlayerId: this.drawOffer.fromPlayerId,
      fromNickname: this.drawOffer.fromNickname,
      acceptedByIds: Array.from(this.drawOffer.acceptedByIds),
      requiredCount: this.drawOffer.requiredCount,
    };
  }

  public getRematchOfferView(): RematchOfferView | null {
    if (!this.rematchOffer) return null;
    return {
      fromPlayerId: this.rematchOffer.fromPlayerId,
      fromNickname: this.rematchOffer.fromNickname,
      acceptedByIds: Array.from(this.rematchOffer.acceptedByIds),
      requiredCount: this.rematchOffer.requiredCount,
    };
  }

  public clearRematchOffer(): void {
    this.rematchOffer = null;
  }

  public setGameConfig(nextConfig: unknown): void {
    this.gameConfig = nextConfig;
  }

  public updateSettings(params: {
    plugin?: GamePlugin;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
    noticeUk?: string;
  }): RoomActionResult {
    if (this.status !== 'lobby') {
      return errorResult('INVALID_STATE', 'Налаштування можна змінювати лише у лобі');
    }
    if (params.plugin !== undefined) {
      this.plugin = params.plugin;
    }
    if (params.turnTimerSec !== undefined) {
      this.turnTimerSec = params.turnTimerSec;
    }
    if (params.gameConfig !== undefined) {
      this.gameConfig = params.gameConfig;
    }
    this.callbacks.emitNotice('info', params.noticeUk ?? 'Налаштування кімнати оновлено');
    return okResult();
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
    const minPlayers = this.plugin.getMinPlayers
      ? this.plugin.getMinPlayers(this.gameConfig)
      : this.plugin.meta.minPlayers;
    const { maxPlayers } = this.plugin.meta;
    if (players.length < minPlayers || players.length > maxPlayers) {
      return errorResult(
        'INVALID_PLAYER_COUNT',
        `Для старту потрібно від ${minPlayers} до ${maxPlayers} гравців`,
      );
    }

    this.status = 'playing';
    this.isPaused = false;
    this.drawOffer = null;
    this.rematchOffer = null;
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

    this.drawOffer = null;
    this.applyState(this.plugin.applyMove(this.gameState, playerId, parsed.data));
    return okResult();
  }

  public restart(_players: PlayerInfo[]): RoomActionResult {
    if (this.status === 'lobby') {
      return errorResult('INVALID_STATE', 'Кімната вже перебуває в лобі');
    }

    this.status = 'lobby';
    this.isPaused = false;
    this.drawOffer = null;
    this.rematchOffer = null;
    this.gameState = null;
    this.result = null;
    this.clearTransitionTimeout();
    this.turnTimer.stop();
    this.callbacks.emitNotice('info', 'Кімнату повернуто до лобі');
    return okResult();
  }

  public offerRematch(
    playerId: string,
    nickname: string,
    seatedCount: number,
    autoAcceptIds: readonly string[] = [],
  ): { result: RoomActionResult; readyToStart: boolean } {
    if (this.status !== 'finished') {
      return {
        result: errorResult('INVALID_STATE', 'Реванш доступний лише після завершення партії'),
        readyToStart: false,
      };
    }
    const minPlayers = this.plugin.getMinPlayers
      ? this.plugin.getMinPlayers(this.gameConfig)
      : this.plugin.meta.minPlayers;
    const { maxPlayers } = this.plugin.meta;
    if (seatedCount < minPlayers || seatedCount > maxPlayers) {
      return {
        result: errorResult(
          'INVALID_PLAYER_COUNT',
          `Для старту потрібно від ${minPlayers} до ${maxPlayers} гравців`,
        ),
        readyToStart: false,
      };
    }
    if (this.rematchOffer) {
      return {
        result: errorResult('REMATCH_ALREADY_OFFERED', 'Пропозиція реваншу вже активна'),
        readyToStart: false,
      };
    }
    const acceptedByIds = new Set<string>([playerId, ...autoAcceptIds]);
    if (acceptedByIds.size >= seatedCount) {
      return { result: okResult(), readyToStart: true };
    }
    this.rematchOffer = {
      fromPlayerId: playerId,
      fromNickname: nickname,
      acceptedByIds,
      requiredCount: seatedCount,
    };
    this.callbacks.emitNotice('info', `${nickname} пропонує реванш`);
    return { result: okResult(), readyToStart: false };
  }

  public respondRematch(
    playerId: string,
    nickname: string,
    accept: boolean,
  ): { result: RoomActionResult; readyToStart: boolean } {
    if (this.status !== 'finished' || !this.rematchOffer) {
      return {
        result: errorResult('NO_REMATCH_OFFER', 'Немає активної пропозиції реваншу'),
        readyToStart: false,
      };
    }
    if (!accept) {
      const wasAuthor = this.rematchOffer.fromPlayerId === playerId;
      this.rematchOffer = null;
      this.callbacks.emitNotice(
        'info',
        wasAuthor ? `${nickname} скасував пропозицію реваншу` : `${nickname} відхилив реванш`,
      );
      return { result: okResult(), readyToStart: false };
    }

    this.rematchOffer.acceptedByIds.add(playerId);
    if (this.rematchOffer.acceptedByIds.size >= this.rematchOffer.requiredCount) {
      this.rematchOffer = null;
      return { result: okResult(), readyToStart: true };
    }
    this.callbacks.emitNotice('info', `${nickname} погодився на реванш`);
    return { result: okResult(), readyToStart: false };
  }

  public rematch(players: PlayerInfo[]): RoomActionResult {
    if (this.status !== 'finished') {
      return errorResult('INVALID_STATE', 'Реванш доступний лише після завершення партії');
    }
    const minPlayers = this.plugin.getMinPlayers
      ? this.plugin.getMinPlayers(this.gameConfig)
      : this.plugin.meta.minPlayers;
    const { maxPlayers } = this.plugin.meta;
    if (players.length < minPlayers || players.length > maxPlayers) {
      return errorResult(
        'INVALID_PLAYER_COUNT',
        `Для старту потрібно від ${minPlayers} до ${maxPlayers} гравців`,
      );
    }

    this.status = 'playing';
    this.isPaused = false;
    this.drawOffer = null;
    this.rematchOffer = null;
    this.result = null;
    this.gameState = null;
    this.applyState(this.plugin.createInitialState(players, this.gameConfig));
    this.callbacks.emitNotice('info', 'Реванш! Починаємо нову партію');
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
      if (!this.isTransitionPaused) this.turnTimer.resume();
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
    this.drawOffer = null;
    const outcome = this.plugin.handlePlayerRemoved(this.gameState, playerId);
    this.applyState(outcome.nextState);
    this.callbacks.emitNotice('warning', outcome.noticeUk ?? fallbackNoticeUk);
  }

  public addActivePlayer(player: PlayerInfo, fallbackNoticeUk: string): RoomActionResult {
    if (this.status !== 'playing' || this.gameState === null) {
      return errorResult('INVALID_STATE', 'Партія зараз не активна');
    }
    if (!this.plugin.handlePlayerAdded) {
      return errorResult(
        'CANNOT_ADD_PLAYER_MID_GAME',
        'Не можна додати гравця під час активної партії',
      );
    }
    this.drawOffer = null;
    const outcome = this.plugin.handlePlayerAdded(this.gameState, player);
    this.applyState(outcome.nextState);
    this.callbacks.emitNotice('info', outcome.noticeUk ?? fallbackNoticeUk);
    return okResult();
  }

  public resign(playerId: string, nickname: string, seatedPlayers: PlayerInfo[]): RoomActionResult {
    if (this.status !== 'playing' || this.gameState === null) {
      return errorResult('INVALID_STATE', 'Здатися можна лише під час активної партії');
    }
    this.drawOffer = null;
    if (seatedPlayers.length <= 2) {
      const opponent = seatedPlayers.find((p) => p.id !== playerId);
      const reasonUk = `${nickname} здався`;
      this.status = 'finished';
      this.isPaused = false;
      this.turnTimer.stop();
      this.result = opponent
        ? { status: 'win', winnerId: opponent.id, loserId: playerId, reasonUk }
        : { status: 'win', loserId: playerId, reasonUk };
      this.callbacks.onMatchFinished?.(this.result);
      this.callbacks.emitNotice('warning', reasonUk);
      return okResult();
    }

    const outcome = this.plugin.handlePlayerRemoved(this.gameState, playerId);
    this.applyState(outcome.nextState);
    this.callbacks.emitNotice('warning', `${nickname} здався`);
    return okResult();
  }

  public offerDraw(
    playerId: string,
    nickname: string,
    seatedCount: number,
    seatedBots: ReadonlyArray<{ id: string; nickname: string; difficulty: BotDifficulty }> = [],
  ): RoomActionResult {
    if (this.status !== 'playing' || this.gameState === null) {
      return errorResult('INVALID_STATE', 'Запропонувати нічию можна лише під час партії');
    }
    if (seatedCount < 2) {
      return errorResult('INVALID_PLAYER_COUNT', 'Потрібно щонайменше 2 гравці');
    }
    if (this.drawOffer) {
      return errorResult('DRAW_ALREADY_OFFERED', 'Пропозиція нічиєї вже активна');
    }

    const acceptedByIds = new Set<string>([playerId]);
    for (const bot of seatedBots) {
      if (bot.id === playerId) continue;
      const accepts = this.plugin.evaluateDrawOfferForBot
        ? this.plugin.evaluateDrawOfferForBot(this.gameState, bot.id, bot.difficulty)
        : bot.difficulty !== 'hard';
      if (!accepts) {
        this.callbacks.emitNotice('info', `${bot.nickname} відхилив пропозицію нічиєї`);
        return okResult();
      }
      acceptedByIds.add(bot.id);
    }

    if (acceptedByIds.size >= seatedCount) {
      const reasonUk = 'Нічия за взаємною згодою';
      this.status = 'finished';
      this.isPaused = false;
      this.drawOffer = null;
      this.turnTimer.stop();
      this.result = { status: 'draw', reasonUk };
      this.callbacks.onMatchFinished?.(this.result);
      this.callbacks.emitNotice('info', reasonUk);
      return okResult();
    }

    this.drawOffer = {
      fromPlayerId: playerId,
      fromNickname: nickname,
      acceptedByIds,
      requiredCount: seatedCount,
    };
    this.callbacks.emitNotice('info', `${nickname} пропонує нічию`);
    return okResult();
  }

  public respondDraw(playerId: string, nickname: string, accept: boolean): RoomActionResult {
    if (this.status !== 'playing' || this.gameState === null || !this.drawOffer) {
      return errorResult('NO_DRAW_OFFER', 'Немає активної пропозиції нічиєї');
    }
    if (!accept) {
      this.drawOffer = null;
      this.callbacks.emitNotice('info', `${nickname} відхилив пропозицію нічиєї`);
      return okResult();
    }

    this.drawOffer.acceptedByIds.add(playerId);
    if (this.drawOffer.acceptedByIds.size >= this.drawOffer.requiredCount) {
      const reasonUk = 'Нічия за взаємною згодою';
      this.status = 'finished';
      this.isPaused = false;
      this.drawOffer = null;
      this.turnTimer.stop();
      this.result = { status: 'draw', reasonUk };
      this.callbacks.onMatchFinished?.(this.result);
      this.callbacks.emitNotice('info', reasonUk);
      return okResult();
    }

    this.callbacks.emitNotice('info', `${nickname} погодився на нічию`);
    return okResult();
  }

  public dispose(): void {
    this.clearTransitionTimeout();
    this.turnTimer.dispose();
  }

  private handleTimerExpired(expiredTargetId: string): void {
    if (this.status !== 'playing' || this.isPaused || this.gameState === null) {
      return;
    }
    try {
      const target = this.plugin.getTimerTargetPlayerId(this.gameState) ?? expiredTargetId;
      const outcome = this.plugin.applyTimeoutOrSkip(this.gameState, target);
      this.consecutiveTimerFailures = 0;
      this.applyState(outcome.nextState);
      this.callbacks.emitNotice('warning', outcome.noticeUk);
      this.callbacks.onStateChanged();
    } catch {
      this.consecutiveTimerFailures += 1;
      const maxRetries = 3;
      const targetId = this.plugin.getTimerTargetPlayerId(this.gameState);
      const retryDurationMs = this.resolveTimerDurationMs(this.gameState);
      if (this.consecutiveTimerFailures < maxRetries && retryDurationMs > 0 && targetId) {
        this.turnTimer.start(targetId, retryDurationMs);
      } else {
        this.turnTimer.stop();
        this.isPaused = true;
      }
      this.callbacks.emitNotice(
        'warning',
        this.consecutiveTimerFailures < maxRetries
          ? 'Не вдалося виконати автохід за таймером'
          : 'Таймер зупинено через повторювану помилку автоходу — поставте партію на паузу або перезапустіть її',
      );
      this.callbacks.onStateChanged();
    }
  }

  private resolveTimerDurationMs(state: unknown): number {
    if (this.plugin.getTimerDurationMs) {
      return this.plugin.getTimerDurationMs(this.gameConfig, state, this.turnTimerSec);
    }
    return this.turnTimerSec * 1000;
  }

  private applyState(nextState: unknown): void {
    const previousState = this.gameState;
    const transitionDelayMs = previousState === null
      ? 0
      : this.plugin.getTransitionDelayMs?.(previousState, nextState) ?? 0;
    const preserveTimer =
      previousState !== null &&
      (this.plugin.shouldPreserveTimer?.(previousState, nextState) ?? false);
    this.clearTransitionTimeout();
    this.gameState = nextState;
    this.result = this.plugin.getResult(nextState);
    if (this.result !== null) {
      this.status = 'finished';
      this.isPaused = false;
      this.isTransitionPaused = false;
      this.drawOffer = null;
      this.turnTimer.stop();
      this.callbacks.onMatchFinished?.(this.result);
      return;
    }
    const durationMs = this.resolveTimerDurationMs(nextState);
    if (this.status === 'playing' && durationMs > 0) {
      if (!preserveTimer) {
        const targetId = this.plugin.getTimerTargetPlayerId(nextState);
        this.turnTimer.start(targetId, durationMs);
        if (this.isPaused || transitionDelayMs > 0) {
          this.turnTimer.pause();
        }
      }
      this.isTransitionPaused = transitionDelayMs > 0;
      if (transitionDelayMs > 0) this.scheduleTransitionResume(transitionDelayMs);
    } else if (transitionDelayMs > 0) {
      this.turnTimer.stop();
      this.isTransitionPaused = true;
      this.scheduleTransitionResume(transitionDelayMs);
    } else {
      this.isTransitionPaused = false;
      this.turnTimer.stop();
    }
    this.callbacks.onGameStateTransition?.(previousState, nextState);
  }

  private scheduleTransitionResume(delayMs: number): void {
    this.transitionTimeout = setTimeout(() => {
      this.transitionTimeout = null;
      this.isTransitionPaused = false;
      if (this.status === 'playing' && !this.isPaused) this.turnTimer.resume();
      this.callbacks.onTransitionResumed?.();
      this.callbacks.onStateChanged();
    }, delayMs);
  }

  private clearTransitionTimeout(): void {
    if (this.transitionTimeout !== null) {
      clearTimeout(this.transitionTimeout);
      this.transitionTimeout = null;
    }
    this.isTransitionPaused = false;
  }
}
