import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';
import type { PetId } from './petCatalog';
import { pickNearestPerchSpot } from './petPerches';
import { pickPetSpeech, pickPetTreatEmoji } from './petSpeech';
import {
  BEHAVIOR_FRAME_MS,
  SPRITE_COLS,
  type PetAdminCommand,
  type PetCapabilities,
  type PetEntity,
  type PetPointerState,
  type PetWorldBounds,
} from './petTypes';
import {
  releaseActiveThrone,
  startRoyalThrone,
  startThrowMoney,
  stepRoyalThrone,
  stepThrowMoney,
  updateFadingThrone,
} from './petRoyalActions';
import {
  releaseActivePool,
  startLoonPool,
  stepLoonPool,
  updateFadingPool,
} from './petPoolActions';
import { startSnowyOwlFly, stepSnowyOwlFly } from './petFlyActions';
import { startOwlWizardMagic, stepOwlWizardMagic } from './petWizardActions';
import {
  pickNextAutonomousState,
  startBow,
  startChase,
  startGuitar,
  startJumpTo,
  startRandomStroll,
  startRead,
  startShoot,
  startWalkToPerch,
  tryApproachPerch,
  tryJumpToBuildDam,
  tryJumpToGnawCard,
  tryJumpToShredCard,
  tryJumpToSnowPlay,
} from './petBehaviors';
import {
  clamp,
  clampX,
  clampY,
  DRAG_PERCH_SNAP_PX,
  randomRange,
  releaseActiveGnaw,
  releaseActiveShred,
  releaseBuildingDam,
  setBehavior,
  showPetSpeech,
  spawnParticle,
  syncActivePerch,
  updateParticlesAndArrows,
  updatePetDam,
  updatePetSpeechAndTreat,
} from './petEngineCore';
import {
  stepBow,
  stepBuildDam,
  stepChase,
  stepDrag,
  stepFetchTreat,
  stepGnaw,
  stepGuitar,
  stepJump,
  stepRead,
  stepShoot,
  stepShred,
  stepSnowPlay,
  stepWalk,
} from './petSteps';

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
    gnawCooldownMs: 6000,
    gnawElapsedMs: 0,
    gnawParticleCooldownMs: 0,
    targetGnaw: null,
    activeGnaw: null,
    damCooldownMs: 9000,
    damElapsedMs: 0,
    damParticleCooldownMs: 0,
    targetBuildDam: false,
    dam: null,
    moneyCooldownMs: 5500,
    moneyElapsedMs: 0,
    moneyParticleCooldownMs: 0,
    throneCooldownMs: 8500,
    throneSparkleCooldownMs: 0,
    throne: null,
    poolCooldownMs: 7500,
    poolSplashCooldownMs: 0,
    pool: null,
    flyCooldownMs: 8000,
    flySparkleCooldownMs: 0,
    fly: null,
    wizardCooldownMs: 6500,
    wizardElapsedMs: 0,
    wizardSparkleCooldownMs: 0,
    speech: null,
    treat: null,
    snowPlayCooldownMs: 7000,
    snowPlayElapsedMs: 0,
    snowPlayBaseY: startY,
    snowParticleCooldownMs: 0,
    targetSnowPlay: false,
    targetPerch: null,
    perchedOn: null,
    jump: null,
    dragTargetX: startX,
    dragTargetY: startY,
    dragVx: 0,
    dragVy: 0,
    dragTilt: 0,
    dragTiltVel: 0,
    dragLift: 0,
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
    pet.behavior !== 'gnaw' &&
    pet.behavior !== 'buildDam' &&
    pet.behavior !== 'throwMoney' &&
    pet.behavior !== 'throne' &&
    pet.behavior !== 'pool' &&
    pet.behavior !== 'fetchTreat' &&
    pet.behavior !== 'snowPlay' &&
    pet.behavior !== 'fly' &&
    pet.behavior !== 'wizard' &&
    pet.behavior !== 'drag'
  ) {
    pet.stateTimerMs = 200;
  }
}

