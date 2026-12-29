import { startCardGnaw } from './petCardGnawer';
import { startCardShred } from './petCardShredder';
import {
  pickGameCardToGnaw,
  pickGameCardToShred,
  pickNearestPerchSpot,
  pickRandomPerchSpot,
  type PerchSpot,
} from './petPerches';
import {
  PET_PADDING_BOTTOM,
  type PetCapabilities,
  type PetEntity,
  type PetGnawTarget,
  type PetPerchRef,
  type PetPointerState,
  type PetShredTarget,
  type PetWorldBounds,
} from './petTypes';
import {
  releaseActiveThrone,
  startRoyalThrone,
  startThrowMoney,
} from './petRoyalActions';
import { releaseActivePool, startLoonPool } from './petPoolActions';
import { startSnowyOwlFly } from './petFlyActions';
import { startOwlWizardMagic } from './petWizardActions';
import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';
import {
  BOW_DURATION_MS,
  clamp,
  clampX,
  clampY,
  DAM_BUILD_DURATION_MS,
  GNAW_DURATION_MS,
  GUITAR_DURATION_MS,
  isPointerChaseable,
  MAX_STROLL_PX,
  MIN_STROLL_PX,
  randomRange,
  READ_DURATION_MS,
  releaseActiveGnaw,
  releaseActiveShred,
  releaseBuildingDam,
  setBehavior,
  SHOOT_DURATION_MS,
  SHRED_DURATION_MS,
  SNOW_PLAY_DURATION_MS,
  spawnParticle,
} from './petEngineCore';

export function startSnowPlay(pet: PetEntity, drawSize: number): void {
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

export function tryJumpToSnowPlay(pet: PetEntity, bounds: PetWorldBounds): void {
  releaseActiveShred(pet);
  releaseActiveThrone(pet);
  releaseActivePool(pet);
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


export function startShredOnCard(pet: PetEntity, target: PetShredTarget): void {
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

export function tryJumpToShredCard(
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

export function startGnawOnCard(pet: PetEntity, target: PetGnawTarget): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.perchedOn = null;
  pet.targetGnaw = null;
  pet.activeGnaw = target;
  pet.gnawElapsedMs = 0;
  pet.gnawParticleCooldownMs = 100;
  pet.facing = target.side === 'left' ? 'right' : 'left';
  startCardGnaw(target.element, target.side, target.biteRatioY);
  setBehavior(pet, 'gnaw', GNAW_DURATION_MS);
}

export function tryJumpToGnawCard(
  pet: PetEntity,
  bounds: PetWorldBounds,
  preferViewport: boolean,
  ignoreDistance = false,
): boolean {
  const card = pickGameCardToGnaw(pet.x, pet.y, bounds, preferViewport, ignoreDistance);
  if (!card) return false;

  releaseActiveGnaw(pet);
  releaseBuildingDam(pet);
  pet.targetBuildDam = false;
  pet.targetGnaw = {
    element: card.element,
    side: card.side,
    biteRatioY: card.biteRatioY,
  };
  startJumpTo(pet, card.standX, card.standY, null, bounds);
  return true;
}

export function startBuildDam(pet: PetEntity, drawSize: number): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.perchedOn = null;
  pet.targetBuildDam = false;
  pet.damElapsedMs = 0;
  pet.damParticleCooldownMs = 140;
  const dir = pet.facing === 'right' ? 1 : -1;
  pet.dam = {
    x: pet.x + dir * Math.round(drawSize * 0.78),
    y: pet.y,
    progress: 0,
    phase: 'building',
    ageMs: 0,
    fadeElapsedMs: 0,
  };
  setBehavior(pet, 'buildDam', DAM_BUILD_DURATION_MS);
  spawnParticle(pet, 'woodchip', dir * 18, drawSize);
}

export function tryJumpToBuildDam(pet: PetEntity, bounds: PetWorldBounds): void {
  releaseActiveShred(pet);
  releaseActiveGnaw(pet);
  releaseBuildingDam(pet);
  releaseActiveThrone(pet);
  releaseActivePool(pet);
  pet.targetShred = null;
  pet.targetGnaw = null;
  pet.perchedOn = null;
  pet.targetBuildDam = true;
  const damX = clampX(
    window.scrollX + window.innerWidth * (0.24 + Math.random() * 0.52),
    bounds,
  );
  const damY = clampY(
    window.scrollY + window.innerHeight - PET_PADDING_BOTTOM,
    bounds,
  );
  startJumpTo(pet, damX, damY, null, bounds);
}

export function startRead(pet: PetEntity): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.readElapsedMs = 0;
  setBehavior(pet, 'read', READ_DURATION_MS);
}

export function startGuitar(pet: PetEntity): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.guitarElapsedMs = 0;
  pet.guitarNoteCooldownMs = 750;
  setBehavior(pet, 'guitar', GUITAR_DURATION_MS);
}

export function startBow(pet: PetEntity, drawSize: number): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.bowElapsedMs = 0;
  setBehavior(pet, 'bow', BOW_DURATION_MS);
  spawnParticle(pet, 'sparkle', -10, drawSize);
  spawnParticle(pet, 'sparkle', 10, drawSize);
}

export function startShoot(pet: PetEntity, bounds: PetWorldBounds): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.shootElapsedMs = 0;
  pet.arrowFired = false;
  // Face toward the side with more room so the arrow flies visibly across the screen
  if (pet.x < 160) pet.facing = 'right';
  else if (pet.x > bounds.width - 160) pet.facing = 'left';
  setBehavior(pet, 'shoot', SHOOT_DURATION_MS);
}

