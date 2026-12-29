import { setCardGnawProgress } from './petCardGnawer';
import { setCardShredProgress } from './petCardShredder';
import type { PetId } from './petCatalog';
import { pickPetSpeech } from './petSpeech';
import { resolvePerchCoords } from './petPerches';
import {
  BEHAVIOR_FRAME_MS,
  PET_PADDING_BOTTOM,
  SPRITE_COLS,
  type PetEntity,
  type PetPointerState,
  type PetWorldBounds,
} from './petTypes';
import {
  landOnPerch,
  startBuildDam,
  startGnawOnCard,
  startJumpTo,
  startRandomStroll,
  startShredOnCard,
  startSnowPlay,
} from './petBehaviors';
import {
  BOW_DURATION_MS,
  CATCH_DISTANCE_PX,
  CHASE_SPEED_PX_PER_SEC,
  clamp,
  clampX,
  clampY,
  DAM_BUILD_DURATION_MS,
  DRAG_FOLLOW_RATE,
  DRAG_TILT_DAMPING,
  DRAG_TILT_MAX_RAD,
  DRAG_TILT_SPRING,
  GNAW_DURATION_MS,
  GUITAR_DURATION_MS,
  isPointerChaseable,
  randomRange,
  READ_DURATION_MS,
  releaseActiveGnaw,
  releaseActiveShred,
  releaseBuildingDam,
  setBehavior,
  SHOOT_DURATION_MS,
  SHOOT_FIRE_AT_MS,
  showPetSpeech,
  SHRED_DURATION_MS,
  SNOW_PLAY_CYCLE_MS,
  SNOW_PLAY_DURATION_MS,
  spawnArrow,
  spawnParticle,
  syncActivePerch,
  WALK_SPEED_PX_PER_SEC,
} from './petEngineCore';

function spawnDirectionalSnow(
  pet: PetEntity,
  offsetX: number,
  vxMin: number,
  vxMax: number,
  vyMin: number,
  vyMax: number,
  heightFactor: number,
  drawSize: number,
): void {
  pet.particles.push({
    id: pet.nextParticleId++,
    kind: 'snow',
    x: pet.x + offsetX,
    y: pet.y - Math.round(drawSize * heightFactor) + randomRange(-8, 8),
    vx: randomRange(vxMin, vxMax),
    vy: randomRange(vyMin, vyMax),
    ageMs: 0,
    maxAgeMs: randomRange(720, 1150),
  });
}

export function stepSnowPlay(
  pet: PetEntity,
  petId: PetId,
  dtMs: number,
  bounds: PetWorldBounds,
): void {
  pet.snowPlayElapsedMs += dtMs;

  if (petId === 'horse') {
    const cycleMs = 740;
    const frame = Math.floor(((pet.snowPlayElapsedMs % cycleMs) / cycleMs) * 4) % 4;
    pet.frameIndex = frame;
    pet.y = pet.snowPlayBaseY;

    pet.snowParticleCooldownMs -= dtMs;
    if (pet.snowParticleCooldownMs <= 0 && (frame === 1 || frame === 2)) {
      const backDir = pet.facing === 'right' ? -1 : 1;
      const vxA = backDir > 0 ? 68 : -165;
      const vxB = backDir > 0 ? 165 : -68;
      spawnDirectionalSnow(
        pet,
        backDir * randomRange(18, 36),
        vxA,
        vxB,
        -125,
        -42,
        0.22,
        bounds.drawSize,
      );
      spawnDirectionalSnow(
        pet,
        backDir * randomRange(22, 42),
        vxA,
        vxB,
        -95,
        -28,
        0.16,
        bounds.drawSize,
      );
      pet.snowParticleCooldownMs = randomRange(130, 185);
    }
  } else if (petId === 'snowy-owl' || petId === 'royal-owl') {
    const cycleMs = 1040;
    const frame = Math.floor(((pet.snowPlayElapsedMs % cycleMs) / cycleMs) * 8) % 8;
    pet.frameIndex = frame;
    pet.y = pet.snowPlayBaseY;

    pet.snowParticleCooldownMs -= dtMs;
    if (pet.snowParticleCooldownMs <= 0 && frame >= 2 && frame <= 5) {
      spawnDirectionalSnow(
        pet,
        -randomRange(16, 30),
        -135,
        -48,
        -125,
        -44,
        0.26,
        bounds.drawSize,
      );
      spawnDirectionalSnow(
        pet,
        randomRange(16, 30),
        48,
        135,
        -125,
        -44,
        0.26,
        bounds.drawSize,
      );
      pet.snowParticleCooldownMs = randomRange(145, 200);
    }
  } else {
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
  }

  if (pet.snowPlayElapsedMs >= SNOW_PLAY_DURATION_MS) {
    pet.y = clampY(pet.snowPlayBaseY, bounds);
    pet.snowPlayCooldownMs = randomRange(18_000, 30_000);
    setBehavior(pet, 'idle', randomRange(1400, 2600));
  }
}