export function triggerPetHappy(pet: PetEntity, petId?: PetId): void {
  if (pet.jump || pet.behavior === 'drag') return;
  releaseActiveShred(pet);
  releaseActiveGnaw(pet);
  releaseBuildingDam(pet);
  releaseActiveThrone(pet);
  releaseActivePool(pet);
  pet.targetShred = null;
  pet.targetGnaw = null;
  pet.targetBuildDam = false;
  pet.targetSnowPlay = false;
  pet.targetPerch = null;
  pet.fly = null;
  pet.treat = null;
  setBehavior(pet, 'happy', 1750);
  spawnParticle(pet, 'heart', -12);
  spawnParticle(pet, 'heart', 10);
  if (petId) {
    showPetSpeech(pet, pickPetSpeech(petId, 'click'));
  }
}

export function throwPetTreat(
  pet: PetEntity,
  petId: PetId,
  x: number,
  y: number,
  bounds: PetWorldBounds,
): void {
  if (pet.behavior === 'drag') return;
  releaseActiveShred(pet);
  releaseActiveGnaw(pet);
  releaseBuildingDam(pet);
  releaseActiveThrone(pet);
  releaseActivePool(pet);
  pet.targetShred = null;
  pet.targetGnaw = null;
  pet.targetBuildDam = false;
  pet.targetSnowPlay = false;
  pet.targetPerch = null;
  pet.perchedOn = null;
  pet.jump = null;
  pet.fly = null;

  const tx = clampX(x, bounds);
  const ty = clampY(y, bounds);
  pet.treat = { x: tx, y: ty, emoji: pickPetTreatEmoji(petId), ageMs: 0 };
  pet.targetX = tx;
  pet.targetY = ty;
  if (Math.abs(tx - pet.x) > 4) {
    pet.facing = tx >= pet.x ? 'right' : 'left';
  }
  setBehavior(pet, 'fetchTreat', 9000);
}

export function startPetDrag(
  pet: PetEntity,
  x: number,
  y: number,
  bounds: PetWorldBounds,
  petId?: PetId,
): void {
  releaseActiveShred(pet);
  releaseActiveGnaw(pet);
  releaseBuildingDam(pet);
  releaseActiveThrone(pet);
  releaseActivePool(pet);
  pet.targetShred = null;
  pet.targetGnaw = null;
  pet.targetBuildDam = false;
  pet.targetSnowPlay = false;
  pet.treat = null;
  pet.targetPerch = null;
  pet.perchedOn = null;
  pet.jump = null;
  pet.fly = null;
  pet.dragTargetX = clampX(x, bounds);
  pet.dragTargetY = clampY(y, bounds);
  pet.dragVx = 0;
  pet.dragVy = 0;
  pet.dragTilt = 0;
  pet.dragTiltVel = 0;
  pet.dragLift = 0;
  setBehavior(pet, 'drag', 0);
  spawnParticle(pet, 'sparkle', -12, bounds.drawSize);
  spawnParticle(pet, 'sparkle', 12, bounds.drawSize);
  if (petId) {
    showPetSpeech(pet, pickPetSpeech(petId, 'drag'), 2200);
  }
}

export function movePetDrag(
  pet: PetEntity,
  x: number,
  y: number,
  bounds: PetWorldBounds,
): void {
  if (pet.behavior !== 'drag') return;
  pet.dragTargetX = clampX(x, bounds);
  pet.dragTargetY = clampY(y, bounds);
}

export function endPetDrag(pet: PetEntity, bounds: PetWorldBounds): void {
  if (pet.behavior !== 'drag') return;
  const vx = pet.dragVx;
  const vy = pet.dragVy;
  pet.dragTilt = 0;
  pet.dragTiltVel = 0;
  pet.dragLift = 0;
  pet.dragVx = 0;
  pet.dragVy = 0;

  const nearestPerch = pickNearestPerchSpot(pet.x, pet.y, bounds, null);
  if (nearestPerch) {
    const dist = Math.hypot(nearestPerch.x - pet.x, nearestPerch.y - pet.y);
    if (dist <= DRAG_PERCH_SNAP_PX) {
      startJumpTo(
        pet,
        nearestPerch.x,
        nearestPerch.y,
        { element: nearestPerch.element, offsetX: nearestPerch.offsetX },
        bounds,
      );
      return;
    }
  }

  const throwX = clampX(pet.x + clamp(vx * 0.14, -90, 90), bounds);
  const throwY = clampY(pet.y + clamp(vy * 0.08, -24, 36) + 14, bounds);
  const dist = Math.hypot(throwX - pet.x, throwY - pet.y);
  if (dist >= 12) {
    startJumpTo(pet, throwX, throwY, null, bounds);
    if (pet.jump) {
      pet.jump.durationMs = clamp(240 + dist * 1.4, 240, 440);
      pet.jump.arcHeight = Math.min(pet.jump.arcHeight, 34);
      pet.stateTimerMs = pet.jump.durationMs;
    }
  } else {
    setBehavior(pet, 'idle', randomRange(1200, 2200));
  }
}


