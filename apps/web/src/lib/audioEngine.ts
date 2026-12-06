interface LegacyAudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

let sharedContext: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;
let unlockRegistered = false;

function registerAutoplayUnlock(): void {
  if (unlockRegistered || typeof window === 'undefined') {
    return;
  }
  unlockRegistered = true;
  const unlock = (): void => {
    if (sharedContext && sharedContext.state === 'suspended') {
      void sharedContext.resume().catch(() => undefined);
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  registerAutoplayUnlock();
  if (!sharedContext) {
    const Ctor =
      window.AudioContext ?? (window as LegacyAudioWindow).webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    try {
      sharedContext = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedContext.state === 'suspended') {
    void sharedContext.resume().catch(() => undefined);
  }
  return sharedContext;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    channel[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

export interface ToneParams {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  startTime: number;
  duration: number;
  gain: number;
}

export function scheduleTone(ctx: AudioContext, params: ToneParams): void {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = params.type;
  osc.frequency.setValueAtTime(params.startFreq, params.startTime);
  if (params.endFreq && params.endFreq !== params.startFreq) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, params.endFreq),
      params.startTime + params.duration,
    );
  }
  env.gain.setValueAtTime(0.0001, params.startTime);
  env.gain.linearRampToValueAtTime(params.gain, params.startTime + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, params.startTime + params.duration);
  osc.connect(env);
  env.connect(ctx.destination);
  osc.start(params.startTime);
  osc.stop(params.startTime + params.duration + 0.015);
}

export interface NoiseBurstParams {
  startTime: number;
  duration: number;
  filterFreq: number;
  filterEndFreq?: number;
  q: number;
  gain: number;
}

export function scheduleNoiseBurst(
  ctx: AudioContext,
  params: NoiseBurstParams,
): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(params.filterFreq, params.startTime);
  if (params.filterEndFreq) {
    filter.frequency.exponentialRampToValueAtTime(
      params.filterEndFreq,
      params.startTime + params.duration,
    );
  }
  filter.Q.setValueAtTime(params.q, params.startTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, params.startTime);
  env.gain.linearRampToValueAtTime(params.gain, params.startTime + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, params.startTime + params.duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(ctx.destination);
  src.start(params.startTime);
  src.stop(params.startTime + params.duration + 0.01);
}
