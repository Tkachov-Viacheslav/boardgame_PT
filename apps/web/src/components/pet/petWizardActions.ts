import {
  randomRange,
  setBehavior,
  showPetSpeech,
  spawnParticle,
  syncActivePerch,
} from './petEngineCore';
import { pickOwlWizardSpeech } from './petSpeech';
import {
  BEHAVIOR_FRAME_MS,
  type PetEntity,
  type PetWorldBounds,
} from './petTypes';

export const WIZARD_FRAME_COUNT = 8;
export const WIZARD_DURATION_MS = WIZARD_FRAME_COUNT * BEHAVIOR_FRAME_MS.wizard + 480;
export const WIZARD_COOLDOWN_MIN_MS = 16_000;
export const WIZARD_COOLDOWN_MAX_MS = 28_000;

export function startOwlWizardMagic(
  pet: PetEntity,
  drawSize: number,
  speechEnabled = false,
): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.wizardElapsedMs = 0;
  pet.wizardSparkleCooldownMs = 320;
  setBehavior(pet, 'wizard', WIZARD_DURATION_MS);
  const wandDir = pet.facing === 'right' ? 1 : -1;
  spawnParticle(pet, 'sparkle', wandDir * 24, drawSize);
  if (speechEnabled) {
    showPetSpeech(pet, pickOwlWizardSpeech(), 2400);
  }
}

export function stepOwlWizardMagic(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
): void {
  syncActivePerch(pet, bounds);
  pet.wizardElapsedMs += dtMs;

  const progress = Math.min(1, pet.wizardElapsedMs / WIZARD_DURATION_MS);
  const frameIndex = Math.min(
    WIZARD_FRAME_COUNT - 1,
    Math.floor(progress * WIZARD_FRAME_COUNT),
  );
  pet.frameIndex = frameIndex;

  if (frameIndex >= 2 && frameIndex <= 5) {
    pet.wizardSparkleCooldownMs -= dtMs;
    if (pet.wizardSparkleCooldownMs <= 0) {
      const wandDir = pet.facing === 'right' ? 1 : -1;
      spawnParticle(
        pet,
        'sparkle',
        wandDir * randomRange(18, 38),
        bounds.drawSize,
      );
      pet.wizardSparkleCooldownMs = randomRange(180, 280);
    }
  }

  if (pet.wizardElapsedMs >= WIZARD_DURATION_MS) {
    pet.wizardCooldownMs = randomRange(
      WIZARD_COOLDOWN_MIN_MS,
      WIZARD_COOLDOWN_MAX_MS,
    );
    setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', randomRange(1600, 2800));
  }
}