export function stepShred(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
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

export function stepGnaw(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  const target = pet.activeGnaw;
  if (!target || !target.element.isConnected) {
    releaseActiveGnaw(pet);
    setBehavior(pet, 'idle', 900);
    return;
  }

  pet.gnawElapsedMs += dtMs;
  const progress = Math.min(1, pet.gnawElapsedMs / GNAW_DURATION_MS);
  const rect = target.element.getBoundingClientRect();
  const docLeft = rect.left + window.scrollX;
  const docRight = docLeft + rect.width;
  const docTop = rect.top + window.scrollY;
  const edgeOffset = Math.round(bounds.drawSize * 0.34);
  const baseX = clampX(
    target.side === 'left' ? docLeft - edgeOffset : docRight + edgeOffset,
    bounds,
  );
  const baseY = clampY(
    docTop + rect.height * target.biteRatioY + bounds.drawSize * 0.36,
    bounds,
  );

  const dir = target.side === 'left' ? 1 : -1;
  pet.facing = target.side === 'left' ? 'right' : 'left';
  pet.x = baseX;
  pet.y = baseY;

  const frameDuration = BEHAVIOR_FRAME_MS.gnaw;
  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= frameDuration) {
    pet.frameElapsedMs %= frameDuration;
    pet.frameIndex = (pet.frameIndex + 1) % 6;
  }

  setCardGnawProgress(target.element, progress);

  pet.gnawParticleCooldownMs -= dtMs;
  if (pet.gnawParticleCooldownMs <= 0) {
    spawnParticle(pet, 'woodchip', dir * Math.round(bounds.drawSize * 0.28), bounds.drawSize);
    pet.gnawParticleCooldownMs = randomRange(105, 180);
  }

  if (progress >= 1) {
    releaseActiveGnaw(pet);
    pet.gnawCooldownMs = randomRange(15_000, 24_000);
    const hopX = clampX(pet.x - dir * randomRange(55, 110), bounds);
    const hopY = clampY(pet.y + randomRange(18, 52), bounds);
    startJumpTo(pet, hopX, hopY, null, bounds);
  }
}

export function stepBuildDam(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
  if (!pet.dam) {
    setBehavior(pet, 'idle', 900);
    return;
  }

  pet.damElapsedMs += dtMs;
  const progress = Math.min(1, pet.damElapsedMs / DAM_BUILD_DURATION_MS);
  pet.dam.progress = progress;

  if (progress < 0.78) {
    const frameDuration = BEHAVIOR_FRAME_MS.buildDam;
    pet.frameElapsedMs += dtMs;
    if (pet.frameElapsedMs >= frameDuration) {
      pet.frameElapsedMs %= frameDuration;
      pet.frameIndex = (pet.frameIndex + 1) % 4;
    }
  } else if (progress < 0.9) {
    pet.frameIndex = 4;
  } else {
    pet.frameIndex = 5;
  }

  const dir = pet.facing === 'right' ? 1 : -1;
  pet.damParticleCooldownMs -= dtMs;
  if (pet.damParticleCooldownMs <= 0) {
    spawnParticle(pet, 'woodchip', dir * randomRange(14, 34), bounds.drawSize);
    pet.damParticleCooldownMs = randomRange(190, 310);
  }

  if (progress >= 1) {
    pet.dam.phase = 'standing';
    pet.dam.ageMs = 0;
    pet.damCooldownMs = randomRange(22_000, 34_000);
    spawnParticle(pet, 'sparkle', -12, bounds.drawSize);
    spawnParticle(pet, 'sparkle', 12, bounds.drawSize);
    setBehavior(pet, 'happy', 1500);
  }
}

