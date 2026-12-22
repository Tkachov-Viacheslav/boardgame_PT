import { pickRandomPerchSpot, resolvePerchCoords } from './petPerches';
import {
  BEHAVIOR_FRAME_MS,
  PET_DRAW_SIZE_DESKTOP,
  PET_PADDING_BOTTOM,
  PET_PADDING_X,
  SPRITE_COLS,
  type PetAdminCommand,
  type PetBehavior,
  type PetEntity,
  type PetParticleKind,
  type PetPerchRef,
  type PetPointerState,
  type PetWorldBounds,
} from './petTypes';

const WALK_SPEED_PX_PER_SEC = 66;
const CHASE_SPEED_PX_PER_SEC = 132;
const MIN_STROLL_PX = 90;
const MAX_STROLL_PX = 340;
const POINTER_FRESH_MS = 4500;
const CATCH_DISTANCE_PX = 30;
const SHOOT_DURATION_MS = 1380;
const SHOOT_FIRE_AT_MS = 960;
const BOW_DURATION_MS = 1550;
const GUITAR_DURATION_MS = 4400;
const READ_DURATION_MS = 5800;
const ARROW_SPEED_PX_PER_SEC = 540;
const ARROW_GRAVITY_PX_PER_SEC2 = 65;

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(Math.max(min, max), value));
}

function clampX(x: number, bounds: PetWorldBounds): number {
  return clamp(x, PET_PADDING_X, bounds.width - PET_PADDING_X);
}

function clampY(y: number, bounds: PetWorldBounds): number {
  return clamp(y, bounds.minY, bounds.height - PET_PADDING_BOTTOM);
}

function isPointerChaseable(
  pointer: PetPointerState | null,
  nowMs: number,
  bounds: PetWorldBounds,
): pointer is PetPointerState {
  if (!pointer) return false;
  if (nowMs - pointer.lastMoveMs > POINTER_FRESH_MS) return false;
  return pointer.y >= bounds.headerBottom + 24;
}

function spawnParticle(
  pet: PetEntity,
  kind: PetParticleKind,
  offsetX = 0,
  drawSize = PET_DRAW_SIZE_DESKTOP,
): void {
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

function spawnArrow(pet: PetEntity, drawSize: number): void {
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

function setBehavior(pet: PetEntity, behavior: PetBehavior, durationMs: number): void {
  pet.behavior = behavior;
  pet.stateTimerMs = durationMs;
  pet.frameIndex = 0;
  pet.frameElapsedMs = 0;
}

function startRead(pet: PetEntity): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.readElapsedMs = 0;
  setBehavior(pet, 'read', READ_DURATION_MS);
}

function startGuitar(pet: PetEntity): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.guitarElapsedMs = 0;
  pet.guitarNoteCooldownMs = 750;
  setBehavior(pet, 'guitar', GUITAR_DURATION_MS);
}

function startBow(pet: PetEntity, drawSize: number): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.bowElapsedMs = 0;
  setBehavior(pet, 'bow', BOW_DURATION_MS);
  spawnParticle(pet, 'sparkle', -10, drawSize);
  spawnParticle(pet, 'sparkle', 10, drawSize);
}

function startShoot(pet: PetEntity, bounds: PetWorldBounds): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.shootElapsedMs = 0;
  pet.arrowFired = false;
  // Face toward the side with more room so the arrow flies visibly across the screen
  if (pet.x < 160) pet.facing = 'right';
  else if (pet.x > bounds.width - 160) pet.facing = 'left';
  setBehavior(pet, 'shoot', SHOOT_DURATION_MS);
}

