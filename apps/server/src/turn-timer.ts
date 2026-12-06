import type { RoomTimerView } from '@boardgame/shared';

export interface TurnTimerOptions {
  onExpire: (targetPlayerId: string) => void;
}

export class TurnTimer {
  private readonly onExpire: (targetPlayerId: string) => void;
  private enabled = false;
  private durationMs = 0;
  private remainingMs = 0;
  private endsAtMs: number | null = null;
  private paused = false;
  private targetPlayerId: string | null = null;
  private timeoutHandle: ReturnType<typeof setTimeout> | null = null;

  public constructor(options: TurnTimerOptions) {
    this.onExpire = options.onExpire;
  }

  public start(targetPlayerId: string | null, durationMs: number): void {
    this.clearHandle();

    if (durationMs <= 0 || targetPlayerId === null) {
      this.resetFields();
      return;
    }

    const nowMs = Date.now();
    this.enabled = true;
    this.durationMs = durationMs;
    this.remainingMs = durationMs;
    this.endsAtMs = nowMs + durationMs;
    this.paused = false;
    this.targetPlayerId = targetPlayerId;
    this.scheduleExpiry(durationMs);
  }

  public pause(): void {
    if (!this.enabled || this.paused || this.targetPlayerId === null) {
      return;
    }

    this.clearHandle();
    const nowMs = Date.now();
    this.remainingMs =
      this.endsAtMs !== null ? Math.max(0, this.endsAtMs - nowMs) : this.remainingMs;
    this.endsAtMs = null;
    this.paused = true;
  }

  public resume(): void {
    if (!this.enabled || !this.paused || this.targetPlayerId === null) {
      return;
    }

    const nowMs = Date.now();
    const delayMs = Math.max(0, this.remainingMs);
    this.paused = false;
    this.remainingMs = delayMs;
    this.endsAtMs = nowMs + delayMs;
    this.scheduleExpiry(delayMs);
  }

  public stop(): void {
    this.clearHandle();
    this.resetFields();
  }

  public getView(nowMs: number = Date.now()): RoomTimerView {
    if (!this.enabled || this.targetPlayerId === null) {
      return {
        enabled: false,
        durationMs: 0,
        remainingMs: 0,
        endsAtServerMs: null,
        paused: false,
        targetPlayerId: null,
        serverNowMs: nowMs,
      };
    }

    const remainingMs = this.paused
      ? this.remainingMs
      : Math.max(0, (this.endsAtMs ?? nowMs) - nowMs);

    return {
      enabled: true,
      durationMs: this.durationMs,
      remainingMs,
      endsAtServerMs: this.paused ? null : this.endsAtMs,
      paused: this.paused,
      targetPlayerId: this.targetPlayerId,
      serverNowMs: nowMs,
    };
  }

  public dispose(): void {
    this.stop();
  }

  private scheduleExpiry(delayMs: number): void {
    this.timeoutHandle = setTimeout(() => {
      this.handleExpired();
    }, delayMs);
  }

  private handleExpired(): void {
    const expiredTarget = this.targetPlayerId;
    this.clearHandle();
    this.resetFields();

    if (expiredTarget !== null) {
      this.onExpire(expiredTarget);
    }
  }

  private clearHandle(): void {
    if (this.timeoutHandle !== null) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
  }

  private resetFields(): void {
    this.enabled = false;
    this.durationMs = 0;
    this.remainingMs = 0;
    this.endsAtMs = null;
    this.paused = false;
    this.targetPlayerId = null;
  }
}