export function stepFetchTreat(
  pet: PetEntity,
  petId: PetId,
  dtMs: number,
  bounds: PetWorldBounds,
): void {
  const treat = pet.treat;
  if (!treat) {
    setBehavior(pet, 'idle', 1000);
    return;
  }

  const dx = treat.x - pet.x;
  const dy = treat.y - pet.y;
  const dist = Math.hypot(dx, dy);

  if (dist <= CATCH_DISTANCE_PX) {
    pet.treat = null;
    setBehavior(pet, 'happy', 1750);
    spawnParticle(pet, 'heart', -14, bounds.drawSize);
    spawnParticle(pet, 'heart', 12, bounds.drawSize);
    spawnParticle(pet, 'sparkle', 0, bounds.drawSize);
    showPetSpeech(pet, pickPetSpeech(petId, 'treat'));
    return;
  }

  const frameDuration = BEHAVIOR_FRAME_MS.fetchTreat;
  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= frameDuration) {
    pet.frameElapsedMs %= frameDuration;
    pet.frameIndex = (pet.frameIndex + 1) % SPRITE_COLS;
  }

  const step = (CHASE_SPEED_PX_PER_SEC * 1.15 * dtMs) / 1000;
  pet.x = clampX(pet.x + (dx / dist) * Math.min(step, dist), bounds);
  pet.y = clampY(pet.y + (dy / dist) * Math.min(step, dist), bounds);
  if (Math.abs(dx) > 6) {
    pet.facing = dx >= 0 ? 'right' : 'left';
  }
}

export function stepRead(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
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

export function stepGuitar(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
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

export function stepBow(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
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

export function stepShoot(pet: PetEntity, dtMs: number, bounds: PetWorldBounds): void {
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

export function stepJump(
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
    if (pet.targetBuildDam) {
      startBuildDam(pet, bounds.drawSize);
      return;
    }
    if (pet.targetGnaw) {
      if (pet.targetGnaw.element.isConnected) {
        startGnawOnCard(pet, pet.targetGnaw);
      } else {
        pet.targetGnaw = null;
        startRandomStroll(pet, bounds);
      }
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

export function stepChase(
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

export function stepWalk(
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


export function stepDrag(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
  reducedMotion: boolean,
): void {
  const dtSec = Math.max(0.001, dtMs / 1000);
  const followAlpha = reducedMotion ? 1 : 1 - Math.exp(-DRAG_FOLLOW_RATE * dtSec);
  const prevX = pet.x;
  const prevY = pet.y;

  pet.x = clampX(pet.x + (pet.dragTargetX - pet.x) * followAlpha, bounds);
  pet.y = clampY(pet.y + (pet.dragTargetY - pet.y) * followAlpha, bounds);

  const instVx = (pet.x - prevX) / dtSec;
  const instVy = (pet.y - prevY) / dtSec;
  pet.dragVx += (instVx - pet.dragVx) * Math.min(1, dtSec * 14);
  pet.dragVy += (instVy - pet.dragVy) * Math.min(1, dtSec * 14);

  if (Math.abs(pet.dragVx) > 45) {
    pet.facing = pet.dragVx >= 0 ? 'right' : 'left';
  }

  if (reducedMotion) {
    pet.dragTilt = 0;
    pet.dragTiltVel = 0;
    pet.dragLift = 1;
    pet.frameIndex = 0;
    return;
  }

  pet.dragLift = Math.min(1, pet.dragLift + dtSec * 7.5);
  const targetTilt = clamp(-pet.dragVx * 0.00055, -DRAG_TILT_MAX_RAD, DRAG_TILT_MAX_RAD);
  const accel =
    (targetTilt - pet.dragTilt) * DRAG_TILT_SPRING - pet.dragTiltVel * DRAG_TILT_DAMPING;
  pet.dragTiltVel += accel * dtSec;
  pet.dragTilt = clamp(
    pet.dragTilt + pet.dragTiltVel * dtSec,
    -DRAG_TILT_MAX_RAD * 1.25,
    DRAG_TILT_MAX_RAD * 1.25,
  );

  const frameDuration = BEHAVIOR_FRAME_MS.drag;
  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= frameDuration) {
    pet.frameElapsedMs %= frameDuration;
    pet.frameIndex = (pet.frameIndex + 1) % SPRITE_COLS;
  }
}

