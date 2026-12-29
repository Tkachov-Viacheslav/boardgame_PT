import {
  clamp,
  clampX,
  clampY,
  randomRange,
  setBehavior,
  showPetSpeech,
  spawnParticle,
} from './petEngineCore';
import { pickOwlFlySpeech } from './petSpeech';
import {
  BEHAVIOR_FRAME_MS,
  type PetEntity,
  type PetWorldBounds,
} from './petTypes';

export const FLY_FRAME_COUNT = 6;
export const FLY_MIN_DURATION_MS = 2600;
export const FLY_MAX_DURATION_MS = 4600;
export const FLY_COOLDOWN_MIN_MS = 18_000;
export const FLY_COOLDOWN_MAX_MS = 30_000;

function pickFlyTarget(
  pet: PetEntity,
  bounds: PetWorldBounds,
): { x: number; y: number } {
  const viewLeft = window.scrollX + 90;
  const viewRight = window.scrollX + Math.max(window.innerWidth - 90, 200);
  const viewTop = Math.max(bounds.minY + 80, window.scrollY + window.innerHeight * 0.34);
  const viewBottom = Math.min(
    bounds.height - 28,
    window.scrollY + window.innerHeight - 36,
  );
  const viewMidX = (viewLeft + viewRight) / 2;
  const goRight = pet.x <= viewMidX;
  const minX = goRight ? Math.max(viewMidX + 80, viewLeft) : viewLeft;
  const maxX = goRight ? viewRight : Math.min(viewMidX - 80, viewRight);
  const targetX = clampX(
    randomRange(Math.min(minX, maxX), Math.max(minX, maxX)),
    bounds,
  );
  const targetY = clampY(
    randomRange(Math.min(viewTop, viewBottom), Math.max(viewTop, viewBottom)),
    bounds,
  );
  return { x: targetX, y: targetY };
}

export function startSnowyOwlFly(
  pet: PetEntity,
  bounds: PetWorldBounds,
  speechEnabled = false,
): void {
  const target = pickFlyTarget(pet, bounds);
  const dist = Math.hypot(target.x - pet.x, target.y - pet.y);
  const durationMs = clamp(dist * 6.2, FLY_MIN_DURATION_MS, FLY_MAX_DURATION_MS);
  const midY = (pet.y + target.y) / 2;
  const desiredHeight = clamp(95 + dist * 0.12, 95, 185);
  const maxSafeHeight = Math.max(36, midY - bounds.minY);

  pet.perchedOn = null;
  pet.targetPerch = null;
  pet.jump = null;
  pet.fly = {
    startX: pet.x,
    startY: pet.y,
    targetX: target.x,
    targetY: target.y,
    elapsedMs: 0,
    durationMs,
    cruiseHeight: Math.min(desiredHeight, maxSafeHeight),
  };
  pet.flySparkleCooldownMs = 260;
  if (Math.abs(target.x - pet.x) > 4) {
    pet.facing = target.x >= pet.x ? 'right' : 'left';
  }
  setBehavior(pet, 'fly', durationMs);
  if (speechEnabled) {
    showPetSpeech(pet, pickOwlFlySpeech(), 2400);
  }
}

export function stepSnowyOwlFly(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
): void {
  const fly = pet.fly;
  if (!fly) {
    setBehavior(pet, 'idle', 1200);
    return;
  }

  fly.elapsedMs += dtMs;
  const t = Math.min(1, fly.elapsedMs / fly.durationMs);
  const arc = Math.sin(t * Math.PI) * fly.cruiseHeight;
  const wingBob = Math.sin(t * Math.PI * 6) * 8 * Math.sin(t * Math.PI);

  pet.x = fly.startX + (fly.targetX - fly.startX) * t;
  pet.y = Math.max(
    bounds.minY,
    fly.startY + (fly.targetY - fly.startY) * t - arc - wingBob,
  );

  const frameDuration = BEHAVIOR_FRAME_MS.fly;
  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= frameDuration) {
    pet.frameElapsedMs %= frameDuration;
    pet.frameIndex = (pet.frameIndex + 1) % FLY_FRAME_COUNT;
  }

  pet.flySparkleCooldownMs -= dtMs;
  if (pet.flySparkleCooldownMs <= 0 && t > 0.08 && t < 0.92) {
    const trailOffset = pet.facing === 'right' ? -22 : 22;
    spawnParticle(pet, 'sparkle', trailOffset, bounds.drawSize);
    pet.flySparkleCooldownMs = randomRange(280, 420);
  }

  if (t >= 1) {
    pet.x = clampX(fly.targetX, bounds);
    pet.y = clampY(fly.targetY, bounds);
    pet.fly = null;
    pet.flyCooldownMs = randomRange(FLY_COOLDOWN_MIN_MS, FLY_COOLDOWN_MAX_MS);
    setBehavior(pet, 'idle', randomRange(1600, 2800));
  }
}

export function getFlyShadowParams(
  pet: PetEntity,
): { x: number; y: number; scale: number; alphaScale: number } | null {
  const fly = pet.fly;
  if (!fly) return null;
  const t = Math.min(1, fly.elapsedMs / fly.durationMs);
  const lift = Math.sin(t * Math.PI);
  return {
    x: fly.startX + (fly.targetX - fly.startX) * t,
    y: fly.startY + (fly.targetY - fly.startY) * t,
    scale: 1 - 0.58 * lift,
    alphaScale: 1 - 0.56 * lift,
  };
}
