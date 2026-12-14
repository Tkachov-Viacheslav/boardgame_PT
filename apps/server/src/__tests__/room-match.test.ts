import { afterEach, describe, expect, it, vi } from 'vitest';
import { roulettePlugin } from '@boardgame/shared';
import { RoomMatch } from '../room-match';

const soloPlayer = { id: 'solo', nickname: 'Гравець', avatarSeed: 'solo' };

describe('RoomMatch roulette spin timer', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('keeps the next turn timer paused while the wheel spins', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const match = new RoomMatch({
      plugin: roulettePlugin,
      turnTimerSec: 30,
      gameConfig: { rounds: 5 },
      callbacks: { emitNotice: vi.fn(), onStateChanged: vi.fn() },
    });
    match.start([soloPlayer]);

    expect(match.applyMove('solo', { type: 'skip' }).ok).toBe(true);
    expect(match.getTimerView()).toMatchObject({ enabled: true, paused: true, remainingMs: 30_000 });

    vi.advanceTimersByTime(2_999);
    expect(match.getTimerView().paused).toBe(true);
    vi.advanceTimersByTime(1);
    expect(match.getTimerView()).toMatchObject({ enabled: true, paused: false, remainingMs: 30_000 });
    match.dispose();
  });

  it('keeps the timer paused if the host pauses during the spin', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const match = new RoomMatch({
      plugin: roulettePlugin,
      turnTimerSec: 30,
      gameConfig: { rounds: 5 },
      callbacks: { emitNotice: vi.fn(), onStateChanged: vi.fn() },
    });
    match.start([soloPlayer]);
    match.applyMove('solo', { type: 'skip' });
    match.togglePause();
    vi.advanceTimersByTime(3_000);

    expect(match.getTimerView().paused).toBe(true);
    match.togglePause();
    expect(match.getTimerView().paused).toBe(false);
    match.dispose();
  });
});
