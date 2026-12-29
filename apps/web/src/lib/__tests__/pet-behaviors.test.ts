import { beforeEach, describe, expect, it } from 'vitest';
import { PET_CATALOG, PET_CATALOG_ORDER } from '@/components/pet/petCatalog';
import { createInitialPet } from '@/components/pet/petEngine';
import { startSnowPlay } from '@/components/pet/petBehaviors';
import {
  MONEY_DURATION_MS,
  releaseActiveThrone,
  startRoyalThrone,
  startThrowMoney,
  stepRoyalThrone,
  stepThrowMoney,
  THRONE_APPEAR_MS,
  THRONE_DISMOUNT_MS,
  THRONE_FADE_MS,
  THRONE_MOUNT_MS,
  THRONE_SIT_MS,
  updateFadingThrone,
} from '@/components/pet/petRoyalActions';
import {
  POOL_APPEAR_MS,
  POOL_ENTER_MS,
  POOL_EXIT_MS,
  POOL_FADE_MS,
  releaseActivePool,
  startLoonPool,
  stepLoonPool,
  updateFadingPool,
} from '@/components/pet/petPoolActions';
import {
  getFlyShadowParams,
  startSnowyOwlFly,
  stepSnowyOwlFly,
} from '@/components/pet/petFlyActions';
import {
  startOwlWizardMagic,
  stepOwlWizardMagic,
  WIZARD_DURATION_MS,
} from '@/components/pet/petWizardActions';
import {
  pickOwlFlySpeech,
  pickOwlWizardSpeech,
  pickPoolActionSpeech,
  pickRoyalActionSpeech,
} from '@/components/pet/petSpeech';
import { stepSnowPlay } from '@/components/pet/petSteps';
import type { PetWorldBounds } from '@/components/pet/petTypes';

const TEST_BOUNDS: PetWorldBounds = {
  width: 1280,
  height: 900,
  headerBottom: 72,
  minY: 186,
  drawSize: 106,
};

