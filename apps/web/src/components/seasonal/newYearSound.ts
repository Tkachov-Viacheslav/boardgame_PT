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

const JINGLE_NOTES: readonly number[] = [
  659.25, 659.25, 659.25, 659.25, 659.25, 659.25, 659.25, 783.99, 523.25,
  587.33, 659.25,
];

/** Коротка мелодія «Jingle Bells» при кліку на ялинку. */
export function playJingle(): void {
  withAudio((ctx, now) => {
    JINGLE_NOTES.forEach((freq, idx) => {
      scheduleTone(ctx, {
        type: 'triangle',
        startFreq: freq,
        startTime: now + idx * 0.17,
        duration: idx === JINGLE_NOTES.length - 1 ? 0.5 : 0.16,
        gain: 0.09,
      });
    });
  });
}
