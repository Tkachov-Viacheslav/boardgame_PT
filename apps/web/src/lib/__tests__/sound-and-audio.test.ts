import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAudioContext, scheduleNoiseBurst, scheduleTone } from '@/lib/audioEngine';
import {
  MUTED_STORAGE_KEY,
  getIsMuted,
  playCardFlip,
  playDiceRoll,
  playGameEndFanfare,
  playReactionPop,
  playRouletteChip,
  playRouletteResult,
  playRouletteSpin,
  playWoodCapture,
  playWoodMove,
  playYourTurnChime,
  setIsMuted,
  subscribeMuted,
  toggleMuted,
} from '@/lib/sound';

function createFakeAudioContext() {
  const createParam = () => ({
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const osc = {
    type: 'sine',
    frequency: createParam(),
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const gain = {
    gain: createParam(),
    connect: vi.fn(),
  };
  const filter = {
    type: 'bandpass',
    frequency: createParam(),
    Q: createParam(),
    connect: vi.fn(),
  };
  const src = {
    buffer: null as unknown,
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const resume = vi.fn().mockResolvedValue(undefined);
  const ctx = {
    state: 'suspended',
    sampleRate: 8000,
    currentTime: 1,
    destination: {},
    resume,
    createOscillator: vi.fn(() => osc),
    createGain: vi.fn(() => gain),
    createBiquadFilter: vi.fn(() => filter),
    createBufferSource: vi.fn(() => src),
    createBuffer: vi.fn((_c: number, len: number, sr: number) => ({
      sampleRate: sr,
      getChannelData: () => new Float32Array(len),
    })),
  };
  return { ctx, osc, gain, filter, src, resume };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('audioEngine & sound effects', () => {
  it('manages mute state, subscribers, and plays every sound effect via AudioContext', () => {
    // SSR safe
    expect(getIsMuted()).toBe(false);
    expect(getAudioContext()).toBeNull();

    const store = new Map<string, string>();
    const { ctx, resume } = createFakeAudioContext();
    const listeners: Array<() => void> = [];

    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      addEventListener: (_: string, fn: () => void) => listeners.push(fn),
      AudioContext: vi.fn(function () {
        return ctx;
      }),
    });

    const muteListener = vi.fn();
    const unsub = subscribeMuted(muteListener);
    expect(toggleMuted()).toBe(true);
    expect(store.get(MUTED_STORAGE_KEY)).toBe('true');
    expect(muteListener).toHaveBeenCalledWith(true);

    // Muted -> no audio nodes created
    playWoodMove();
    expect(ctx.createOscillator).not.toHaveBeenCalled();

    // Unmute -> all sound effects run cleanly
    setIsMuted(false);
    unsub();

    playWoodMove();
    playWoodCapture();
    playCardFlip();
    playYourTurnChime();
    playReactionPop();
    playRouletteChip();
    playRouletteSpin();
    playRouletteResult(true);
    playRouletteResult(false);
    playDiceRoll();
    playGameEndFanfare();

    expect(ctx.createOscillator).toHaveBeenCalled();
    expect(ctx.createBufferSource).toHaveBeenCalled();
    expect(resume).toHaveBeenCalled();

    // Trigger autoplay unlock handler
    listeners[0]?.();
    expect(resume).toHaveBeenCalled();

    // Direct scheduleTone & scheduleNoiseBurst with end frequencies
    scheduleTone(ctx as unknown as AudioContext, {
      type: 'sine',
      startFreq: 440,
      endFreq: 220,
      startTime: 0,
      duration: 0.1,
      gain: 0.2,
    });
    scheduleNoiseBurst(ctx as unknown as AudioContext, {
      startTime: 0,
      duration: 0.1,
      filterFreq: 1000,
      filterEndFreq: 500,
      q: 1,
      gain: 0.1,
    });
  });
});