describe('pet new behaviors & snow animations', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'window', {
      value: {
        innerWidth: 1280,
        innerHeight: 900,
        scrollX: 0,
        scrollY: 0,
      },
      configurable: true,
      writable: true,
    });
  });

  it('enables money throwing and royal throne exclusively for royal-owl', () => {
    for (const petId of PET_CATALOG_ORDER) {
      const entry = PET_CATALOG[petId];
      if (petId === 'royal-owl') {
        expect(entry.canThrowMoney).toBe(true);
        expect(entry.canSitThrone).toBe(true);
        expect(entry.moneySpriteSrc).toContain('/pet/royal-owl/money.png');
        expect(entry.throneSpriteSrc).toContain('/pet/royal-owl/throne.png');
      } else {
        expect(entry.canThrowMoney).toBe(false);
        expect(entry.canSitThrone).toBe(false);
      }
    }
    expect(pickRoyalActionSpeech('money').length).toBeGreaterThan(3);
    expect(pickRoyalActionSpeech('throne').length).toBeGreaterThan(3);
  });

  it('makes horse kick snow backward with hind legs without jumping up', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    pet.x = 500;
    pet.y = 700;
    pet.facing = 'right';
    startSnowPlay(pet, TEST_BOUNDS.drawSize);
    pet.particles = [];

    stepSnowPlay(pet, 'horse', 200, TEST_BOUNDS);

    expect(pet.y).toBeGreaterThanOrEqual(697);
    expect(pet.particles.length).toBeGreaterThan(0);
    for (const p of pet.particles) {
      expect(p.kind).toBe('snow');
      expect(p.x).toBeLessThan(pet.x);
      expect(p.vx).toBeLessThan(0);
    }
  });

  it('keeps snowy-owl and royal-owl crouched low while digging snow with wings', () => {
    for (const owlId of ['snowy-owl', 'royal-owl'] as const) {
      const pet = createInitialPet(TEST_BOUNDS);
      pet.x = 520;
      pet.y = 720;
      startSnowPlay(pet, TEST_BOUNDS.drawSize);

      for (let t = 0; t < 6; t++) {
        stepSnowPlay(pet, owlId, 140, TEST_BOUNDS);
        expect(pet.y).toBeGreaterThanOrEqual(718);
      }
    }
  });

  it('cycles 6 money frames and spawns coin and bill particles for royal-owl', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    startThrowMoney(pet, TEST_BOUNDS.drawSize, true);
    expect(pet.behavior).toBe('throwMoney');
    expect(pet.speech?.text.length).toBeGreaterThan(0);

    const seenFrames = new Set<number>([pet.frameIndex]);
    for (let elapsed = 0; elapsed < MONEY_DURATION_MS + 120; elapsed += 180) {
      stepThrowMoney(pet, 180, TEST_BOUNDS);
      if (pet.behavior === 'throwMoney') {
        seenFrames.add(pet.frameIndex);
      }
    }

    expect(seenFrames.size).toBeGreaterThanOrEqual(5);
    expect(pet.particles.some((p) => p.kind === 'coin')).toBe(true);
    expect(pet.particles.some((p) => p.kind === 'bill')).toBe(true);
    expect(pet.behavior).toBe('idle');
  });

  it('runs full 8-frame royal throne lifecycle from appearance to fading', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    pet.x = 420;
    pet.y = 700;

    startRoyalThrone(pet, TEST_BOUNDS);
    expect(pet.behavior).toBe('throne');
    expect(pet.throne?.phase).toBe('appearing');
    expect(pet.throne?.frameIndex).toBe(0);

    stepRoyalThrone(pet, THRONE_APPEAR_MS + 10, TEST_BOUNDS, true);
    expect(pet.throne?.phase).toBe('approaching');

    for (let i = 0; i < 40 && pet.throne?.phase === 'approaching'; i++) {
      stepRoyalThrone(pet, 120, TEST_BOUNDS, true);
    }
    expect(pet.throne?.phase).toBe('mounting');

    const seenThroneFrames = new Set<number>([0]);
    let safety = 0;
    while (pet.throne?.phase === 'mounting' && safety++ < 20) {
      seenThroneFrames.add(pet.throne.frameIndex);
      stepRoyalThrone(pet, 200, TEST_BOUNDS, true);
    }
    expect(pet.throne?.phase).toBe('sitting');

    safety = 0;
    while (pet.throne?.phase === 'sitting' && safety++ < 30) {
      seenThroneFrames.add(pet.throne.frameIndex);
      stepRoyalThrone(pet, 300, TEST_BOUNDS, true);
    }
    expect(pet.throne?.phase).toBe('dismounting');
    seenThroneFrames.add(pet.throne?.frameIndex ?? 0);

    stepRoyalThrone(pet, THRONE_DISMOUNT_MS + 20, TEST_BOUNDS, true);
    expect(pet.behavior).toBe('idle');
    expect(pet.throne?.phase).toBe('fading');

    updateFadingThrone(pet, THRONE_FADE_MS + 20);
    expect(pet.throne).toBeNull();
    expect(seenThroneFrames.has(1)).toBe(true);
    expect(seenThroneFrames.has(4)).toBe(true);
    expect(seenThroneFrames.has(7)).toBe(true);
  });

  it('gracefully fades throne if interrupted mid-sit', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    startRoyalThrone(pet, TEST_BOUNDS);
    releaseActiveThrone(pet);
    expect(pet.throne?.phase).toBe('fading');
    updateFadingThrone(pet, THRONE_FADE_MS + 10);
    expect(pet.throne).toBeNull();
  });

  it('enables inflatable pool swimming exclusively for loon', () => {
    for (const petId of PET_CATALOG_ORDER) {
      const entry = PET_CATALOG[petId];
      expect(entry.canSwimPool).toBe(petId === 'loon');
    }
    expect(pickPoolActionSpeech().length).toBeGreaterThan(3);
  });

  it('runs full inflatable pool lifecycle with swimming movement and splashes', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    pet.x = 420;
    pet.y = 700;

    startLoonPool(pet, TEST_BOUNDS);
    expect(pet.behavior).toBe('pool');
    expect(pet.pool?.phase).toBe('appearing');

    stepLoonPool(pet, POOL_APPEAR_MS + 10, TEST_BOUNDS, true);
    expect(pet.pool?.phase).toBe('approaching');

    for (let i = 0; i < 60 && pet.pool?.phase === 'approaching'; i++) {
      stepLoonPool(pet, 120, TEST_BOUNDS, true);
    }
    expect(pet.pool?.phase).toBe('entering');

    stepLoonPool(pet, POOL_ENTER_MS + 10, TEST_BOUNDS, true);
    expect(pet.pool?.phase).toBe('swimming');
    expect(pet.speech?.text.length).toBeGreaterThan(0);

    const swimPositions = new Set<number>();
    let safety = 0;
    while (pet.pool?.phase === 'swimming' && safety++ < 40) {
      swimPositions.add(Math.round(pet.pool.swimX));
      stepLoonPool(pet, 250, TEST_BOUNDS, true);
    }
    expect(swimPositions.size).toBeGreaterThan(4);
    expect(pet.particles.some((p) => p.kind === 'splash')).toBe(true);
    expect(pet.pool?.phase).toBe('exiting');

    stepLoonPool(pet, POOL_EXIT_MS + 10, TEST_BOUNDS, true);
    expect(pet.behavior).toBe('idle');
    expect(pet.pool?.phase).toBe('fading');

    updateFadingPool(pet, POOL_FADE_MS + 20);
    expect(pet.pool).toBeNull();
  });

  it('gracefully fades inflatable pool if interrupted mid-swim', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    startLoonPool(pet, TEST_BOUNDS);
    releaseActivePool(pet);
    expect(pet.pool?.phase).toBe('fading');
    updateFadingPool(pet, POOL_FADE_MS + 10);
    expect(pet.pool).toBeNull();
  });

  it('enables letter flight exclusively for snowy-owl', () => {
    for (const petId of PET_CATALOG_ORDER) {
      const entry = PET_CATALOG[petId];
      expect(entry.canFly).toBe(petId === 'snowy-owl');
      if (petId === 'snowy-owl') {
        expect(entry.flySpriteSrc).toContain('/pet/snowy-owl/fly.png');
      }
    }
    expect(pickOwlFlySpeech().length).toBeGreaterThan(3);
  });

  it('runs full 6-frame flight arc with shadow scaling and returns to idle', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    pet.x = 220;
    pet.y = 700;

    startSnowyOwlFly(pet, TEST_BOUNDS, true);
    expect(pet.behavior).toBe('fly');
    expect(pet.fly).not.toBeNull();
    expect(pet.speech?.text.length).toBeGreaterThan(0);

    const seenFrames = new Set<number>([pet.frameIndex]);
    const totalMs = pet.fly?.durationMs ?? 3000;
    stepSnowyOwlFly(pet, totalMs * 0.5, TEST_BOUNDS);
    const midShadow = getFlyShadowParams(pet);
    expect(midShadow).not.toBeNull();
    expect(midShadow?.scale ?? 1).toBeLessThan(0.6);

    for (let i = 0; i < 40 && pet.behavior === 'fly'; i++) {
      stepSnowyOwlFly(pet, 120, TEST_BOUNDS);
      if (pet.behavior === 'fly') {
        seenFrames.add(pet.frameIndex);
      }
    }

    expect(seenFrames.size).toBeGreaterThanOrEqual(5);
    expect(pet.fly).toBeNull();
    expect(pet.behavior).toBe('idle');
    expect(pet.particles.some((p) => p.kind === 'sparkle')).toBe(true);
  });

  it('enables wizard magic exclusively for snowy-owl', () => {
    for (const petId of PET_CATALOG_ORDER) {
      const entry = PET_CATALOG[petId];
      expect(entry.canCastMagic).toBe(petId === 'snowy-owl');
      if (petId === 'snowy-owl') {
        expect(entry.wizardSpriteSrc).toContain('/pet/snowy-owl/wizard.png');
      }
    }
    expect(pickOwlWizardSpeech().length).toBeGreaterThan(3);
  });

  it('cycles all 8 wizard frames, spawns sparkles, and returns to idle', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    pet.x = 500;
    pet.y = 700;

    startOwlWizardMagic(pet, TEST_BOUNDS.drawSize, true);
    expect(pet.behavior).toBe('wizard');
    expect(pet.speech?.text.length).toBeGreaterThan(0);

    const seenFrames = new Set<number>([pet.frameIndex]);
    for (let elapsed = 0; elapsed < WIZARD_DURATION_MS + 100; elapsed += 150) {
      stepOwlWizardMagic(pet, 150, TEST_BOUNDS);
      if (pet.behavior === 'wizard') {
        seenFrames.add(pet.frameIndex);
      }
    }

    expect(seenFrames.size).toBe(8);
    expect(pet.behavior).toBe('idle');
    expect(pet.particles.some((p) => p.kind === 'sparkle')).toBe(true);
  });
});