function startJumpTo(
  pet: PetEntity,
  targetX: number,
  targetY: number,
  targetPerch: PetPerchRef | null,
  bounds: PetWorldBounds,
): void {
  const safeTargetY = clampY(targetY, bounds);
  const dist = Math.hypot(targetX - pet.x, safeTargetY - pet.y);
  const durationMs = clamp(dist * 2.1, 520, 1020);
  const desiredArc = clamp(54 + dist * 0.14, 58, 128);
  const midY = (pet.y + safeTargetY) / 2;
  const maxSafeArc = Math.max(18, midY - bounds.minY);

  pet.perchedOn = null;
  pet.targetPerch = targetPerch;
  pet.targetX = targetX;
  pet.targetY = safeTargetY;
  pet.jump = {
    startX: pet.x,
    startY: pet.y,
    targetX,
    targetY: safeTargetY,
    elapsedMs: 0,
    durationMs,
    arcHeight: Math.min(desiredArc, maxSafeArc),
  };
  if (Math.abs(targetX - pet.x) > 4) {
    pet.facing = targetX >= pet.x ? 'right' : 'left';
  }
  setBehavior(pet, 'jump', durationMs);
}

function startChase(pet: PetEntity, pointer: PetPointerState | null, bounds: PetWorldBounds): void {
  pet.perchedOn = null;
  pet.targetPerch = null;
  pet.jump = null;
  if (pointer) {
    pet.targetX = clampX(pointer.x, bounds);
    pet.targetY = clampY(pointer.y, bounds);
    if (Math.abs(pet.targetX - pet.x) > 4) {
      pet.facing = pet.targetX >= pet.x ? 'right' : 'left';
    }
  }
  setBehavior(pet, 'chase', 5500);
}

function startRandomStroll(pet: PetEntity, bounds: PetWorldBounds): void {
  const angle = randomRange(0, Math.PI * 2);
  const dist = randomRange(MIN_STROLL_PX, MAX_STROLL_PX);

  let nextX = clampX(pet.x + Math.cos(angle) * dist, bounds);
  let nextY = clampY(pet.y + Math.sin(angle) * dist, bounds);

  if (Math.hypot(nextX - pet.x, nextY - pet.y) < 48) {
    nextX = clampX(pet.x - Math.cos(angle) * dist, bounds);
    nextY = clampY(pet.y - Math.sin(angle) * dist, bounds);
  }

  if (pet.perchedOn) {
    startJumpTo(pet, nextX, nextY, null, bounds);
    return;
  }

  pet.targetPerch = null;
  pet.jump = null;
  pet.targetX = nextX;
  pet.targetY = nextY;
  if (Math.abs(nextX - pet.x) > 4) {
    pet.facing = nextX >= pet.x ? 'right' : 'left';
  }
  setBehavior(pet, 'walk', 10_000);
}

function pickNextAutonomousState(
  pet: PetEntity,
  bounds: PetWorldBounds,
  pointer: PetPointerState | null,
  nowMs: number,
  canRead: boolean,
  canShoot: boolean,
  canBow: boolean,
  canPlayGuitar: boolean,
): void {
  const roll = Math.random();

  if (pet.perchedOn) {
    if (canRead && pet.readCooldownMs <= 0 && roll < 0.36) {
      startRead(pet);
      return;
    }
    if (canPlayGuitar && pet.guitarCooldownMs <= 0 && roll < 0.24) {
      startGuitar(pet);
      return;
    }
    if (canBow && pet.bowCooldownMs <= 0 && roll < 0.16) {
      startBow(pet, bounds.drawSize);
      return;
    }
    if (canShoot && pet.shootCooldownMs <= 0 && roll < 0.32) {
      startShoot(pet, bounds);
      return;
    }
    if (pet.behavior === 'sit' && roll < 0.48) {
      pet.sleepParticleCooldownMs = 450;
      setBehavior(pet, 'sleep', randomRange(4500, 7500));
      return;
    }
    if (roll < 0.56) {
      const spot = pickRandomPerchSpot(pet.x, pet.y, bounds, pet.perchedOn.element);
      if (spot) {
        startJumpTo(
          pet,
          spot.x,
          spot.y,
          { element: spot.element, offsetX: spot.offsetX },
          bounds,
        );
        return;
      }
    }
    pet.perchCooldownMs = randomRange(14_000, 24_000);
    startRandomStroll(pet, bounds);
    return;
  }

  if (canPlayGuitar && pet.guitarCooldownMs <= 0 && roll < 0.22) {
    startGuitar(pet);
    return;
  }

  if (canBow && pet.bowCooldownMs <= 0 && roll < 0.14) {
    startBow(pet, bounds.drawSize);
    return;
  }

  if (canShoot && pet.shootCooldownMs <= 0 && roll < 0.28) {
    startShoot(pet, bounds);
    return;
  }

  if (pet.chaseCooldownMs <= 0 && isPointerChaseable(pointer, nowMs, bounds)) {
    const distToPointer = Math.hypot(pointer.x - pet.x, pointer.y - pet.y);
    if (distToPointer >= 65 && distToPointer <= 540 && roll < 0.36) {
      startChase(pet, pointer, bounds);
      return;
    }
  }

  if (roll < 0.64) {
    startRandomStroll(pet, bounds);
    return;
  }

  if (pet.perchCooldownMs <= 0 && roll < 0.84) {
    const spot = pickRandomPerchSpot(pet.x, pet.y, bounds, null);
    if (spot) {
      startJumpTo(
        pet,
        spot.x,
        spot.y,
        { element: spot.element, offsetX: spot.offsetX },
        bounds,
      );
      return;
    }
  }

  if (roll < 0.92) {
    setBehavior(pet, 'idle', randomRange(1600, 3200));
    return;
  }

  pet.sleepParticleCooldownMs = 400;
  setBehavior(pet, 'sleep', randomRange(4500, 7500));
}