export function runPetAdminCommand(
  pet: PetEntity,
  petId: PetId,
  command: PetAdminCommand,
  bounds: PetWorldBounds,
  pointer: PetPointerState | null,
  caps: PetCapabilities,
): void {
  releaseActiveShred(pet);
  releaseActiveGnaw(pet);
  releaseBuildingDam(pet);
  releaseActiveThrone(pet);
  releaseActivePool(pet);
  pet.targetShred = null;
  pet.targetGnaw = null;
  pet.targetBuildDam = false;
  pet.targetSnowPlay = false;
  pet.treat = null;
  pet.jump = null;
  pet.fly = null;
  pet.targetPerch = null;

  if (command === 'treat') {
    const tx = clampX(window.scrollX + window.innerWidth * (0.3 + Math.random() * 0.4), bounds);
    const ty = clampY(window.scrollY + window.innerHeight * 0.65, bounds);
    throwPetTreat(pet, petId, tx, ty, bounds);
    return;
  }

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

  if (command === 'read' && caps.canRead) {
    pet.readCooldownMs = 0;
    startRead(pet);
    return;
  }

  if (command === 'guitar' && caps.canPlayGuitar) {
    pet.guitarCooldownMs = 0;
    startGuitar(pet);
    return;
  }

  if (command === 'bow' && caps.canBow) {
    pet.bowCooldownMs = 0;
    startBow(pet, bounds.drawSize);
    return;
  }

  if (command === 'shoot' && caps.canShoot) {
    pet.shootCooldownMs = 0;
    startShoot(pet, bounds);
    return;
  }

  if (command === 'money' && caps.canThrowMoney) {
    pet.moneyCooldownMs = 0;
    startThrowMoney(pet, bounds.drawSize, Boolean(caps.speechEnabled));
    return;
  }

  if (command === 'throne' && caps.canSitThrone) {
    pet.throneCooldownMs = 0;
    startRoyalThrone(pet, bounds);
    return;
  }

  if (command === 'pool' && caps.canSwimPool) {
    pet.poolCooldownMs = 0;
    startLoonPool(pet, bounds);
    return;
  }

  if (command === 'fly' && caps.canFly) {
    pet.flyCooldownMs = 0;
    startSnowyOwlFly(pet, bounds, Boolean(caps.speechEnabled));
    return;
  }

  if (command === 'wizard' && caps.canCastMagic) {
    pet.wizardCooldownMs = 0;
    startOwlWizardMagic(pet, bounds.drawSize, Boolean(caps.speechEnabled));
    return;
  }

  if (command === 'shred' && caps.canShred) {
    pet.shredCooldownMs = 0;
    if (!tryJumpToShredCard(pet, bounds, true, true)) {
      tryJumpToShredCard(pet, bounds, false, true);
    }
    return;
  }

  if (command === 'gnaw' && caps.canGnaw) {
    pet.gnawCooldownMs = 0;
    if (!tryJumpToGnawCard(pet, bounds, true, true)) {
      tryJumpToGnawCard(pet, bounds, false, true);
    }
    return;
  }

  if (command === 'buildDam' && caps.canBuildDam) {
    pet.damCooldownMs = 0;
    tryJumpToBuildDam(pet, bounds);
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
    triggerPetHappy(pet, petId);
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
  petId: PetId,
  dtMs: number,
  bounds: PetWorldBounds,
  pointer: PetPointerState | null,
  nowMs: number,
  reducedMotion: boolean,
  autoBehavior: boolean,
  caps: PetCapabilities,
): void {
  updateParticlesAndArrows(pet, dtMs, bounds);
  updatePetDam(pet, dtMs);
  updateFadingThrone(pet, dtMs);
  updateFadingPool(pet, dtMs);
  updatePetSpeechAndTreat(pet, dtMs);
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
  if (pet.gnawCooldownMs > 0) {
    pet.gnawCooldownMs = Math.max(0, pet.gnawCooldownMs - dtMs);
  }
  if (pet.damCooldownMs > 0) {
    pet.damCooldownMs = Math.max(0, pet.damCooldownMs - dtMs);
  }
  if (pet.moneyCooldownMs > 0) {
    pet.moneyCooldownMs = Math.max(0, pet.moneyCooldownMs - dtMs);
  }
  if (pet.throneCooldownMs > 0) {
    pet.throneCooldownMs = Math.max(0, pet.throneCooldownMs - dtMs);
  }
  if (pet.poolCooldownMs > 0) {
    pet.poolCooldownMs = Math.max(0, pet.poolCooldownMs - dtMs);
  }
  if (pet.flyCooldownMs > 0) {
    pet.flyCooldownMs = Math.max(0, pet.flyCooldownMs - dtMs);
  }
  if (pet.wizardCooldownMs > 0) {
    pet.wizardCooldownMs = Math.max(0, pet.wizardCooldownMs - dtMs);
  }
  if (pet.snowPlayCooldownMs > 0) {
    pet.snowPlayCooldownMs = Math.max(0, pet.snowPlayCooldownMs - dtMs);
  }

  if (pet.behavior === 'drag') {
    stepDrag(pet, dtMs, bounds, reducedMotion);
    return;
  }

  if (reducedMotion) {
    releaseActiveShred(pet);
    releaseActiveGnaw(pet);
    releaseBuildingDam(pet);
    releaseActiveThrone(pet);
    pet.targetSnowPlay = false;
    pet.targetBuildDam = false;
    pet.fly = null;
    pet.behavior = pet.perchedOn ? 'sit' : 'idle';
    pet.frameIndex = 0;
    return;
  }

  if (pet.behavior === 'fetchTreat') {
    stepFetchTreat(pet, petId, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'snowPlay') {
    stepSnowPlay(pet, petId, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'shred') {
    if (!caps.canShred) {
      releaseActiveShred(pet);
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepShred(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'gnaw') {
    if (!caps.canGnaw) {
      releaseActiveGnaw(pet);
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepGnaw(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'buildDam') {
    if (!caps.canBuildDam) {
      releaseBuildingDam(pet);
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepBuildDam(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'throwMoney') {
    if (!caps.canThrowMoney) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepThrowMoney(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'throne') {
    if (!caps.canSitThrone) {
      releaseActiveThrone(pet);
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepRoyalThrone(pet, dtMs, bounds, Boolean(caps.speechEnabled));
    return;
  }

  if (pet.behavior === 'pool') {
    if (!caps.canSwimPool) {
      releaseActivePool(pet);
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepLoonPool(pet, dtMs, bounds, Boolean(caps.speechEnabled));
    return;
  }

  if (pet.behavior === 'fly') {
    if (!caps.canFly) {
      pet.fly = null;
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepSnowyOwlFly(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'wizard') {
    if (!caps.canCastMagic) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepOwlWizardMagic(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'read') {
    if (!caps.canRead) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepRead(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'guitar') {
    if (!caps.canPlayGuitar) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepGuitar(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'bow') {
    if (!caps.canBow) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepBow(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'shoot') {
    if (!caps.canShoot) {
      setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', 1200);
      return;
    }
    stepShoot(pet, dtMs, bounds);
    return;
  }

  if (pet.behavior === 'jump') {
    stepJump(pet, dtMs, bounds, caps.canRead);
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
    stepWalk(pet, dtMs, bounds, autoBehavior, caps.canRead);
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
      pickNextAutonomousState(pet, bounds, pointer, nowMs, caps);
    }
  }
}

