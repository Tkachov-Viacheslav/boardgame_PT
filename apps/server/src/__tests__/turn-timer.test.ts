import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TurnTimer } from '../turn-timer';

describe('TurnTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts countdown, exposes serverNowMs, and fires onExpire when time elapses', () => {
    const onExpire = vi.fn();
    const timer = new TurnTimer({ onExpire });

    const startMs = Date.now();
    timer.start('player-1', 30_000);

    const initialView = timer.getView();
    expect(initialView).toEqual({
      enabled: true,
      durationMs: 30_000,
      remainingMs: 30_000,
      endsAtServerMs: startMs + 30_000,
      paused: false,
      targetPlayerId: 'player-1',
      serverNowMs: startMs,
    });

    vi.advanceTimersByTime(12_000);
    const midView = timer.getView();
    expect(midView.remainingMs).toBe(18_000);
    expect(midView.serverNowMs).toBe(startMs + 12_000);
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(18_000);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(onExpire).toHaveBeenCalledWith('player-1');

    timer.dispose();
  });

  it('stays disabled when durationMs is 0 or targetPlayerId is null', () => {
    const onExpire = vi.fn();
    const timer = new TurnTimer({ onExpire });

    timer.start('player-1', 0);
    expect(timer.getView().enabled).toBe(false);
    expect(timer.getView().endsAtServerMs).toBeNull();

    timer.start(null, 30_000);
    expect(timer.getView().enabled).toBe(false);
    expect(timer.getView().targetPlayerId).toBeNull();

    vi.advanceTimersByTime(60_000);
    expect(onExpire).not.toHaveBeenCalled();
    timer.dispose();
  });

  it('freezes exact remainingMs on pause and fires after remaining time on resume', () => {
    const onExpire = vi.fn();
    const timer = new TurnTimer({ onExpire });

    timer.start('player-1', 30_000);
    vi.advanceTimersByTime(11_250);
    timer.pause();

    const pausedView = timer.getView();
    expect(pausedView.enabled).toBe(true);
    expect(pausedView.paused).toBe(true);
    expect(pausedView.endsAtServerMs).toBeNull();
    expect(pausedView.remainingMs).toBe(18_750);

    // Passing long wall-clock time while paused must not trigger expiry or reduce remainingMs
    vi.advanceTimersByTime(120_000);
    expect(onExpire).not.toHaveBeenCalled();
    expect(timer.getView().remainingMs).toBe(18_750);

    const resumedAt = Date.now();
    timer.resume();
    const resumedView = timer.getView();
    expect(resumedView.paused).toBe(false);
    expect(resumedView.endsAtServerMs).toBe(resumedAt + 18_750);

    vi.advanceTimersByTime(18_749);
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(onExpire).toHaveBeenCalledWith('player-1');

    timer.dispose();
  });

  it('stops and resets cleanly without firing expiry', () => {
    const onExpire = vi.fn();
    const timer = new TurnTimer({ onExpire });

    timer.start('player-1', 10_000);
    vi.advanceTimersByTime(5_000);
    timer.stop();

    const view = timer.getView();
    expect(view.enabled).toBe(false);
    expect(view.remainingMs).toBe(0);
    expect(view.endsAtServerMs).toBeNull();
    expect(view.targetPlayerId).toBeNull();

    vi.advanceTimersByTime(20_000);
    expect(onExpire).not.toHaveBeenCalled();
    timer.dispose();
  });
});
