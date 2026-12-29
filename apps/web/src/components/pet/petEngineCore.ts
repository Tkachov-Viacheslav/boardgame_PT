import { finishCardGnaw } from './petCardGnawer';
import { finishCardShredTearing } from './petCardShredder';
import { resolvePerchCoords } from './petPerches';
import {
  PET_DRAW_SIZE_DESKTOP,
  PET_PADDING_BOTTOM,
  PET_PADDING_X,
  type PetBehavior,
  type PetEntity,
  type PetParticleKind,
  type PetPointerState,
  type PetWorldBounds,
} from './petTypes';

export const WALK_SPEED_PX_PER_SEC = 66;
export const CHASE_SPEED_PX_PER_SEC = 132;
export const MIN_STROLL_PX = 90;
export const MAX_STROLL_PX = 340;
export const POINTER_FRESH_MS = 4500;
export const CATCH_DISTANCE_PX = 30;
export const SHOOT_DURATION_MS = 1380;
export const SHOOT_FIRE_AT_MS = 960;
export const BOW_DURATION_MS = 2100;
export const GUITAR_DURATION_MS = 4400;
export const READ_DURATION_MS = 5800;
export const SHRED_DURATION_MS = 2350;
export const GNAW_DURATION_MS = 2500;
export const DAM_BUILD_DURATION_MS = 5200;
export const DAM_STAND_DURATION_MS = 16_000;
export const DAM_FADE_DURATION_MS = 1600;
export const SNOW_PLAY_DURATION_MS = 3120;
export const SNOW_PLAY_CYCLE_MS = 780;
export const ARROW_SPEED_PX_PER_SEC = 540;
export const ARROW_GRAVITY_PX_PER_SEC2 = 65;
export const DRAG_FOLLOW_RATE = 24;
export const DRAG_TILT_MAX_RAD = 0.26;
export const DRAG_TILT_SPRING = 110;
export const DRAG_TILT_DAMPING = 14;
export const DRAG_PERCH_SNAP_PX = 76;

export function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(Math.max(min, max), value));
}

export function clampX(x: number, bounds: PetWorldBounds): number {
  return clamp(x, PET_PADDING_X, bounds.width - PET_PADDING_X);
}

export function clampY(y: number, bounds: PetWorldBounds): number {
  return clamp(y, bounds.minY, bounds.height - PET_PADDING_BOTTOM);
}

export function isPointerChaseable(
  pointer: PetPointerState | null,
  nowMs: number,
  bounds: PetWorldBounds,
): pointer is PetPointerState {
  if (!pointer) return false;
  if (nowMs - pointer.lastMoveMs > POINTER_FRESH_MS) return false;
  return pointer.y >= bounds.headerBottom + 24;
}

export function spawnParticle(
  pet: PetEntity,
  kind: PetParticleKind,
  offsetX = 0,
  drawSize = PET_DRAW_SIZE_DESKTOP,
): void {
  if (kind === 'snow') {
    pet.particles.push({
      id: pet.nextParticleId++,
      kind,
      x: pet.x + offsetX,
      y: pet.y - Math.round(drawSize * 0.35) + randomRange(-14, 8),
      vx: offsetX >= 0 ? randomRange(22, 95) : randomRange(-95, -22),
      vy: randomRange(-135, -55),
      ageMs: 0,
      maxAgeMs: randomRange(750, 1180),
    });
    return;
  }

  if (kind === 'shred' || kind === 'woodchip') {
    pet.particles.push({
      id: pet.nextParticleId++,
      kind,
      x: pet.x + offsetX,
      y: pet.y - Math.round(drawSize * 0.42) + randomRange(-12, 10),
      vx: kind === 'woodchip' ? randomRange(-75, 75) : randomRange(-36, 36),
      vy: kind === 'woodchip' ? randomRange(-95, -25) : randomRange(22, 65),
      ageMs: 0,
      maxAgeMs: kind === 'woodchip' ? randomRange(650, 1050) : randomRange(850, 1300),
    });
    return;
  }

  const isHeart = kind === 'heart';
  const isSparkle = kind === 'sparkle';
  const isNote = kind === 'note';
  const headY = pet.y - drawSize + (isSparkle ? 6 : isNote ? 18 : 14);
  pet.particles.push({
    id: pet.nextParticleId++,
    kind,
    x: pet.x + offsetX,
    y: isHeart || isSparkle || isNote ? headY : headY + 4,
    vx: isNote
      ? randomRange(-16, 16)
      : isSparkle
        ? randomRange(-8, 8)
        : isHeart
          ? randomRange(-14, 14)
          : randomRange(5, 11),
    vy: isNote
      ? randomRange(-30, -20)
      : isSparkle
        ? randomRange(-20, -12)
        : isHeart
          ? randomRange(-28, -18)
          : randomRange(-16, -11),
    ageMs: 0,
    maxAgeMs: isNote ? 1400 : isSparkle ? 950 : isHeart ? 1150 : 1850,
  });
}

