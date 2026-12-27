import { getAudioContext, scheduleTone } from '@/lib/audioEngine';
import { getIsMuted } from '@/lib/sound';

function withAudio(run: (ctx: AudioContext, now: number) => void): void {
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

/** Тихий дзвіночок при натисканні на картку гри. */
export function playSleighBell(): void {
  withAudio((ctx, now) => {
    [2093, 2637].forEach((freq, idx) => {
      scheduleTone(ctx, {
        type: 'sine',
        startFreq: freq,
        startTime: now + idx * 0.045,
        duration: 0.3,
        gain: 0.045,
      });
    });
  });
}

interface MelodyNote {
  freq: number;
  beats: number;
}

const BEAT_SEC = 0.22;

/** «We Wish You a Merry Christmas, and a Happy New Year!» у C major. */
const G4 = 392.0;
const A4 = 440.0;
const B4 = 493.88;
const C5 = 523.25;
const D5 = 587.33;

const MERRY_CHRISTMAS_MELODY: readonly MelodyNote[] = [
  { freq: G4, beats: 1 },
  { freq: C5, beats: 1 },
  { freq: C5, beats: 0.5 },
  { freq: D5, beats: 0.5 },
  { freq: C5, beats: 0.5 },
  { freq: B4, beats: 0.5 },
  { freq: A4, beats: 1 },
  { freq: A4, beats: 1 },
  { freq: G4, beats: 0.5 },
  { freq: G4, beats: 0.5 },
  { freq: A4, beats: 1 },
  { freq: D5, beats: 1 },
  { freq: B4, beats: 1 },
  { freq: C5, beats: 2.2 },
];

const JINGLE_TOTAL_SEC =
  MERRY_CHRISTMAS_MELODY.reduce((sum, note) => sum + note.beats, 0) * BEAT_SEC;

let jingleBusyUntil = 0;

function scheduleCelestaNote(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  gain: number,
): void {
  scheduleTone(ctx, { type: 'sine', startFreq: freq, startTime, duration, gain });
  scheduleTone(ctx, {
    type: 'sine',
    startFreq: freq * 2,
    startTime,
    duration: Math.min(0.22, duration * 0.6),
    gain: gain * 0.28,
  });
  scheduleTone(ctx, {
    type: 'sine',
    startFreq: freq * 3,
    startTime,
    duration: Math.min(0.1, duration * 0.35),
    gain: gain * 0.08,
  });
}

/** Коротка мелодія «We Wish You a Merry Christmas» при кліку на ялинку. */
export function playJingle(): void {
  withAudio((ctx, now) => {
    if (now < jingleBusyUntil) {
      return;
    }
    jingleBusyUntil = now + JINGLE_TOTAL_SEC;

    let offset = 0;
    for (const note of MERRY_CHRISTMAS_MELODY) {
      const noteDuration = note.beats * BEAT_SEC;
      scheduleCelestaNote(
        ctx,
        note.freq,
        now + offset,
        Math.max(0.14, noteDuration * 0.96),
        0.1,
      );
      offset += noteDuration;
    }
  });
}