function syncActivePerch(pet: PetEntity, bounds: PetWorldBounds): void {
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

function stepRead(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  syncActivePerch(pet, bounds);
  pet.readElapsedMs += dtMs;
  const t = pet.readElapsedMs;

  if (t < 550) {
    pet.frameIndex = 0; // Putting on glasses
  } else if (t < 1150) {
    pet.frameIndex = 1; // Holding closed book
  } else if (t < 5000) {
    const readPhase = (t - 1150) % 1300;
    pet.frameIndex = readPhase < 820 ? 2 : 3; // Reading open book -> turning page
  } else if (t < 5400) {
    pet.frameIndex = 1; // Closing book
  } else {
    pet.frameIndex = 0; // Taking off glasses
  }

  if (pet.readElapsedMs >= READ_DURATION_MS) {
    pet.readCooldownMs = randomRange(10_000, 18_000);
    setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', randomRange(1800, 3200));
  }
}

function stepGuitar(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  syncActivePerch(pet, bounds);
  pet.guitarElapsedMs += dtMs;

  if (pet.guitarElapsedMs >= 650 && pet.guitarElapsedMs <= 3750) {
    pet.guitarNoteCooldownMs -= dtMs;
    if (pet.guitarNoteCooldownMs <= 0) {
      const dir = pet.facing === 'right' ? 1 : -1;
      spawnParticle(pet, 'note', dir * randomRange(10, 28), bounds.drawSize);
      pet.guitarNoteCooldownMs = randomRange(420, 620);
    }
  }

  if (pet.guitarElapsedMs >= GUITAR_DURATION_MS) {
    pet.guitarCooldownMs = randomRange(12_000, 20_000);
    setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', randomRange(1800, 3200));
  }
}

function stepBow(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  syncActivePerch(pet, bounds);
  pet.bowElapsedMs += dtMs;
  const t = Math.min(1, pet.bowElapsedMs / BOW_DURATION_MS);
  pet.frameIndex = t > 0.16 && t < 0.8 ? 2 : 0;

  if (pet.bowElapsedMs >= BOW_DURATION_MS) {
    pet.bowCooldownMs = randomRange(12_000, 20_000);
    setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', randomRange(1800, 3200));
  }
}

function stepShoot(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  syncActivePerch(pet, bounds);
  pet.shootElapsedMs += dtMs;

  if (pet.shootElapsedMs < 330) {
    pet.frameIndex = 0;
  } else if (pet.shootElapsedMs < 660) {
    pet.frameIndex = 1;
  } else if (pet.shootElapsedMs < SHOOT_FIRE_AT_MS) {
    pet.frameIndex = 2;
  } else {
    pet.frameIndex = 3;
    if (!pet.arrowFired) {
      pet.arrowFired = true;
      spawnArrow(pet, bounds.drawSize);
    }
  }

  if (pet.shootElapsedMs >= SHOOT_DURATION_MS) {
    pet.shootCooldownMs = randomRange(10_000, 18_000);
    setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', randomRange(1800, 3200));
  }
}

function stepJump(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
  canRead: boolean,
): void {
  const jump = pet.jump;
  if (!jump) {
    setBehavior(pet, 'idle', 1200);
    return;
  }

  if (pet.targetPerch) {
    const live = resolvePerchCoords(
      pet.targetPerch.element,
      pet.targetPerch.offsetX,
      bounds,
    );
    if (live) {
      jump.targetX = live.x;
      jump.targetY = live.y;
    } else {
      pet.targetPerch = null;
    }
  }

  jump.elapsedMs += dtMs;
  const t = Math.min(1, jump.elapsedMs / jump.durationMs);
  const arcOffset = jump.arcHeight * 4 * t * (1 - t);

  pet.x = jump.startX + (jump.targetX - jump.startX) * t;
  pet.y = Math.max(
    bounds.minY,
    jump.startY + (jump.targetY - jump.startY) * t - arcOffset,
  );

  if (t < 0.16) pet.frameIndex = 0;
  else if (t < 0.52) pet.frameIndex = 1;
  else if (t < 0.82) pet.frameIndex = 2;
  else pet.frameIndex = 3;

  if (t >= 1) {
    pet.x = jump.targetX;
    pet.y = clampY(jump.targetY, bounds);
    pet.jump = null;
    if (pet.targetPerch) {
      pet.perchedOn = pet.targetPerch;
      pet.targetPerch = null;
      if (canRead && Math.random() < 0.5) {
        startRead(pet);
      } else {
        setBehavior(pet, 'sit', randomRange(4500, 8200));
      }
    } else {
      startRandomStroll(pet, bounds);
    }
  }
}

function stepChase(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
  pointer: PetPointerState | null,
  nowMs: number,
  autoBehavior: boolean,
): void {
  if (isPointerChaseable(pointer, nowMs, bounds)) {
    pet.targetX = clampX(pointer.x, bounds);
    pet.targetY = clampY(pointer.y, bounds);
  } else if (autoBehavior) {
    pet.chaseCooldownMs = 6000;
    setBehavior(pet, 'idle', 1800);
    return;
  } else {
    pet.targetX = pet.x;
    pet.targetY = pet.y;
    pet.frameIndex = 0;
    return;
  }

  const dx = pet.targetX - pet.x;
  const dy = pet.targetY - pet.y;
  const dist = Math.hypot(dx, dy);

  if (dist <= CATCH_DISTANCE_PX) {
    if (autoBehavior) {
      pet.chaseCooldownMs = randomRange(10_000, 16_000);
      setBehavior(pet, 'idle', randomRange(2200, 3800));
    } else {
      pet.frameIndex = 0;
      pet.frameElapsedMs = 0;
    }
    return;
  }

  const frameDuration = BEHAVIOR_FRAME_MS.chase;
  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= frameDuration) {
    pet.frameElapsedMs %= frameDuration;
    pet.frameIndex = (pet.frameIndex + 1) % SPRITE_COLS;
  }

  const step = (CHASE_SPEED_PX_PER_SEC * dtMs) / 1000;
  pet.x += (dx / dist) * Math.min(step, dist);
  pet.y += (dy / dist) * Math.min(step, dist);
  if (Math.abs(dx) > 10) {
    pet.facing = dx >= 0 ? 'right' : 'left';
  }

  if (autoBehavior) {
    pet.stateTimerMs -= dtMs;
    if (pet.stateTimerMs <= 0) {
      pet.chaseCooldownMs = randomRange(9000, 14_000);
      setBehavior(pet, 'idle', 2000);
    }
  }
}

