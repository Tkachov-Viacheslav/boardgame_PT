import {
  getAudioContext,
  scheduleNoiseBurst,
  scheduleTone,
} from '@/lib/audioEngine';

export const MUTED_STORAGE_KEY = 'boardgame_muted';

type MuteListener = (isMuted: boolean) => void;
const muteListeners = new Set<MuteListener>();

export function getIsMuted(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return window.localStorage.getItem(MUTED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setIsMuted(muted: boolean): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(MUTED_STORAGE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ігноруємо обмеження приватного режиму браузера
  }
  muteListeners.forEach((listener) => listener(muted));
}

export function toggleMuted(): boolean {
  const next = !getIsMuted();
  setIsMuted(next);
  return next;
}

export function subscribeMuted(listener: MuteListener): () => void {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}

function withActiveAudio(run: (ctx: AudioContext, now: number) => void): void {
  if (getIsMuted()) {
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  try {
    run(ctx, ctx.currentTime);
  } catch {
    // Безпечно ігноруємо помилки аудіовиводу
  }
}

export function playWoodMove(): void {
  withActiveAudio((ctx, now) => {
    scheduleTone(ctx, {
      type: 'triangle',
      startFreq: 215,
      endFreq: 118,
      startTime: now,
      duration: 0.075,
      gain: 0.22,
    });
    scheduleNoiseBurst(ctx, {
      startTime: now,
      duration: 0.045,
      filterFreq: 780,
      q: 2.4,
      gain: 0.12,
    });
  });
}

export function playWoodCapture(): void {
  withActiveAudio((ctx, now) => {
    [0, 0.058].forEach((offset, idx) => {
      const t = now + offset;
      scheduleTone(ctx, {
        type: 'triangle',
        startFreq: idx === 0 ? 250 : 195,
        endFreq: idx === 0 ? 135 : 105,
        startTime: t,
        duration: 0.085,
        gain: idx === 0 ? 0.2 : 0.26,
      });
      scheduleNoiseBurst(ctx, {
        startTime: t,
        duration: 0.05,
        filterFreq: idx === 0 ? 920 : 680,
        q: 2.2,
        gain: 0.14,
      });
    });
  });
}

export function playCardFlip(): void {
  withActiveAudio((ctx, now) => {
    scheduleNoiseBurst(ctx, {
      startTime: now,
      duration: 0.095,
      filterFreq: 2100,
      filterEndFreq: 880,
      q: 1.4,
      gain: 0.14,
    });
    scheduleTone(ctx, {
      type: 'sine',
      startFreq: 420,
      endFreq: 260,
      startTime: now + 0.015,
      duration: 0.045,
      gain: 0.06,
    });
  });
}

export function playYourTurnChime(): void {
  withActiveAudio((ctx, now) => {
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      scheduleTone(ctx, {
        type: 'sine',
        startFreq: freq,
        startTime: now + idx * 0.11,
        duration: 0.34,
        gain: 0.14,
      });
    });
  });
}

export function playReactionPop(): void {
  withActiveAudio((ctx, now) => {
    scheduleTone(ctx, {
      type: 'sine',
      startFreq: 380,
      endFreq: 720,
      startTime: now,
      duration: 0.085,
      gain: 0.13,
    });
  });
}

export function playGameEndFanfare(): void {
  withActiveAudio((ctx, now) => {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      scheduleTone(ctx, {
        type: 'triangle',
        startFreq: freq,
        startTime: now + idx * 0.095,
        duration: idx === chord.length - 1 ? 0.55 : 0.32,
        gain: 0.14,
      });
    });
  });
}