export const WALK_TO_PERCH_NEAR_PX = 180;
export const WALK_TO_PERCH_MAX_PX = 380;

export function landOnPerch(pet: PetEntity, canRead: boolean): void {
  if (!pet.targetPerch) return;
  pet.perchedOn = pet.targetPerch;
  pet.targetPerch = null;
  if (canRead && Math.random() < 0.5) {
    startRead(pet);
  } else {
    setBehavior(pet, 'sit', randomRange(4500, 8200));
  }
}

export function startWalkToPerch(pet: PetEntity, spot: PerchSpot, bounds: PetWorldBounds): void {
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

export function tryApproachPerch(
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

export function startJumpTo(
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

export function startChase(pet: PetEntity, pointer: PetPointerState | null, bounds: PetWorldBounds): void {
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

export function startRandomStroll(pet: PetEntity, bounds: PetWorldBounds): void {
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

export function pickNextAutonomousState(
  pet: PetEntity,
  bounds: PetWorldBounds,
  pointer: PetPointerState | null,
  nowMs: number,
  caps: PetCapabilities,
): void {
  const roll = Math.random();

  if (pet.perchedOn) {
    if (caps.canRead && pet.readCooldownMs <= 0 && roll < 0.36) {
      startRead(pet);
      return;
    }
    if (caps.canPlayGuitar && pet.guitarCooldownMs <= 0 && roll < 0.24) {
      startGuitar(pet);
      return;
    }
    if (caps.canThrowMoney && pet.moneyCooldownMs <= 0 && roll < 0.16) {
      startThrowMoney(pet, bounds.drawSize, Boolean(caps.speechEnabled));
      return;
    }
    if (caps.canBow && pet.bowCooldownMs <= 0 && roll < 0.26) {
      startBow(pet, bounds.drawSize);
      return;
    }
    if (caps.canShoot && pet.shootCooldownMs <= 0 && roll < 0.38) {
      startShoot(pet, bounds);
      return;
    }
    if (caps.canSitThrone && pet.throneCooldownMs <= 0 && !pet.throne && roll < 0.46) {
      startRoyalThrone(pet, bounds);
      return;
    }
    if (caps.canSwimPool && pet.poolCooldownMs <= 0 && !pet.pool && roll < 0.34) {
      startLoonPool(pet, bounds);
      return;
    }
    if (caps.canFly && pet.flyCooldownMs <= 0 && roll < 0.5) {
      startSnowyOwlFly(pet, bounds, Boolean(caps.speechEnabled));
      return;
    }
    if (caps.canCastMagic && pet.wizardCooldownMs <= 0 && roll < 0.62) {
      startOwlWizardMagic(pet, bounds.drawSize, Boolean(caps.speechEnabled));
      return;
    }
    if (pet.behavior === 'sit' && roll < 0.56) {
      pet.sleepParticleCooldownMs = 450;
      setBehavior(pet, 'sleep', randomRange(4500, 7500));
      return;
    }
    if (roll < 0.64) {
      if (tryApproachPerch(pet, bounds, pet.perchedOn.element, false)) {
        return;
      }
    }
    pet.perchCooldownMs = randomRange(14_000, 24_000);
    startRandomStroll(pet, bounds);
    return;
  }

  if (caps.canPlayGuitar && pet.guitarCooldownMs <= 0 && roll < 0.22) {
    startGuitar(pet);
    return;
  }

  if (caps.canSitThrone && pet.throneCooldownMs <= 0 && !pet.throne && roll < 0.15) {
    startRoyalThrone(pet, bounds);
    return;
  }

  if (caps.canSwimPool && pet.poolCooldownMs <= 0 && !pet.pool && roll < 0.24) {
    startLoonPool(pet, bounds);
    return;
  }

  if (caps.canFly && pet.flyCooldownMs <= 0 && roll < 0.2) {
    startSnowyOwlFly(pet, bounds, Boolean(caps.speechEnabled));
    return;
  }

  if (caps.canCastMagic && pet.wizardCooldownMs <= 0 && roll < 0.34) {
    startOwlWizardMagic(pet, bounds.drawSize, Boolean(caps.speechEnabled));
    return;
  }

  if (caps.canThrowMoney && pet.moneyCooldownMs <= 0 && roll < 0.27) {
    startThrowMoney(pet, bounds.drawSize, Boolean(caps.speechEnabled));
    return;
  }

  if (caps.canBow && pet.bowCooldownMs <= 0 && roll < 0.35) {
    startBow(pet, bounds.drawSize);
    return;
  }

  if (caps.canShoot && pet.shootCooldownMs <= 0 && roll < 0.46) {
    startShoot(pet, bounds);
    return;
  }

  if (caps.canShred && pet.shredCooldownMs <= 0 && roll < 0.24) {
    if (tryJumpToShredCard(pet, bounds, false)) {
      return;
    }
  }

  if (caps.canGnaw && pet.gnawCooldownMs <= 0 && roll < 0.22) {
    if (tryJumpToGnawCard(pet, bounds, false)) {
      return;
    }
  }

  if (caps.canBuildDam && pet.damCooldownMs <= 0 && !pet.dam && roll < 0.34) {
    tryJumpToBuildDam(pet, bounds);
    return;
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