export function spawnArrow(pet: PetEntity, drawSize: number): void {
  const dir = pet.facing === 'right' ? 1 : -1;
  pet.arrows.push({
    id: pet.nextArrowId++,
    x: pet.x + dir * Math.round(drawSize * 0.34),
    y: pet.y - Math.round(drawSize * 0.42),
    vx: dir * ARROW_SPEED_PX_PER_SEC,
    vy: randomRange(-28, -12),
    ageMs: 0,
    maxAgeMs: 1450,
  });
}

export function setBehavior(pet: PetEntity, behavior: PetBehavior, durationMs: number): void {
  pet.behavior = behavior;
  pet.stateTimerMs = durationMs;
  pet.frameIndex = 0;
  pet.frameElapsedMs = 0;
}


export function releaseActiveShred(pet: PetEntity): void {
  if (!pet.activeShred) return;
  finishCardShredTearing(pet.activeShred.element);
  pet.activeShred = null;
}

export function releaseActiveGnaw(pet: PetEntity): void {
  if (!pet.activeGnaw) return;
  finishCardGnaw(pet.activeGnaw.element);
  pet.activeGnaw = null;
}

export function releaseBuildingDam(pet: PetEntity): void {
  if (pet.dam && pet.dam.phase === 'building') {
    pet.dam.phase = 'fading';
    pet.dam.fadeElapsedMs = 0;
  }
}

export function updatePetDam(pet: PetEntity, dtMs: number): void {
  const dam = pet.dam;
  if (!dam || dam.phase === 'building') return;
  if (dam.phase === 'standing') {
    dam.ageMs += dtMs;
    if (dam.ageMs >= DAM_STAND_DURATION_MS) {
      dam.phase = 'fading';
      dam.fadeElapsedMs = 0;
    }
  } else {
    dam.fadeElapsedMs += dtMs;
    if (dam.fadeElapsedMs >= DAM_FADE_DURATION_MS) {
      pet.dam = null;
    }
  }
}

export function showPetSpeech(pet: PetEntity, text: string, maxAgeMs = 2600): void {
  pet.speech = { text, ageMs: 0, maxAgeMs };
}

export function updatePetSpeechAndTreat(pet: PetEntity, dtMs: number): void {
  if (pet.speech) {
    pet.speech.ageMs += dtMs;
    if (pet.speech.ageMs >= pet.speech.maxAgeMs) {
      pet.speech = null;
    }
  }
  if (pet.treat) {
    pet.treat.ageMs += dtMs;
  }
}


export function syncActivePerch(pet: PetEntity, bounds: PetWorldBounds): void {
  if (!pet.perchedOn) return;
  const coords = resolvePerchCoords(
    pet.perchedOn.element,
    pet.perchedOn.offsetX,
    bounds,
  );
  if (coords) {
    pet.x = coords.x;
    pet.y = coords.y;
    return;
  }
  pet.perchedOn = null;
  pet.x = clampX(pet.x, bounds);
  pet.y = clampY(pet.y, bounds);
  setBehavior(pet, 'idle', 800);
}


export function updateParticlesAndArrows(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  const dtSec = dtMs / 1000;
  for (let i = pet.particles.length - 1; i >= 0; i--) {
    const p = pet.particles[i];
    p.ageMs += dtMs;
    if (p.kind === 'shred') {
      p.vy += 120 * dtSec;
    } else if (p.kind === 'woodchip') {
      p.vy += 240 * dtSec;
    } else if (p.kind === 'snow') {
      p.vy += 185 * dtSec;
    } else if (p.kind === 'coin') {
      p.vy += 260 * dtSec;
    } else if (p.kind === 'splash') {
      p.vy += 280 * dtSec;
    } else if (p.kind === 'bill') {
      p.vy = Math.min(58, p.vy + 105 * dtSec);
      p.vx += Math.sin(p.ageMs * 0.012 + p.id) * 95 * dtSec;
    }
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    if (p.ageMs >= p.maxAgeMs) {
      pet.particles.splice(i, 1);
    }
  }

  for (let i = pet.arrows.length - 1; i >= 0; i--) {
    const a = pet.arrows[i];
    a.ageMs += dtMs;
    a.vy += ARROW_GRAVITY_PX_PER_SEC2 * dtSec;
    a.x += a.vx * dtSec;
    a.y += a.vy * dtSec;
    if (
      a.ageMs >= a.maxAgeMs ||
      a.x < -40 ||
      a.x > bounds.width + 40 ||
      a.y > bounds.height + 40
    ) {
      pet.arrows.splice(i, 1);
    }
  }
}