function stepWalk(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
  autoBehavior: boolean,
): void {
  const dx = pet.targetX - pet.x;
  const dy = pet.targetY - pet.y;
  const dist = Math.hypot(dx, dy);
  const step = (WALK_SPEED_PX_PER_SEC * dtMs) / 1000;

  if (dist <= step) {
    pet.x = pet.targetX;
    pet.y = pet.targetY;
    if (autoBehavior) {
      setBehavior(pet, 'idle', randomRange(1800, 3800));
    } else {
      startRandomStroll(pet, bounds);
    }
    return;
  }

  pet.x += (dx / dist) * step;
  pet.y += (dy / dist) * step;
  if (Math.abs(dx) > 4) {
    pet.facing = dx >= 0 ? 'right' : 'left';
  }
}

function updateParticlesAndArrows(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  const dtSec = dtMs / 1000;
  for (let i = pet.particles.length - 1; i >= 0; i--) {
    const p = pet.particles[i];
    p.ageMs += dtMs;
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

export function createInitialPet(bounds: PetWorldBounds): PetEntity {
  const startX = clampX(Math.round(bounds.width * 0.82), bounds);
  const startY = clampY(
    Math.round(Math.min(window.innerHeight * 0.78, bounds.height - 60)),
    bounds,
  );
  return {
    x: startX,
    y: startY,
    targetX: startX,
    targetY: startY,
    facing: 'left',
    behavior: 'idle',
    stateTimerMs: 1100,
    frameIndex: 0,
    frameElapsedMs: 0,
    particles: [],
    nextParticleId: 1,
    arrows: [],
    nextArrowId: 1,
    sleepParticleCooldownMs: 0,
    chaseCooldownMs: 4000,
    perchCooldownMs: 6000,
    shootCooldownMs: 5000,
    shootElapsedMs: 0,
    arrowFired: false,
    bowCooldownMs: 6000,
    bowElapsedMs: 0,
    guitarCooldownMs: 5000,
    guitarElapsedMs: 0,
    guitarNoteCooldownMs: 0,
    readCooldownMs: 3000,
    readElapsedMs: 0,
    targetPerch: null,
    perchedOn: null,
    jump: null,
  };
}

export function clampPetToBounds(pet: PetEntity, bounds: PetWorldBounds): void {
  if (pet.perchedOn) {
    syncActivePerch(pet, bounds);
    return;
  }
  pet.x = clampX(pet.x, bounds);
  pet.y = clampY(pet.y, bounds);
  pet.targetX = clampX(pet.targetX, bounds);
  pet.targetY = clampY(pet.targetY, bounds);
}

export function resumePetAutoBehavior(pet: PetEntity): void {
  if (
    pet.behavior !== 'jump' &&
    pet.behavior !== 'shoot' &&
    pet.behavior !== 'guitar' &&
    pet.behavior !== 'read'
  ) {
    pet.stateTimerMs = 200;
  }
}

export function triggerPetHappy(pet: PetEntity): void {
  if (pet.jump) return;
  pet.targetPerch = null;
  setBehavior(pet, 'happy', 1750);
  spawnParticle(pet, 'heart', -12);
  spawnParticle(pet, 'heart', 10);
}

export function runPetAdminCommand(
  pet: PetEntity,
  command: PetAdminCommand,
  bounds: PetWorldBounds,
  pointer: PetPointerState | null,
  canRead: boolean,
  canShoot: boolean,
  canBow: boolean,
  canPlayGuitar: boolean,
): void {
  pet.jump = null;
  pet.targetPerch = null;

  if (command === 'summon') {
    const viewCenterX = clampX(window.scrollX + window.innerWidth / 2, bounds);
    const viewCenterY = clampY(window.scrollY + window.innerHeight * 0.6, bounds);
    pet.perchedOn = null;
    startJumpTo(pet, viewCenterX, viewCenterY, null, bounds);
    return;
  }

  if (command === 'read' && canRead) {
    pet.readCooldownMs = 0;
    startRead(pet);
    return;
  }

  if (command === 'guitar' && canPlayGuitar) {
    pet.guitarCooldownMs = 0;
    startGuitar(pet);
    return;
  }

  if (command === 'bow' && canBow) {
    pet.bowCooldownMs = 0;
    startBow(pet, bounds.drawSize);
    return;
  }

  if (command === 'shoot' && canShoot) {
    pet.shootCooldownMs = 0;
    startShoot(pet, bounds);
    return;
  }

  if (command === 'perch') {
    const spot = pickRandomPerchSpot(pet.x, pet.y, bounds, pet.perchedOn?.element ?? null);
    if (spot) {
      startJumpTo(
        pet,
        spot.x,
        spot.y,
        { element: spot.element, offsetX: spot.offsetX },
        bounds,
      );
    } else {
      startRandomStroll(pet, bounds);
    }
    return;
  }

  if (command === 'chase') {
    pet.chaseCooldownMs = 0;
    startChase(pet, pointer, bounds);
    return;
  }

  if (command === 'walk') {
    startRandomStroll(pet, bounds);
    return;
  }

  if (command === 'happy') {
    triggerPetHappy(pet);
    return;
  }

  if (command === 'sleep') {
    pet.sleepParticleCooldownMs = 300;
    setBehavior(pet, 'sleep', 8000);
    return;
  }

  setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 4000);
}

export function stepPet(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
  pointer: PetPointerState | null,
  nowMs: number,
  reducedMotion: boolean,
  autoBehavior: boolean,
  canRead: boolean,
  canShoot: boolean,
  canBow: boolean,
  canPlayGuitar: boolean,
): void {
  updateParticlesAndArrows(pet, dtMs, bounds);
  if (pet.chaseCooldownMs > 0) {
    pet.chaseCooldownMs = Math.max(0, pet.chaseCooldownMs - dtMs);
  }
  if (pet.perchCooldownMs > 0) {
    pet.perchCooldownMs = Math.max(0, pet.perchCooldownMs - dtMs);
  }
  if (pet.shootCooldownMs > 0) {
    pet.shootCooldownMs = Math.max(0, pet.shootCooldownMs - dtMs);
  }
  if (pet.bowCooldownMs > 0) {
    pet.bowCooldownMs = Math.max(0, pet.bowCooldownMs - dtMs);
  }
  if (pet.guitarCooldownMs > 0) {
    pet.guitarCooldownMs = Math.max(0, pet.guitarCooldownMs - dtMs);
  }
  if (pet.readCooldownMs > 0) {
    pet.readCooldownMs = Math.max(0, pet.readCooldownMs - dtMs);
  }

  if (reducedMotion) {
    pet.behavior = pet.perchedOn ? 'sit' : 'idle';
    pet.frameIndex = 0;
    return;
  }

  if (pet.behavior === 'read') {
    if (!canRead) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepRead(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'guitar') {
    if (!canPlayGuitar) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepGuitar(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'bow') {
    if (!canBow) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepBow(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'shoot') {
    if (!canShoot) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepShoot(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'jump') {
    stepJump(pet, dtMs, bounds, canRead);
    return;
  }

  if (pet.behavior === 'chase') {
    stepChase(pet, dtMs, bounds, pointer, nowMs, autoBehavior);
    return;
  }

  const frameDuration = BEHAVIOR_FRAME_MS[pet.behavior];
  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= frameDuration) {
    pet.frameElapsedMs %= frameDuration;
    pet.frameIndex = (pet.frameIndex + 1) % SPRITE_COLS;
  }

  if (pet.behavior === 'walk') {
    stepWalk(pet, dtMs, bounds, autoBehavior);
    return;
  }

  syncActivePerch(pet, bounds);

  if (pet.behavior === 'sleep') {
    pet.sleepParticleCooldownMs -= dtMs;
    if (pet.sleepParticleCooldownMs <= 0) {
      spawnParticle(
        pet,
        'zzz',
        pet.facing === 'right' ? 18 : -18,
        bounds.drawSize,
      );
      pet.sleepParticleCooldownMs = 1350;
    }
  }

  if (!autoBehavior) return;

  pet.stateTimerMs -= dtMs;
  if (pet.stateTimerMs <= 0) {
    if (pet.behavior === 'happy') {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', randomRange(1800, 3400));
    } else {
      pickNextAutonomousState(
        pet,
        bounds,
        pointer,
        nowMs,
        canRead,
        canShoot,
        canBow,
        canPlayGuitar,
      );
    }
  }
}
