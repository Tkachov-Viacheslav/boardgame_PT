import {
  finishCardShredTearing,
  setCardShredProgress,
  startCardShred,
} from './petCardShredder';
import {
  pickGameCardToShred,
  pickNearestPerchSpot,
  pickRandomPerchSpot,
  resolvePerchCoords,
  type PerchSpot,
} from './petPerches';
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
  type PetShredTarget,
  type PetWorldBounds,
} from './petTypes';
import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';

const WALK_SPEED_PX_PER_SEC = 66;
const CHASE_SPEED_PX_PER_SEC = 132;
const MIN_STROLL_PX = 90;
const MAX_STROLL_PX = 340;
const POINTER_FRESH_MS = 4500;
const CATCH_DISTANCE_PX = 30;
const SHOOT_DURATION_MS = 1380;
const SHOOT_FIRE_AT_MS = 960;
const BOW_DURATION_MS = 2100;
const GUITAR_DURATION_MS = 4400;
const READ_DURATION_MS = 5800;
const SHRED_DURATION_MS = 2350;
const SNOW_PLAY_DURATION_MS = 3120;
const SNOW_PLAY_CYCLE_MS = 780;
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

  if (kind === 'shred') {
    pet.particles.push({
      id: pet.nextParticleId++,
      kind,
      x: pet.x + offsetX,
      y: pet.y - Math.round(drawSize * 0.45) + randomRange(-12, 12),
      vx: randomRange(-36, 36),
      vy: randomRange(22, 65),
      ageMs: 0,
      maxAgeMs: randomRange(850, 1300),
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

function startSnowPlay(pet: PetEntity, drawSize: number): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.perchedOn = null;
  pet.targetSnowPlay = false;
  pet.snowPlayElapsedMs = 0;
  pet.snowPlayBaseY = pet.y;
  pet.snowParticleCooldownMs = 90;
  setBehavior(pet, 'snowPlay', SNOW_PLAY_DURATION_MS);
  spawnParticle(pet, 'snow', -16, drawSize);
  spawnParticle(pet, 'snow', 16, drawSize);
}

function tryJumpToSnowPlay(pet: PetEntity, bounds: PetWorldBounds): void {
  releaseActiveShred(pet);
  pet.targetShred = null;
  const diveX = clampX(
    window.scrollX + window.innerWidth * (0.2 + Math.random() * 0.6),
    bounds,
  );
  const diveY = clampY(
    window.scrollY + window.innerHeight - PET_PADDING_BOTTOM,
    bounds,
  );
  pet.perchedOn = null;
  pet.targetSnowPlay = true;
  startJumpTo(pet, diveX, diveY, null, bounds);
}

function releaseActiveShred(pet: PetEntity): void {
  if (!pet.activeShred) return;
  finishCardShredTearing(pet.activeShred.element);
  pet.activeShred = null;
}

function startShredOnCard(pet: PetEntity, target: PetShredTarget): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.perchedOn = null;
  pet.targetShred = null;
  pet.activeShred = target;
  pet.shredElapsedMs = 0;
  pet.shredParticleCooldownMs = 110;
  startCardShred(target.element, target.clawRatioX);
  setBehavior(pet, 'shred', SHRED_DURATION_MS);
}

function tryJumpToShredCard(
  pet: PetEntity,
  bounds: PetWorldBounds,
  preferViewport: boolean,
  ignoreDistance = false,
): boolean {
  const card = pickGameCardToShred(pet.x, pet.y, bounds, preferViewport, ignoreDistance);
  if (!card) return false;

  releaseActiveShred(pet);
  pet.targetShred = {
    element: card.element,
    clawRatioX: card.clawRatioX,
    startY: card.startY,
    endY: card.endY,
  };
  startJumpTo(pet, card.startX, card.startY, null, bounds);
  return true;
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

const WALK_TO_PERCH_NEAR_PX = 180;
const WALK_TO_PERCH_MAX_PX = 380;

function landOnPerch(pet: PetEntity, canRead: boolean): void {
  if (!pet.targetPerch) return;
  pet.perchedOn = pet.targetPerch;
  pet.targetPerch = null;
  if (canRead && Math.random() < 0.5) {
    startRead(pet);
  } else {
    setBehavior(pet, 'sit', randomRange(4500, 8200));
  }
}

function startWalkToPerch(pet: PetEntity, spot: PerchSpot, bounds: PetWorldBounds): void {
  const safeTargetY = clampY(spot.y, bounds);
  pet.perchedOn = null;
  pet.jump = null;
  pet.targetPerch = { element: spot.element, offsetX: spot.offsetX };
  pet.targetX = spot.x;
  pet.targetY = safeTargetY;
  if (Math.abs(spot.x - pet.x) > 4) {
    pet.facing = spot.x >= pet.x ? 'right' : 'left';
  }
  setBehavior(pet, 'walk', 10_000);
}

function tryApproachPerch(
  pet: PetEntity,
  bounds: PetWorldBounds,
  excludeElement: Element | null,
  allowWalk: boolean,
): boolean {
  if (allowWalk) {
    const nearest = pickNearestPerchSpot(pet.x, pet.y, bounds, excludeElement);
    if (nearest) {
      const dist = Math.hypot(nearest.x - pet.x, nearest.y - pet.y);
      const walkChance = dist <= WALK_TO_PERCH_NEAR_PX ? 0.78 : 0.58;
      if (dist <= WALK_TO_PERCH_MAX_PX && Math.random() < walkChance) {
        startWalkToPerch(pet, nearest, bounds);
        return true;
      }
    }
  }

  const spot = pickRandomPerchSpot(pet.x, pet.y, bounds, excludeElement);
  if (spot) {
    startJumpTo(
      pet,
      spot.x,
      spot.y,
      { element: spot.element, offsetX: spot.offsetX },
      bounds,
    );
    return true;
  }

  if (allowWalk) {
    const fallback = pickNearestPerchSpot(pet.x, pet.y, bounds, excludeElement);
    if (fallback) {
      startWalkToPerch(pet, fallback, bounds);
      return true;
    }
  }
  return false;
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
  canShred: boolean,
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
      if (tryApproachPerch(pet, bounds, pet.perchedOn.element, false)) {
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

  if (canShred && pet.shredCooldownMs <= 0 && roll < 0.24) {
    if (tryJumpToShredCard(pet, bounds, false)) {
      return;
    }
  }

  if (NEW_YEAR_THEME_ENABLED && pet.snowPlayCooldownMs <= 0 && roll < 0.16) {
    tryJumpToSnowPlay(pet, bounds);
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
    if (tryApproachPerch(pet, bounds, null, true)) {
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

function stepSnowPlay(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  pet.snowPlayElapsedMs += dtMs;
  const cyclePos = (pet.snowPlayElapsedMs % SNOW_PLAY_CYCLE_MS) / SNOW_PLAY_CYCLE_MS;

  if (cyclePos < 0.22) {
    pet.frameIndex = 0;
    pet.y = pet.snowPlayBaseY;
  } else if (cyclePos < 0.5) {
    pet.frameIndex = 1;
    const up = (cyclePos - 0.22) / 0.28;
    pet.y = Math.max(bounds.minY, pet.snowPlayBaseY - Math.sin(up * Math.PI * 0.5) * 24);
  } else if (cyclePos < 0.78) {
    pet.frameIndex = 2;
    const down = (cyclePos - 0.5) / 0.28;
    pet.y = Math.max(bounds.minY, pet.snowPlayBaseY - Math.cos(down * Math.PI * 0.5) * 24);
  } else {
    pet.frameIndex = 3;
    pet.y = pet.snowPlayBaseY;
  }

  pet.snowParticleCooldownMs -= dtMs;
  if (pet.snowParticleCooldownMs <= 0 && (pet.frameIndex === 1 || pet.frameIndex === 2)) {
    spawnParticle(pet, 'snow', -randomRange(8, 24), bounds.drawSize);
    spawnParticle(pet, 'snow', randomRange(8, 24), bounds.drawSize);
    pet.snowParticleCooldownMs = randomRange(135, 200);
  }

  if (pet.snowPlayElapsedMs >= SNOW_PLAY_DURATION_MS) {
    pet.y = clampY(pet.snowPlayBaseY, bounds);
    pet.snowPlayCooldownMs = randomRange(18_000, 30_000);
    setBehavior(pet, 'idle', randomRange(1400, 2600));
  }
}

function stepShred(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  const target = pet.activeShred;
  if (!target || !target.element.isConnected) {
    releaseActiveShred(pet);
    setBehavior(pet, 'idle', 900);
    return;
  }

  pet.shredElapsedMs += dtMs;
  const progress = Math.min(1, pet.shredElapsedMs / SHRED_DURATION_MS);
  const rect = target.element.getBoundingClientRect();
  const docLeft = rect.left + window.scrollX;
  const docTop = rect.top + window.scrollY;
  const baseX = clampX(docLeft + rect.width * target.clawRatioX, bounds);
  const startY = Math.max(bounds.minY, docTop + Math.min(68, rect.height * 0.32));
  const endY = Math.min(bounds.height - PET_PADDING_BOTTOM, docTop + rect.height - 6);

  const shakeX = Math.sin(pet.shredElapsedMs * 0.032) * 3.5;
  pet.x = baseX + shakeX;
  pet.y = startY + (endY - startY) * progress;

  const frameDuration = BEHAVIOR_FRAME_MS.shred;
  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= frameDuration) {
    pet.frameElapsedMs %= frameDuration;
    pet.frameIndex = (pet.frameIndex + 1) % SPRITE_COLS;
  }

  setCardShredProgress(target.element, progress);

  pet.shredParticleCooldownMs -= dtMs;
  if (pet.shredParticleCooldownMs <= 0) {
    spawnParticle(pet, 'shred', randomRange(-24, 24), bounds.drawSize);
    pet.shredParticleCooldownMs = randomRange(110, 190);
  }

  if (progress >= 1) {
    releaseActiveShred(pet);
    pet.shredCooldownMs = randomRange(16_000, 26_000);
    const hopDir = Math.random() < 0.5 ? -1 : 1;
    const landX = clampX(pet.x + hopDir * randomRange(60, 120), bounds);
    const landY = clampY(pet.y + randomRange(28, 65), bounds);
    startJumpTo(pet, landX, landY, null, bounds);
  }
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
  const t = pet.bowElapsedMs;

  if (t < 320) {
    pet.frameIndex = 0; // Reaching up to crown
  } else if (t < 640) {
    pet.frameIndex = 1; // Lifting crown off head
  } else if (t < 1520) {
    pet.frameIndex = 2; // Deep royal bow holding crown
  } else if (t < 1780) {
    pet.frameIndex = 1; // Raising crown back up
  } else {
    pet.frameIndex = 3; // Warm smile with crown back on head
  }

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
    if (pet.targetSnowPlay) {
      startSnowPlay(pet, bounds.drawSize);
      return;
    }
    if (pet.targetShred) {
      if (pet.targetShred.element.isConnected) {
        startShredOnCard(pet, pet.targetShred);
      } else {
        pet.targetShred = null;
        startRandomStroll(pet, bounds);
      }
      return;
    }
    if (pet.targetPerch) {
      landOnPerch(pet, canRead);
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
  canRead: boolean,
): void {
  if (pet.targetPerch) {
    const live = resolvePerchCoords(
      pet.targetPerch.element,
      pet.targetPerch.offsetX,
      bounds,
    );
    if (live) {
      pet.targetX = live.x;
      pet.targetY = live.y;
    } else {
      pet.targetPerch = null;
    }
  }

  const dx = pet.targetX - pet.x;
  const dy = pet.targetY - pet.y;
  const dist = Math.hypot(dx, dy);
  const step = (WALK_SPEED_PX_PER_SEC * dtMs) / 1000;

  if (dist <= step) {
    pet.x = pet.targetX;
    pet.y = pet.targetY;
    if (pet.targetPerch) {
      landOnPerch(pet, canRead);
      return;
    }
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
    if (p.kind === 'shred') {
      p.vy += 120 * dtSec;
    } else if (p.kind === 'snow') {
      p.vy += 185 * dtSec;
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
    shredCooldownMs: 6000,
    shredElapsedMs: 0,
    shredParticleCooldownMs: 0,
    targetShred: null,
    activeShred: null,
    snowPlayCooldownMs: 7000,
    snowPlayElapsedMs: 0,
    snowPlayBaseY: startY,
    snowParticleCooldownMs: 0,
    targetSnowPlay: false,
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
    pet.behavior !== 'read' &&
    pet.behavior !== 'shred' &&
    pet.behavior !== 'snowPlay'
  ) {
    pet.stateTimerMs = 200;
  }
}

export function triggerPetHappy(pet: PetEntity): void {
  if (pet.jump) return;
  releaseActiveShred(pet);
  pet.targetShred = null;
  pet.targetSnowPlay = false;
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
  canShred: boolean,
): void {
  releaseActiveShred(pet);
  pet.targetShred = null;
  pet.targetSnowPlay = false;
  pet.jump = null;
  pet.targetPerch = null;

  if (command === 'summon') {
    const viewCenterX = clampX(window.scrollX + window.innerWidth / 2, bounds);
    const viewCenterY = clampY(window.scrollY + window.innerHeight * 0.6, bounds);
    pet.perchedOn = null;
    startJumpTo(pet, viewCenterX, viewCenterY, null, bounds);
    return;
  }

  if (command === 'snow' && NEW_YEAR_THEME_ENABLED) {
    pet.snowPlayCooldownMs = 0;
    tryJumpToSnowPlay(pet, bounds);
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

  if (command === 'shred' && canShred) {
    pet.shredCooldownMs = 0;
    if (!tryJumpToShredCard(pet, bounds, true, true)) {
      tryJumpToShredCard(pet, bounds, false, true);
    }
    return;
  }

  if (command === 'perchWalk') {
    const nearest = pickNearestPerchSpot(pet.x, pet.y, bounds, pet.perchedOn?.element ?? null);
    if (nearest) {
      startWalkToPerch(pet, nearest, bounds);
    } else {
      startRandomStroll(pet, bounds);
    }
    return;
  }

  if (command === 'perch') {
    if (!tryApproachPerch(pet, bounds, pet.perchedOn?.element ?? null, !pet.perchedOn)) {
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
  canShred: boolean,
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
  if (pet.shredCooldownMs > 0) {
    pet.shredCooldownMs = Math.max(0, pet.shredCooldownMs - dtMs);
  }
  if (pet.snowPlayCooldownMs > 0) {
    pet.snowPlayCooldownMs = Math.max(0, pet.snowPlayCooldownMs - dtMs);
  }

  if (reducedMotion) {
    releaseActiveShred(pet);
    pet.targetSnowPlay = false;
    pet.behavior = pet.perchedOn ? 'sit' : 'idle';
    pet.frameIndex = 0;
    return;
  }

  if (pet.behavior === 'snowPlay') {
    stepSnowPlay(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'shred') {
    if (!canShred) {
      releaseActiveShred(pet);
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepShred(pet, dtMs, bounds);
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
    stepWalk(pet, dtMs, bounds, autoBehavior, canRead);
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
        canShred,
      );
    }
  }
}
